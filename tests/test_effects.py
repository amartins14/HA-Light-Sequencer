"""Generated effects (colour loop, breathe, candle, twinkle, sunrise, strobe, built-in effects),
system sequences, and starting sequences by name."""
import itertools
import random

import pytest

from conftest import model
from test_model import RED, lib, topo  # noqa: F401 - `lib` is a fixture.

SequenceError = model.SequenceError


def save(library, effect, params=None, **extra):
    return library.save("effects", {"name": f"{effect} {len(library.data['effects'])}",
                                   "effect": effect, "params": params or {}, **extra}, topo())


def take(sequence, n, seed=1, phase=0.0):
    return list(itertools.islice(model.stream(sequence, random.Random(seed), phase), n))


def test_effects_are_validated():
    library = model.Library()
    with pytest.raises(SequenceError, match="Unknown effect"):
        save(library, "disco")
    with pytest.raises(SequenceError, match="below the highest"):
        save(library, "breathe", {"low": 80, "high": 20})
    with pytest.raises(SequenceError, match="On time"):
        save(library, "strobe", {"on": 0.05})
    with pytest.raises(SequenceError, match="Time per round"):
        save(library, "color_loop", {"period": 1})
    with pytest.raises(SequenceError, match="effect"):
        save(library, "native", {"effect": ""})
    with pytest.raises(SequenceError, match="Colour 1 hue"):
        save(library, "twinkle", {"colors": [{"mode": "hs", "hs": [400, 10]}]})
    loop = save(library, "color_loop", on_finish="keep")
    assert loop["loop"] is True and loop["steps"] == [] and loop["params"]["period"] == 30
    strobe = save(library, "strobe", on_finish="keep")
    assert strobe["on_finish"] == "restore" and strobe["loop"] is False
    flow = library.save("effects", {"name": "Old style", "steps": [RED]}, topo())
    assert flow["effect"] == "flow" and flow["system"] is False


def test_every_effect_turns_into_light_commands():
    library = model.Library()
    for effect, params in [("color_loop", {}), ("breathe", {}), ("candle", {}), ("twinkle", {}),
                           ("sunrise", {}), ("strobe", {}), ("native", {"effect": "candle"})]:
        sequence = save(library, effect, params)
        for step in take(sequence, 12):
            service, data = model.service_call(step)
            assert service in ("turn_on", "turn_off")
            assert model.step_seconds(step) >= 0
    assert model.service_call(take(save(library, "native", {"effect": "fireplace", "brightness": 40}), 1)[0]) == (
        "turn_on", {"effect": "fireplace", "brightness_pct": 40})


def test_color_loop_goes_round_the_wheel():
    sequence = save(model.Library(), "color_loop", {"period": 12, "saturation": 80, "brightness": 50})
    steps = take(sequence, 13)
    assert [s["hs"][0] for s in steps[:3]] == [0, 30, 60] and steps[12]["hs"][0] == 0
    assert all(s["hs"][1] == 80 and s["brightness"] == 50 for s in steps)
    assert sum(model.step_seconds(s) for s in steps[1:13]) == pytest.approx(12)
    reverse = take(save(model.Library(), "color_loop", {"period": 12, "direction": "reverse"}), 2)
    assert reverse[1]["hs"][0] == 330
    assert take(sequence, 1, phase=3)[0]["hs"][0] == 90  # A quarter round in.


def test_breathe_alternates_between_low_and_high():
    sequence = save(model.Library(), "breathe", {"low": 5, "high": 90, "period": 4,
                                                 "color": {"mode": "color_temp", "kelvin": 2700}})
    steps = take(sequence, 5)
    assert [s["brightness"] for s in steps] == [90, 5, 90, 5, 90]
    assert all(s["mode"] == "color_temp" and s["kelvin"] == 2700 for s in steps)
    assert [s["transition"] for s in steps[1:]] == [2, 2, 2, 2]


def test_random_effects_stay_in_range_and_never_flood_the_lights():
    library = model.Library()
    candle = save(library, "candle", {"brightness": 50, "flicker": 60, "speed": 0.4})
    for step in take(candle, 200):
        assert 24 <= step["hs"][0] <= 34 and 20 - 1 <= step["brightness"] <= 50
        assert model.step_seconds(step) >= model.MIN_COMMAND_SECONDS - 0.01
    colors = [{"mode": "hs", "hs": [0, 100]}, {"mode": "hs", "hs": [120, 100]}, {"mode": "color_temp", "kelvin": 3000}]
    twinkle = save(library, "twinkle", {"colors": colors, "interval": 2, "fade": 1, "low": 40, "high": 70})
    steps = take(twinkle, 100)
    picked = [s.get("hs", [None])[0] if s["mode"] == "hs" else s["kelvin"] for s in steps]
    assert all(a != b for a, b in zip(picked, picked[1:]))  # Always a different colour.
    assert {0, 120, 3000} == set(picked)
    assert all(40 <= s["brightness"] <= 70 and model.step_seconds(s) >= model.MIN_COMMAND_SECONDS - 0.01 for s in steps)
    assert take(twinkle, 5, seed=1) == take(twinkle, 5, seed=1) != take(twinkle, 5, seed=2)


