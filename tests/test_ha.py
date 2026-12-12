"""Against a real Home Assistant (skipped without one): the integration loads with its panel,
popup module, services and entities; sequences built through the websocket API play on real
light entities with the user's permissions, and stopping restores them via HA's own scene restore.

Runs offline in the HA container, e.g.:
  docker run --rm -v "$PWD:/work" -w /work --entrypoint sh ghcr.io/home-assistant/home-assistant:2026.10.1 \
    -c "pip install pytest && python -m pytest tests"
"""
import asyncio
import json
from pathlib import Path
import shutil
import sys
from tempfile import TemporaryDirectory

import pytest

pytest.importorskip("homeassistant")

from homeassistant import bootstrap, config_entries, loader  # noqa: E402
from homeassistant.auth import auth_manager_from_config, models  # noqa: E402
from homeassistant.core import Context, HomeAssistant  # noqa: E402
from homeassistant.exceptions import Unauthorized  # noqa: E402
from homeassistant.helpers import area_registry as ar, device_registry as dr, entity_registry as er  # noqa: E402
from homeassistant.helpers import floor_registry as fr  # noqa: E402
from homeassistant.setup import async_setup_component  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
DOMAIN = "light_sequencer"
HOLD = 0.2


class Connection:
    """Stands in for a websocket connection; records what the handlers send."""

    def __init__(self, user):
        self.user, self.sent, self.subscriptions = user, [], {}

    def context(self, msg):
        return Context(user_id=self.user.id)

    def send_result(self, msg_id, result=None):
        self.sent.append({"id": msg_id, "success": True, "result": result})

    def send_error(self, msg_id, code, message, *args, **kwargs):
        self.sent.append({"id": msg_id, "success": False, "code": code, "message": message})

    def send_message(self, message):
        self.sent.append(message)

    def async_handle_exception(self, msg, err):
        self.send_error(msg["id"], "unauthorized" if isinstance(err, Unauthorized) else "unknown_error", str(err))


async def ws(hass, user, command, **fields):
    """Run one command as `user`; returns the result, or {"error": code, "message": ...}."""
    handler, schema = hass.data["websocket_api"][f"{DOMAIN}/{command}"]
    msg = {"id": 1, "type": f"{DOMAIN}/{command}", **fields}
    msg = schema(msg) if callable(schema) else msg  # False when a command takes no fields.
    connection = Connection(user)
    try:
        handler(hass, connection, msg)
    except Unauthorized:
        return {"error": "unauthorized", "message": "admin only"}
    await hass.async_block_till_done(wait_background_tasks=True)
    reply = next(m for m in connection.sent if m.get("id") == 1 and "success" in m)
    return reply["result"] if reply["success"] else {"error": reply["code"], "message": reply["message"]}


def light(hass, entity_id):
    state = hass.states.get(entity_id)
    return state.state, state.attributes.get("brightness"), state.attributes.get("color_temp_kelvin"), \
        state.attributes.get("hs_color")


async def boot(directory):
    custom = Path(directory) / "custom_components"
    shutil.copytree(ROOT / "custom_components" / DOMAIN, custom / DOMAIN)
    shutil.copytree(ROOT / "tests" / "fake_light", custom / "fake_light")
    hass = HomeAssistant(directory)
    hass.config.skip_pip = True
    loader.async_setup(hass)
    hass.config_entries = config_entries.ConfigEntries(hass, {})
    assert await bootstrap.async_load_base_functionality(hass)  # Registries, as HA loads them.
    hass.auth = await auth_manager_from_config(hass, [{"type": "homeassistant"}], [])
    assert await async_setup_component(hass, "homeassistant", {})
    assert await async_setup_component(hass, "light", {"light": [{"platform": "fake_light"}]})
    await hass.async_block_till_done()
    return hass


async def scenario(directory):
    hass = await boot(directory)
    try:
        await check(hass)
    finally:
        await hass.async_stop(force=True)


