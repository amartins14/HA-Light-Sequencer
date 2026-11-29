"""Against a real Home Assistant (skipped without one): the integration loads with its panel,
popup module, services and entities; sequences built through the websocket API play on real
light entities with the user's permissions, and stopping restores them via HA's own scene restore.

Runs offline in the HA container, e.g.:
  docker run --rm -v "$PWD:/work" -w /work --entrypoint sh ghcr.io/home-assistant/home-assistant:2026.10.1 \
    -c "pip install pytest && python -m pytest tests"
"""
import asyncio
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
    for entity_id, area in (("light.sofa", living), ("light.tv", living), ("light.bed", bedroom)):
        entities.async_update_entity(entity_id, area_id=area.id)
    await hass.services.async_call("light", "turn_on", {"entity_id": "light.tv", "brightness": 200,
                                                        "color_temp_kelvin": 2700}, blocking=True)
    before = {e: light(hass, e) for e in ("light.sofa", "light.tv", "light.bed")}

    owner = await hass.auth.async_create_user("Owner", group_ids=["system-admin"])
    admin = await hass.auth.async_create_user("Admin", group_ids=["system-admin"])
    hass.auth._store._groups["tv-only"] = models.Group(
        id="tv-only", name="TV only", system_generated=False,
        policy={"entities": {"entity_ids": {"light.tv": True}}})
    guest = await hass.auth.async_create_user("Guest", group_ids=["tv-only"])
    assert owner.is_owner and not guest.is_admin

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

    # Anyone may open the panel; only admins edit.
    assert hass.data["frontend_panels"]["light-sequencer"].require_admin is False
    assert (await ws(hass, guest, "save", collection="light_groups", item={}))["error"] == "unauthorized"
    state = await ws(hass, admin, "state")
    assert {l["entity_id"] for l in state["lights"]} == {"light.sofa", "light.tv", "light.bed"}
    assert {g["id"] for g in state["room_group_list"]} == {f"floor:{ground.floor_id}", f"floor:{first.floor_id}"}

    async def save(collection, **item):
        saved = await ws(hass, admin, "save", collection=collection, item=item)
        assert "error" not in saved, saved
        return saved

    step = {"mode": "hs", "hs": [120, 100], "brightness": 60, "transition": 0, "hold": HOLD}
    pulse = await save("light_sequences", name="Pulse", loop=True, steps=[step, {**step, "hs": [240, 100]}])
    tv_warm = await save("light_sequences", name="TV warm", lights=["light.tv"], loop=True, steps=[
        {"mode": "color_temp", "kelvin": 2200, "brightness": 30, "transition": 0, "hold": HOLD}])
    pair = await save("light_groups", name="Living pair", lights=["light.sofa", "light.tv"], area_id=living.id)
    chase = await save("group_sequences", name="Chase", group_id=pair["id"], light_sequence=pulse["id"],
                       mode="stagger", offset=0.1)
    party = await save("room_sequences", name="Party", area_id=living.id,
                       assignments={f"group:{pair['id']}": chase["id"]})
    night = await save("room_sequences", name="Night", area_id=bedroom.id,
                       assignments={"light:light.bed": pulse["id"]})
    everywhere = await save("room_groups", name="Everywhere", areas=[living.id, bedroom.id])
    evening = await save("room_group_sequences", name="Evening", room_group=everywhere["id"],
                         rooms={living.id: party["id"], bedroom.id: night["id"]})
    await save("room_group_sequences", name="Upstairs", room_group=f"floor:{first.floor_id}",
               rooms={bedroom.id: night["id"]})
    house = await save("house_sequences", name="All", parts={f"room_group:{everywhere['id']}": evening["id"]})
    bad = await ws(hass, admin, "save", collection="room_sequences",
                   item={"name": "X", "area_id": bedroom.id, "assignments": {"light:light.tv": pulse["id"]}})
    assert bad["error"] == "light_sequencer_error" and "not in this room" in bad["message"]
    await hass.async_block_till_done()
    for entity_id in ("select.living_sequence", "select.living_pair_sequence", "select.everywhere_sequence",
                      "select.first_sequence", "select.tv_sequence"):
        assert hass.states.get(entity_id).state == "Off", entity_id
    assert hass.states.get("select.house_sequence").attributes["options"] == ["Off", "All"]

    # A non-admin sees only what covers lights they can see, trimmed to those lights.
    seen = await ws(hass, guest, "state")
    assert seen["can_edit"] is False and state["can_edit"] is True
    assert [(l["entity_id"], l["can_control"]) for l in seen["lights"]] == [("light.tv", True)]
    assert [a["id"] for a in seen["areas"]] == [living.id]
    assert {g["id"] for g in seen["room_group_list"]} == {f"floor:{ground.floor_id}", everywhere["id"]}
    assert seen["room_groups"][everywhere["id"]]["areas"] == [living.id]
    assert seen["light_groups"][pair["id"]]["lights"] == ["light.tv"]
    assert {s["name"] for c in ("light_sequences", "group_sequences", "room_sequences", "room_group_sequences",
                                "house_sequences") for s in seen[c].values()} ==         {"Pulse", "TV warm", "Chase", "Party", "Evening", "All"}, "Night and Upstairs cover only the bedroom"
    assert all(s["can_play"] for s in seen["room_sequences"].values())

    # The light's popup: every level that has a sequence covering this light.
    popup = await ws(hass, guest, "for_light", entity_id="light.tv")
    assert [(l["level"], l["name"]) for l in popup["levels"]] == [
        ("light", "Tv"), ("group", "Living pair"), ("room", "Living"), ("room_group", "Everywhere"), ("house", "House")]
    assert popup["can_control"] is True
    assert (await ws(hass, guest, "for_light", entity_id="light.bed"))["error"] == "unauthorized"

    # Start the room from the popup as the admin: both living lights play, as the admin.
    COMMANDS.clear()
    started = await ws(hass, admin, "start", sequence_id=party["id"])
    await asyncio.sleep(HOLD * 1.5)
    assert {c[0] for c in COMMANDS} == {"light.sofa", "light.tv"}
    assert {c[3] for c in COMMANDS} == {admin.id}, "light calls carry the starting user"
    assert light(hass, "light.sofa")[3] is not None
    await hass.async_block_till_done()
    assert hass.states.get("select.living_sequence").state == "Party"
    assert hass.states.get("select.living_sequence").attributes["run_id"] == started["run_id"]

    # A guest may play a light sequence on their own light, which takes it over from the room...
    mine = await ws(hass, guest, "start", sequence_id=tv_warm["id"])
    assert "run_id" in mine, mine
    await asyncio.sleep(HOLD)
    assert light(hass, "light.tv")[2] == 2200 and COMMANDS[-1][3] == guest.id
    assert hass.states.get("select.living_sequence").attributes["lights"] == ["light.sofa"]
    # ...but not sequences only on lights they can't control, nor stop those.
    refused = await ws(hass, guest, "start", sequence_id=night["id"])
    assert refused["error"] == "unauthorized"
    assert (await ws(hass, guest, "stop", run_id=started["run_id"]))["error"] == "unauthorized"
    # Stopping the guest's run restores the TV as it was before the room took it.
    assert (await ws(hass, guest, "stop", run_id=mine["run_id"]))["restored"] == ["light.tv"]
    assert light(hass, "light.tv") == before["light.tv"]

    # A house sequence started by the guest plays only on the light they control.
    COMMANDS.clear()
    partial = await ws(hass, guest, "start", sequence_id=house["id"])
    await asyncio.sleep(HOLD)
    run = next(r for r in (await ws(hass, admin, "state"))["runs"] if r["run_id"] == partial["run_id"])
    assert run["lights"] == ["light.tv"] and {c[0] for c in COMMANDS if c[3] == guest.id} == {"light.tv"}
    assert (await ws(hass, guest, "stop", sequence_id=house["id"]))["restored"] == ["light.tv"]
    assert light(hass, "light.tv") == before["light.tv"]

    # A house sequence takes over the rest; stopping it puts every light back.
    await hass.services.async_call(DOMAIN, "start", {"sequence_id": house["id"]}, blocking=True,
                                   context=Context(user_id=admin.id))
    await asyncio.sleep(HOLD)
    await hass.async_block_till_done()
    assert hass.states.get("select.living_sequence").state == "Off", "the room run was taken over"
    assert hass.states.get("select.house_sequence").state == "All"
    assert light(hass, "light.bed")[0] == "on"
    await hass.services.async_call(DOMAIN, "stop", {}, blocking=True, context=Context(user_id=admin.id))
    assert {e: light(hass, e) for e in before} == before
    await hass.async_block_till_done()
    assert hass.states.get("select.house_sequence").state == "Off"

    # A system sequence: not in popups or selects, but an automation starts it by name.
    alert = await save("light_sequences", name="Doorbell flash", effect="strobe", system=True,
                       lights=["light.tv"], params={"flashes": 1, "on": 0.3, "off": 0.3})
    await hass.async_block_till_done()
    popup = await ws(hass, guest, "for_light", entity_id="light.tv")
    assert "Doorbell flash" not in [s["name"] for level in popup["levels"] for s in level["sequences"]]
    assert "Doorbell flash" not in hass.states.get("select.tv_sequence").attributes["options"]
    COMMANDS.clear()
    await hass.services.async_call(DOMAIN, "start", {"sequence_id": "doorbell flash"}, blocking=True)
    await asyncio.sleep(1)
    await hass.async_block_till_done()
    assert [(c[0], c[1]) for c in COMMANDS[:2]] == [("light.tv", "turn_on"), ("light.tv", "turn_off")]
    assert light(hass, "light.tv") == before["light.tv"], "a strobe puts the light back"
    assert alert["id"] not in [r["sequence_id"] for r in (await ws(hass, admin, "state"))["runs"]]

    # The select entities start and stop too, as the user who picks the option.
    await hass.services.async_call("select", "select_option", {"entity_id": "select.first_sequence",
                                                               "option": "Upstairs"}, blocking=True,
                                   context=Context(user_id=admin.id))
    await asyncio.sleep(HOLD / 2)
    assert light(hass, "light.bed")[0] == "on" and COMMANDS[-1][3] == admin.id
    with pytest.raises(Unauthorized):
        await hass.services.async_call("select", "select_option", {"entity_id": "select.first_sequence",
                                                                   "option": "Off"}, blocking=True,
                                       context=Context(user_id=guest.id))
    await hass.services.async_call("select", "select_option", {"entity_id": "select.first_sequence",
                                                               "option": "Off"}, blocking=True)
    assert light(hass, "light.bed") == before["light.bed"]

    # Changing a playing light by hand takes it back: the sequence lets go and leaves it as set.
    night_run = (await ws(hass, admin, "start", sequence_id=night["id"]))["run_id"]
    await asyncio.sleep(HOLD / 2)
    state = hass.states.get("light.bed")
    hass.states.async_set("light.bed", "on", dict(state.attributes), context=Context())  # a plain report
    await hass.async_block_till_done()
    assert night_run in [r["run_id"] for r in (await ws(hass, admin, "state"))["runs"]], "a report isn't a change"
    await hass.services.async_call("light", "turn_on", {"entity_id": "light.bed", "brightness": 10,
                                                        "color_temp_kelvin": 2500}, blocking=True,
                                   context=Context(user_id=admin.id))
    await hass.async_block_till_done()
    assert night_run not in [r["run_id"] for r in (await ws(hass, admin, "state"))["runs"]]
    await asyncio.sleep(HOLD * 2)
    assert light(hass, "light.bed")[:3] == ("on", 10, 2500), "kept as set, not restored or played on"
    await hass.services.async_call("light", "turn_off", {"entity_id": "light.bed"}, blocking=True)
    night_run = (await ws(hass, admin, "start", sequence_id=night["id"]))["run_id"]
    await asyncio.sleep(HOLD / 2)
    hass.states.async_set("light.bed", "off", {}, context=Context())  # switched off at the device
    await hass.async_block_till_done()
    assert night_run not in [r["run_id"] for r in (await ws(hass, admin, "state"))["runs"]]
    await hass.services.async_call("light", "turn_off", {"entity_id": "light.bed"}, blocking=True)

    # In-use items can't be deleted; deleting the last room sequence removes its entity.
    assert "Evening" in (await ws(hass, admin, "delete", collection="room_sequences", item_id=party["id"]))["message"]
    assert (await ws(hass, admin, "delete", collection="house_sequences", item_id=house["id"])) == {}

    # Stored, and back after a reload; unloading stops sequences and restores the lights.
    await ws(hass, admin, "start", sequence_id=night["id"])
    await asyncio.sleep(HOLD / 2)
    assert await hass.config_entries.async_reload(entry.entry_id)
    assert light(hass, "light.bed") == before["light.bed"], "reload restored the playing light"
    state = await ws(hass, admin, "state")
    assert set(state["room_sequences"]) == {party["id"], night["id"]} and state["house_sequences"] == {}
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
