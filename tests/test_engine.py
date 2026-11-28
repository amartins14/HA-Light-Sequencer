"""The engine: playing, stopping with restore, and taking lights over from other sequences."""
import asyncio

from conftest import engine, model

TICK = 0.01


def seq(name, steps=2, loop=False, on_finish="keep", hold=TICK):
    return {"id": name, "name": name, "loop": loop, "on_finish": on_finish, "lights": [],
            "steps": [model.clean_step({"mode": "hs", "hs": [i * 10, 100], "transition": 0, "hold": hold})
                      for i in range(steps)]}


def resolved(level, target, sequence, lights, offsets=None):
    offsets = offsets or {}
    return {"level": level, "target": target, "name": sequence["name"], "sequence_id": sequence["id"],
            "plan": {e: (sequence, offsets.get(e, 0.0)) for e in lights}}


class FakeIO(engine.LightIO):
    def __init__(self, **states):
        self.states = dict(states)
        self.calls = []  # (entity_id, hue, context)
        self.restores = []  # ({entity_id: snapshot}, context)
        self.fail = set()

    def snapshot(self, entity_id):
        return self.states.get(entity_id)

    async def apply(self, entity_id, step, context):
        if entity_id in self.fail:
            raise RuntimeError("unauthorized")
        self.calls.append((entity_id, step["hs"][0], context))
        self.states[entity_id] = f"hue {step['hs'][0]:g}"

    async def restore(self, snapshots, context):
        self.restores.append((dict(snapshots), context))
        self.states.update(snapshots)


def run(coro):
    return asyncio.run(asyncio.wait_for(coro, 5))


async def settle(eng):
    while eng.runs:
        await asyncio.sleep(TICK)


def test_play_once_keeps_last_step_and_ends():
    async def main():
        io = FakeIO(**{"light.a": "off"})
        eng = engine.Engine(io)
        eng.start(resolved("light", "light.a", seq("s", steps=3), ["light.a"]), "ctx")
        await settle(eng)
        assert [hue for _, hue, _ in io.calls] == [0, 10, 20]
        assert io.states["light.a"] == "hue 20" and not io.restores
        assert eng.owner == {} and eng.snapshots == {}
    run(main())


def test_play_once_can_restore_at_the_end():
    async def main():
        io = FakeIO(**{"light.a": "off"})
        eng = engine.Engine(io)
        eng.start(resolved("light", "light.a", seq("s", on_finish="restore"), ["light.a"]), "ctx")
        await settle(eng)
        assert io.states["light.a"] == "off" and io.restores == [({"light.a": "off"}, "ctx")]
    run(main())


def test_stop_restores_and_uses_the_stoppers_context():
    async def main():
        io = FakeIO(**{"light.a": "on warm", "light.b": "off"})
        changes = []
        eng = engine.Engine(io, on_change=lambda: changes.append(1))
        run_id = eng.start(resolved("group", "g1", seq("loop", loop=True), ["light.a", "light.b"]), "starter")
        await asyncio.sleep(TICK * 5)
        assert eng.active("group", "g1").run_id == run_id
        assert {c for _, _, c in io.calls} == {"starter"}
        restored = await eng.stop(run_id=run_id, context="stopper")
        assert restored == ["light.a", "light.b"]
        assert io.states == {"light.a": "on warm", "light.b": "off"}
        assert io.restores == [({"light.a": "on warm", "light.b": "off"}, "stopper")]
        calls = len(io.calls)
        await asyncio.sleep(TICK * 3)
        assert len(io.calls) == calls, "tasks still running after stop"
        assert eng.runs == {} and eng.active("group", "g1") is None and changes
    run(main())


def test_lower_sequence_takes_one_light_from_house_and_restores_the_original():
    async def main():
        io = FakeIO(**{"light.a": "a0", "light.b": "b0", "light.c": "c0"})
        eng = engine.Engine(io)
        house = eng.start(resolved("house", "house", seq("house", loop=True), ["light.a", "light.b", "light.c"]), "u")
        await asyncio.sleep(TICK * 3)
        assert io.states["light.b"].startswith("hue")
        mine = eng.start(resolved("light", "light.b", seq("mine", loop=True), ["light.b"]), "u")
        assert sorted(eng.runs[house].tasks) == ["light.a", "light.c"], "house keeps its other lights"
        assert eng.owner["light.b"] == mine and eng.active("house", "house").run_id == house
        # The snapshot is the state before the house sequence, not the house's colour.
        assert eng.snapshots["light.b"] == "b0"
        assert await eng.stop(entity_ids=["light.b"]) == ["light.b"]
        assert io.states["light.b"] == "b0" and mine not in eng.runs
        assert house in eng.runs, "stopping one light leaves the house playing on the others"
        await eng.stop()
        assert io.states == {"light.a": "a0", "light.b": "b0", "light.c": "c0"} and eng.runs == {}
    run(main())


def test_higher_sequence_covering_all_lights_replaces_the_lower_ones():
    async def main():
        io = FakeIO(**{"light.a": "a0", "light.b": "b0", "light.c": "c0"})
        eng = engine.Engine(io)
        group = eng.start(resolved("group", "g", seq("g", loop=True), ["light.a", "light.b"]), "u")
        single = eng.start(resolved("light", "light.c", seq("c", loop=True), ["light.c"]), "u")
        await asyncio.sleep(TICK * 3)
        room = eng.start(resolved("room", "living", seq("room", loop=True), ["light.a", "light.b", "light.c"]), "u")
        assert group not in eng.runs and single not in eng.runs and list(eng.runs) == [room]
        assert io.restores == [], "a takeover doesn't restore in between"
        await asyncio.sleep(TICK * 3)
        await eng.stop(sequence_id="room")
        assert io.states == {"light.a": "a0", "light.b": "b0", "light.c": "c0"}
    run(main())