def test_sunrise_ends_bright_and_cool_and_sunset_ends_off():
    library = model.Library()
    steps = take(save(library, "sunrise", {"duration": 600, "brightness": 80}), 1000)
    assert steps[0]["hs"] == [0, 100] and steps[0]["brightness"] == 1
    assert steps[-1]["mode"] == "color_temp" and steps[-1]["kelvin"] == 4000 and steps[-1]["brightness"] == 80
    assert sum(model.step_seconds(s) for s in steps[1:]) == pytest.approx(600)
    assert all(s["transition"] <= model.CHUNK_SECONDS for s in steps)
    sunset = take(save(library, "sunrise", {"direction": "sunset", "duration": 60}), 1000)
    assert sunset[0]["kelvin"] == 4000 and sunset[-1]["mode"] == "off"


def test_strobe_flashes_then_ends():
    steps = take(save(model.Library(), "strobe", {"flashes": 3, "on": 0.3, "off": 0.6}), 100)
    assert [s["mode"] for s in steps] == ["hs", "off"] * 3
    assert [s["hold"] for s in steps[:2]] == [0.3, 0.6] and all(s["transition"] == 0 for s in steps)


def test_native_effect_runs_once_or_until_stopped():
    library = model.Library()
    assert len(take(save(library, "native", {"effect": "candle", "duration": 30}), 10)) == 1
    assert len(take(save(library, "native", {"effect": "candle"}), 10)) == 10


def test_looping_flow_can_start_part_way():
    flow = model.Library().save("effects", {"name": "F", "loop": True, "steps": [
        {**RED, "hs": [0, 100], "transition": 1, "hold": 1}, {**RED, "hs": [120, 100], "transition": 1, "hold": 1}]}, topo())
    first, second = take(flow, 2, phase=2.5)
    assert first["hs"][0] == 120 and first["transition"] == 0.5 and first["hold"] == 1
    assert second["hs"][0] == 0
    assert model.period(flow) == 4 and model.is_continuous(flow)


def test_system_sequences_are_hidden_from_popups_and_selects(lib):  # noqa: F811
    t = topo()
    alert = lib.save("effects", {"name": "Doorbell", "effect": "strobe", "system": True}, t)
    alarm = lib.save("sequences", {"name": "Alarm", "system": True,
                                   "parts": [{"effect": alert["id"], "lights": ["light.my_bed"]}]}, t)
    bed = {row["level"]: [s["name"] for s in row["sequences"]] for row in lib.for_light("light.my_bed", t)}
    assert "Doorbell" not in bed["effect"] and bed["room"] == ["Calm"] and "light" not in bed
    assert lib.resolve(alarm["id"], t)["plan"] and lib.is_system(alarm["id"])
    targets = {(level, target): ids for level, target, _name, ids in lib.targets(t)}
    assert alert["id"] not in [i for ids in targets.values() for i in ids]
    assert lib.resolve(alert["id"], t, ["light.my_bed"])["plan"]  # Still playable from actions.
    assert lib.is_system(alert["id"]) and not lib.is_system(lib.ids["Warm"])


def test_sequences_can_be_found_by_name(lib):  # noqa: F811
    assert lib.lookup(lib.ids["Warm"]) == lib.ids["Warm"]
    assert lib.lookup("  warm ") == lib.ids["Warm"]
    lib.save("sequences", {"name": "Warm", "parts": [{"effect": lib.ids["Warm"], "areas": ["bedroom"]}]}, topo())
    with pytest.raises(SequenceError, match="Several"):
        lib.lookup("Warm")
    with pytest.raises(SequenceError, match="No effect or sequence"):
        lib.lookup("Nope")


def test_color_loop_can_go_through_your_own_colours():
    whites = [{"mode": "color_temp", "kelvin": 2200}, {"mode": "hs", "hs": [200, 80]}, {"mode": "color_temp", "kelvin": 6500}]
    sequence = save(model.Library(), "color_loop", {"source": "colors", "colors": whites, "period": 9})
    steps = take(sequence, 5)
    assert [s.get("kelvin") or s["hs"][0] for s in steps] == [2200, 200, 6500, 2200, 200]
    assert [s["transition"] for s in steps[1:]] == [3, 3, 3, 3]
    assert take(sequence, 1, phase=4)[0]["hs"][0] == 200  # Second colour, part-way.
    with pytest.raises(SequenceError, match="at least 2"):
        save(model.Library(), "color_loop", {"source": "colors", "colors": whites[:1]})


def test_candle_can_flicker_a_white_or_any_colour():
    library = model.Library()
    white = save(library, "candle", {"color": {"mode": "color_temp", "kelvin": 2200}})
    assert all(s["mode"] == "color_temp" and 2080 <= s["kelvin"] <= 2320 for s in take(white, 100))
    blue = save(library, "candle", {"tone": "fire", "color": {"mode": "hs", "hs": [240, 100]}})
    assert all(226 <= s["hs"][0] <= 254 for s in take(blue, 100))


def test_sunrise_can_go_between_any_two_colours_or_whites():
    library = model.Library()
    whites = take(save(library, "sunrise", {"duration": 600, "start": {"mode": "color_temp", "kelvin": 2000},
                                            "end": {"mode": "color_temp", "kelvin": 5000}}), 1000)
    kelvins = [s["kelvin"] for s in whites]
    assert all(s["mode"] == "color_temp" for s in whites) and kelvins == sorted(kelvins)
    assert kelvins[0] == 2000 and kelvins[-1] == 5000
    natural = take(save(library, "sunrise", {"duration": 600}), 1000)
    hues = [s["hs"][0] for s in natural if s["mode"] == "hs"]
    assert hues == sorted(hues) and max(hues) <= 35  # Red to orange, then whites.
    assert model.kelvin_hs(6600)[1] < 5 and 25 <= model.kelvin_hs(2000)[0] <= 35