async def check(hass):
    from custom_components.fake_light.light import COMMANDS

    # Rooms: Living (Sofa, Tv) on the ground floor, Bedroom (Bed) upstairs.
    floors, areas, entities = fr.async_get(hass), ar.async_get(hass), er.async_get(hass)
    ground, first = floors.async_create("Ground", level=0), floors.async_create("First", level=1)
    living = areas.async_create("Living", floor_id=ground.floor_id)
    bedroom = areas.async_create("Bedroom", floor_id=first.floor_id)
    for entity_id, area in (("light.my_sofa", living), ("light.my_tv", living), ("light.my_bed", bedroom)):
        entities.async_update_entity(entity_id, area_id=area.id)
    await hass.services.async_call("light", "turn_on", {"entity_id": "light.my_tv", "brightness": 200,
                                                        "color_temp_kelvin": 2700}, blocking=True)
    before = {e: light(hass, e) for e in ("light.my_sofa", "light.my_tv", "light.my_bed")}

    owner = await hass.auth.async_create_user("Owner", group_ids=["system-admin"])
    admin = await hass.auth.async_create_user("Admin", group_ids=["system-admin"])
    hass.auth._store._groups["tv-only"] = models.Group(
        id="tv-only", name="TV only", system_generated=False,
        policy={"entities": {"entity_ids": {"light.my_tv": True}}})
    guest = await hass.auth.async_create_user("Guest", group_ids=["tv-only"])
    assert owner.is_owner and not guest.is_admin

    # 0.6 and earlier stored five levels of sequences and two kinds of group. Set up with such a
    # store, as an upgrade would: it is converted to effects and sequences, keeping every ID.
    step = {"mode": "hs", "hs": [120, 100], "brightness": 60, "transition": 0, "hold": HOLD}
    flow = {"effect": "flow", "on_finish": "keep", "params": {}, "system": False}
    old = {
        "light_sequences": {
            "ls_pulse": {"id": "ls_pulse", "name": "Pulse", "loop": True, "lights": [], **flow,
                         "steps": [step, {**step, "hs": [240, 100]}]},
            "ls_tv": {"id": "ls_tv", "name": "TV warm", "loop": True, "lights": ["light.my_tv"], **flow, "steps": [
                {"mode": "color_temp", "kelvin": 2200, "brightness": 30, "transition": 0, "hold": HOLD}]}},
        "light_groups": {"lg_pair": {"id": "lg_pair", "name": "Living pair", "lights": ["light.my_sofa", "light.my_tv"],
                                     "area_id": living.id}},
        "room_groups": {"rg_all": {"id": "rg_all", "name": "Everywhere", "areas": [living.id, bedroom.id]}},
        "group_sequences": {"gs_chase": {"id": "gs_chase", "name": "Chase", "group_id": "lg_pair",
                                         "light_sequence": "ls_pulse", "mode": "stagger", "offset": 0.1}},
        "room_sequences": {
            "rs_party": {"id": "rs_party", "name": "Party", "area_id": living.id,
                         "assignments": {"group:lg_pair": "gs_chase"}},
            "rs_night": {"id": "rs_night", "name": "Night", "area_id": bedroom.id,
                         "assignments": {"light:light.my_bed": "ls_pulse"}}},
        "room_group_sequences": {
            "rgs_evening": {"id": "rgs_evening", "name": "Evening", "room_group": "rg_all",
                            "rooms": {living.id: "rs_party", bedroom.id: "rs_night"}},
            "rgs_up": {"id": "rgs_up", "name": "Upstairs", "room_group": f"floor:{first.floor_id}",
                       "rooms": {bedroom.id: "rs_night"}}},
        "house_sequences": {"hs_all": {"id": "hs_all", "name": "All", "parts": {"room_group:rg_all": "rgs_evening"}}},
    }
    storage = Path(hass.config.path(".storage"))
    storage.mkdir(exist_ok=True)
    (storage / "light_sequencer.data").write_text(json.dumps(
        {"version": 1, "minor_version": 1, "key": "light_sequencer.data", "data": old}))

    # Set up through the config flow, as a user would.
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {})
    assert result["type"] == "create_entry", result
    await hass.async_block_till_done()
    entry = hass.config_entries.async_entries(DOMAIN)[0]
    assert entry.state is config_entries.ConfigEntryState.LOADED
    assert hass.services.has_service(DOMAIN, "start") and hass.services.has_service(DOMAIN, "stop")
    assert "light-sequencer" in hass.data["frontend_panels"]
    assert hass.states.get("select.house_sequence").state == "Off"
    assert json.loads((storage / "light_sequencer.data.v1_backup").read_text())["data"] == old

    # Anyone may open the panel; only admins edit.
    assert hass.data["frontend_panels"]["light-sequencer"].require_admin is False
    assert (await ws(hass, guest, "save", collection="effects", item={}))["error"] == "unauthorized"
    state = await ws(hass, admin, "state")
    assert {l["entity_id"] for l in state["lights"]} == {"light.my_sofa", "light.my_tv", "light.my_bed"}
    assert set(state["sequences"]) == {"ls_tv", "gs_chase", "rs_party", "rs_night", "rgs_evening", "rgs_up", "hs_all"}
    effects = {e["name"]: e["id"] for e in state["effects"].values()}
    assert effects["Pulse"] == "ls_pulse" and set(effects) == {"Pulse", "TV warm"}
    assert state["placement"]["rs_party"] == {"level": "room", "target": living.id, "lights": ["light.my_sofa", "light.my_tv"]}
    assert state["placement"]["hs_all"]["level"] == "house" and state["placement"]["rs_night"]["level"] == "light"

    async def save(collection, **item):
        saved = await ws(hass, admin, "save", collection=collection, item=item)
        assert "error" not in saved, saved
        return saved

    # New ones: an effect, and a sequence that plays it on a floor.
    glow = await save("effects", name="Glow", loop=True, steps=[step])
    await save("sequences", name="Ground glow", parts=[{"effect": glow["id"], "floors": [ground.floor_id]}])
    bad = await ws(hass, admin, "save", collection="sequences",
                   item={"name": "X", "parts": [{"effect": glow["id"], "lights": ["light.my_nope"]}]})
    assert bad["error"] == "light_sequencer_error" and "unknown light" in bad["message"]
    await hass.async_block_till_done()
    for entity_id in ("select.living_sequence", "select.my_tv_sequence", "select.my_bed_sequence", "select.ground_sequence"):
        assert hass.states.get(entity_id).state == "Off", entity_id
    assert hass.states.get("select.house_sequence").attributes["options"] == ["Off", "All", "Evening"]
    assert hass.states.get("select.living_sequence").attributes["options"] == ["Off", "Chase", "Party"]
    assert hass.states.get("select.my_bed_sequence").attributes["options"] == ["Off", "Night", "Upstairs"]

    # A non-admin sees only what covers lights they can see, trimmed to those lights.
    # Floor plans: admins place lights and save pictures; others get only the plans of floors
    # they can see, with only their own lights' places. The admin also saves pictures for a floor
    # the guest cannot see, and for "other" and "house", which the guest has no light on.
    plan = {"plans": {
        ground.floor_id: {"image": "/local/plan.png",
                          "positions": {"light.my_tv": [10, 20], "light.my_sofa": [30, 40]}},
        first.floor_id: {"image": "/local/first-secret.png", "positions": {"light.my_bed": [50, 60]}},
        "other": {"image": "/local/other-secret.png", "positions": {}},
        "house": {"image": "/local/house-secret.png", "positions": {}}}}
    assert (await ws(hass, guest, "save_layout", layout=plan))["error"] == "unauthorized"
    assert (await ws(hass, admin, "save_layout", layout=plan))["plans"][ground.floor_id]["positions"]["light.my_tv"] == [10, 20]
    assert (await ws(hass, admin, "save_layout", layout={"plans": {"x": {"image": "nope"}}}))["error"] == "light_sequencer_error"
    assert json.loads((storage / "light_sequencer.layout").read_text())["data"] == plan
    admin_view = await ws(hass, admin, "state")
    assert admin_view["layout"]["plans"] == plan["plans"], "admins still get every saved plan, image and position"
    seen = await ws(hass, guest, "state")
    assert seen["layout"]["plans"] == {ground.floor_id: {"image": "/local/plan.png",
                                                         "positions": {"light.my_tv": [10, 20]}}}
    assert set(seen["layout"]["plans"]) == {f["id"] for f in seen["floors"]}
    for hidden in ("first-secret", "other-secret", "house-secret", first.floor_id + "\""):
        assert hidden not in json.dumps(seen["layout"]), hidden
    assert seen["can_edit"] is False and state["can_edit"] is True
    assert [(l["entity_id"], l["can_control"]) for l in seen["lights"]] == [("light.my_tv", True)]
    assert [a["id"] for a in seen["areas"]] == [living.id] and [f["id"] for f in seen["floors"]] == [ground.floor_id]
    assert {s["name"] for s in seen["sequences"].values()} == {"TV warm", "Chase", "Party", "Evening", "All",
                                                               "Ground glow"}, "Night and Upstairs cover only the bed"
    assert seen["sequences"]["gs_chase"]["parts"][0]["lights"] == ["light.my_tv"]
    assert seen["placement"]["gs_chase"]["lights"] == ["light.my_tv"]
    assert all(s["can_play"] for s in seen["sequences"].values()) and set(seen["effects"]) == set(effects.values()) | {glow["id"]}

    # The light's popup: the sequences covering this light by where they belong, then the effects.
    popup = await ws(hass, guest, "for_light", entity_id="light.my_tv")
    assert [(l["level"], l["name"], [s["name"] for s in l["sequences"]]) for l in popup["levels"]] == [
        ("light", "My tv", ["TV warm"]), ("room", "Living", ["Chase", "Party"]), ("floor", "Ground", ["Ground glow"]),
        ("house", "House", ["All", "Evening"]), ("effect", "Effects", ["Glow", "Pulse", "TV warm"])]
    assert popup["can_control"] is True
    assert (await ws(hass, guest, "for_light", entity_id="light.my_bed"))["error"] == "unauthorized"

    # Start the room from the panel as the admin: both living lights play, as the admin.
    COMMANDS.clear()
    started = await ws(hass, admin, "start", sequence_id="rs_party")
    await asyncio.sleep(HOLD * 1.5)
    assert {c[0] for c in COMMANDS} == {"light.my_sofa", "light.my_tv"}
    assert {c[3] for c in COMMANDS} == {admin.id}, "light calls carry the starting user"
    assert light(hass, "light.my_sofa")[3] is not None
    await hass.async_block_till_done()
    assert hass.states.get("select.living_sequence").state == "Party"
    assert hass.states.get("select.living_sequence").attributes["run_id"] == started["run_id"]

    # A guest may play a sequence on their own light, which takes it over from the room...
    mine = await ws(hass, guest, "start", sequence_id="ls_tv")
    assert "run_id" in mine, mine
    await asyncio.sleep(HOLD)
    assert light(hass, "light.my_tv")[2] == 2200 and COMMANDS[-1][3] == guest.id
    assert hass.states.get("select.living_sequence").attributes["lights"] == ["light.my_sofa"]
    # ...but not sequences only on lights they can't control, nor stop those.
    refused = await ws(hass, guest, "start", sequence_id="rs_night")
    assert refused["error"] == "unauthorized"
    assert (await ws(hass, guest, "stop", run_id=started["run_id"]))["error"] == "unauthorized"
    # Stopping the guest's run restores the TV as it was before the room took it.
    assert (await ws(hass, guest, "stop", run_id=mine["run_id"]))["restored"] == ["light.my_tv"]
    assert light(hass, "light.my_tv") == before["light.my_tv"]
    # An effect plays on the light it is started on, from the light's popup.
    effect_run = await ws(hass, guest, "start", sequence_id="ls_pulse", entity_ids=["light.my_tv"])
    await asyncio.sleep(HOLD / 2)
    assert light(hass, "light.my_tv")[3] is not None
    assert (await ws(hass, guest, "stop", run_id=effect_run["run_id"]))["restored"] == ["light.my_tv"]
    assert light(hass, "light.my_tv") == before["light.my_tv"]

    # A house sequence started by the guest plays only on the light they control.
    COMMANDS.clear()
    partial = await ws(hass, guest, "start", sequence_id="hs_all")
    await asyncio.sleep(HOLD)
    run = next(r for r in (await ws(hass, admin, "state"))["runs"] if r["run_id"] == partial["run_id"])
    assert run["lights"] == ["light.my_tv"] and {c[0] for c in COMMANDS if c[3] == guest.id} == {"light.my_tv"}
    assert (await ws(hass, guest, "stop", sequence_id="hs_all"))["restored"] == ["light.my_tv"]
    assert light(hass, "light.my_tv") == before["light.my_tv"]

    # A house sequence takes over the rest; stopping it puts every light back.
    await hass.services.async_call(DOMAIN, "start", {"sequence_id": "hs_all"}, blocking=True,
                                   context=Context(user_id=admin.id))
    await asyncio.sleep(HOLD)
    await hass.async_block_till_done()
    assert hass.states.get("select.living_sequence").state == "Off", "the room run was taken over"
    assert hass.states.get("select.house_sequence").state == "All"
    assert light(hass, "light.my_bed")[0] == "on"
    await hass.services.async_call(DOMAIN, "stop", {}, blocking=True, context=Context(user_id=admin.id))
    assert {e: light(hass, e) for e in before} == before
    await hass.async_block_till_done()
    assert hass.states.get("select.house_sequence").state == "Off"

    # A system effect: not in popups or selects, but an automation starts it by name.
    alert = await save("effects", name="Doorbell flash", effect="strobe", system=True,
                       params={"flashes": 1, "on": 0.3, "off": 0.3})
    await hass.async_block_till_done()
    popup = await ws(hass, guest, "for_light", entity_id="light.my_tv")
    assert "Doorbell flash" not in [s["name"] for level in popup["levels"] for s in level["sequences"]]
    assert "Doorbell flash" not in hass.states.get("select.my_tv_sequence").attributes["options"]
    COMMANDS.clear()
    await hass.services.async_call(DOMAIN, "start", {"sequence_id": "doorbell flash", "entity_id": "light.my_tv"},
                                   blocking=True)
    await asyncio.sleep(1)
    await hass.async_block_till_done()
    assert [(c[0], c[1]) for c in COMMANDS[:2]] == [("light.my_tv", "turn_on"), ("light.my_tv", "turn_off")]
    assert light(hass, "light.my_tv") == before["light.my_tv"], "a strobe puts the light back"
    assert alert["id"] not in [r["sequence_id"] for r in (await ws(hass, admin, "state"))["runs"]]

    # The select entities start and stop too, as the user who picks the option.
    await hass.services.async_call("select", "select_option", {"entity_id": "select.my_bed_sequence",
                                                               "option": "Upstairs"}, blocking=True,
                                   context=Context(user_id=admin.id))
    await asyncio.sleep(HOLD / 2)
    assert light(hass, "light.my_bed")[0] == "on" and COMMANDS[-1][3] == admin.id
    with pytest.raises(Unauthorized):
        await hass.services.async_call("select", "select_option", {"entity_id": "select.my_bed_sequence",
                                                                   "option": "Off"}, blocking=True,
                                       context=Context(user_id=guest.id))
    await hass.services.async_call("select", "select_option", {"entity_id": "select.my_bed_sequence",
                                                               "option": "Off"}, blocking=True)
    assert light(hass, "light.my_bed") == before["light.my_bed"]

    # Changing a playing light by hand takes it back: the sequence lets go and leaves it as set.
    night_run = (await ws(hass, admin, "start", sequence_id="rs_night"))["run_id"]
    await asyncio.sleep(HOLD / 2)
    state = hass.states.get("light.my_bed")
    hass.states.async_set("light.my_bed", "on", dict(state.attributes), context=Context())  # a plain report
    await hass.async_block_till_done()
    assert night_run in [r["run_id"] for r in (await ws(hass, admin, "state"))["runs"]], "a report isn't a change"
    await hass.services.async_call("light", "turn_on", {"entity_id": "light.my_bed", "brightness": 10,
                                                        "color_temp_kelvin": 2500}, blocking=True,
                                   context=Context(user_id=admin.id))
    await hass.async_block_till_done()
    assert night_run not in [r["run_id"] for r in (await ws(hass, admin, "state"))["runs"]]
    await asyncio.sleep(HOLD * 2)
    assert light(hass, "light.my_bed")[:3] == ("on", 10, 2500), "kept as set, not restored or played on"
    await hass.services.async_call("light", "turn_off", {"entity_id": "light.my_bed"}, blocking=True)
    night_run = (await ws(hass, admin, "start", sequence_id="rs_night"))["run_id"]
    await asyncio.sleep(HOLD / 2)
    hass.states.async_set("light.my_bed", "off", {}, context=Context())  # switched off at the device
    await hass.async_block_till_done()
    assert night_run not in [r["run_id"] for r in (await ws(hass, admin, "state"))["runs"]]
    await hass.services.async_call("light", "turn_off", {"entity_id": "light.my_bed"}, blocking=True)

    # In-use items can't be deleted.
    assert "Evening" in (await ws(hass, admin, "delete", collection="sequences", item_id="rs_party"))["message"]
    assert "Chase" in (await ws(hass, admin, "delete", collection="effects", item_id="ls_pulse"))["message"]
    assert (await ws(hass, admin, "delete", collection="sequences", item_id="hs_all")) == {}

    # Stored in the new form, and back after a reload; unloading stops sequences and restores the lights.
    await ws(hass, admin, "start", sequence_id="rs_night")
    await asyncio.sleep(HOLD / 2)
    assert await hass.config_entries.async_reload(entry.entry_id)
    assert light(hass, "light.my_bed") == before["light.my_bed"], "reload restored the playing light"
    assert json.loads((storage / "light_sequencer.data").read_text())["version"] == 2
    state = await ws(hass, admin, "state")
    assert {"rs_party", "rs_night"} <= set(state["sequences"]) and "hs_all" not in state["sequences"]
    assert state["runs"] == []
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert not hass.services.has_service(DOMAIN, "start")
    assert "light-sequencer" not in hass.data["frontend_panels"]



def test_integration_in_home_assistant():
    with TemporaryDirectory() as directory:
        sys.path.insert(0, directory)
        try:
            asyncio.run(asyncio.wait_for(scenario(directory), 60))
        finally:
            sys.path.remove(directory)
            for name in [m for m in sys.modules if m.startswith("custom_components")]:
                del sys.modules[name]