def test_restarting_the_same_target_keeps_the_first_snapshot():
    async def main():
        io = FakeIO(**{"light.a": "a0"})
        eng = engine.Engine(io)
        for name in ("one", "two", "three"):
            eng.start(resolved("light", "light.a", seq(name, loop=True), ["light.a"]), "u")
            await asyncio.sleep(TICK * 2)
        assert len(eng.runs) == 1 and eng.active("light", "light.a").name == "three"
        await eng.stop(entity_ids=["light.a"])
        assert io.states["light.a"] == "a0" and len(io.restores) == 1
    run(main())


def test_stagger_offsets_delay_each_light():
    async def main():
        io = FakeIO()
        eng = engine.Engine(io)
        lights = ["light.a", "light.b", "light.c"]
        eng.start(resolved("group", "g", seq("chase", steps=1), lights,
                           {"light.a": 0, "light.b": TICK * 4, "light.c": TICK * 8}), "u")
        await asyncio.sleep(TICK * 2)
        assert [e for e, _, _ in io.calls] == ["light.a"]
        await settle(eng)
        assert [e for e, _, _ in io.calls] == lights
    run(main())


def test_failing_light_drops_out_without_stopping_the_others():
    async def main():
        io = FakeIO(**{"light.a": "a0", "light.b": "b0"})
        io.fail.add("light.b")
        eng = engine.Engine(io)
        run_id = eng.start(resolved("room", "r", seq("r", loop=True), ["light.a", "light.b"]), "u")
        await asyncio.sleep(TICK * 3)
        assert list(eng.runs[run_id].tasks) == ["light.a"] and "light.b" not in eng.owner
        await eng.stop()
        assert io.restores == [({"light.a": "a0"}, None)]
    run(main())


def test_stop_nothing_running_is_harmless():
    async def main():
        eng = engine.Engine(FakeIO())
        assert await eng.stop() == [] and await eng.stop(run_id="run_9") == []
        assert await eng.stop(sequence_id="x") == [] and await eng.stop(entity_ids=["light.z"]) == []
    run(main())


def test_resolved_plans_from_the_model_play():
    """End to end without HA: a room sequence from the Library drives the engine."""
    async def main():
        t = model.Topology(light_areas={"light.a": "r", "light.b": "r"}, areas={"r": {"name": "R"}})
        lib = model.Library()
        light = lib.save("light_sequences", {"name": "Blink", "loop": True, "steps": [
            {"mode": "hs", "hs": [5, 50], "transition": 0, "hold": model.MIN_LOOP_SECONDS}]}, t)
        group = lib.save("light_groups", {"name": "G", "lights": ["light.a", "light.b"], "area_id": "r"}, t)
        chase = lib.save("group_sequences", {"name": "Chase", "group_id": group["id"], "light_sequence": light["id"],
                                             "mode": "stagger", "offset": TICK}, t)
        room = lib.save("room_sequences", {"name": "Room", "area_id": "r", "assignments": {f"group:{group['id']}": chase["id"]}}, t)
        io = FakeIO(**{"light.a": "a0", "light.b": "b0"})
        eng = engine.Engine(io)
        eng.start(lib.resolve(room["id"], t), "u")
        await asyncio.sleep(TICK * 4)
        assert {e for e, _, _ in io.calls} == {"light.a", "light.b"}
        assert eng.active("room", "r").sequence_id == room["id"]
        await eng.stop(sequence_id=room["id"])
        assert io.states == {"light.a": "a0", "light.b": "b0"}
    run(main())


class AnyIO(FakeIO):
    """Records every step, whatever its colour mode."""

    async def apply(self, entity_id, step, context):
        self.calls.append((entity_id, step, context))
        self.states[entity_id] = step["mode"]


def effect(effect_name, params, name="fx"):
    library = model.Library()
    return library.save("light_sequences", {"name": name, "effect": effect_name, "params": params},
                        model.Topology(light_areas={}))


def test_strobe_flashes_and_puts_the_light_back():
    async def main():
        io = AnyIO(**{"light.a": "warm"})
        eng = engine.Engine(io)
        sequence = effect("strobe", {"flashes": 2, "on": 0.3, "off": 0.3})
        eng.start(resolved("light", "light.a", sequence, ["light.a"]), "u")
        await settle(eng)
        assert [step["mode"] for _, step, _ in io.calls] == ["hs", "off", "hs", "off"]
        assert io.states["light.a"] == "warm" and io.restores == [({"light.a": "warm"}, "u")]
    run(main())


def test_chase_on_a_colour_loop_starts_every_light_at_once_out_of_phase():
    async def main():
        io = AnyIO()
        eng = engine.Engine(io)
        sequence = effect("color_loop", {"period": 12})
        lights = ["light.a", "light.b", "light.c"]
        eng.start(resolved("group", "g", sequence, lights, {"light.a": 0, "light.b": 3, "light.c": 6}), "u")
        await asyncio.sleep(TICK * 3)
        first = {e: step["hs"][0] for e, step, _ in io.calls}
        assert first == {"light.a": 0, "light.b": 270, "light.c": 180}  # Each a quarter round behind.
        await eng.stop()
    run(main())


def test_random_effects_use_the_engines_random_source():
    async def main():
        hues = []
        for _ in range(2):
            io = AnyIO()
            eng = engine.Engine(io, rng=__import__("random").Random(7))
            eng.start(resolved("light", "light.a", effect("candle", {"speed": 0.4}), ["light.a"]), "u")
            await asyncio.sleep(TICK * 2)
            await eng.stop()
            hues.append(io.calls[0][1]["hs"][0])
        assert hues[0] == hues[1]
    run(main())
