"""Websocket API for the panel and the light popup.

Anyone may see and play effects and sequences, limited to the lights their permissions let them see and
control; only admins create, edit and delete."""
import copy

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import callback
from homeassistant.exceptions import Unauthorized

from .const import DOMAIN, VERSION
from .model import COLLECTIONS, SequenceError

ERROR = "light_sequencer_error"


def _manager(hass):
    manager = hass.data.get(DOMAIN)
    if manager is None:
        raise SequenceError("Light Sequencer is disabled.")
    return manager


def _visible_runs(manager, user):
    """Runs on lights the user can see, showing only those lights."""
    if user.is_admin:
        return manager.engine.state()
    runs = []
    for run in manager.engine.state():
        lights = [e for e in run["lights"] if manager.can_read(user, e)]
        if lights:
            runs.append({**run, "lights": lights})
    return runs


def _for_user(manager, user, topo, data):
    """The library as a non-admin sees it: effects (played on lights they pick) and the sequences
    that cover lights they can see, without system ones, with listed lights trimmed to those they
    can see, and each sequence marked with whether they can play it."""
    library = manager.library
    seen = {e for e in topo.light_areas if manager.can_read(user, e)}
    data = copy.deepcopy(data)
    data["effects"] = {k: {**v, "can_play": True} for k, v in data["effects"].items() if not v.get("system")}
    sequences = data["sequences"]
    for sid, item in list(sequences.items()):
        lights = list(library.plan(sid, topo))
        if item.get("system") or not any(e in seen for e in lights):
            del sequences[sid]
            continue
        item["can_play"] = any(manager.can_control(user, e) for e in lights)
        for part in item["parts"]:
            if "lights" in part:
                part["lights"] = [e for e in part["lights"] if e in seen]
    return data


def register(hass):
    for handler in (ws_state, ws_save, ws_delete, ws_for_light, ws_start, ws_stop, ws_subscribe, ws_save_layout):
        websocket_api.async_register_command(hass, handler)


def _guard(handler):
    """Send model errors and refused permissions back as websocket errors."""
    async def wrapped(hass, connection, msg):
        try:
            await handler(hass, connection, msg)
        except SequenceError as err:
            connection.send_error(msg["id"], ERROR, str(err))
        except Unauthorized:
            connection.send_error(msg["id"], websocket_api.ERR_UNAUTHORIZED, "You can't control all of these lights.")
    wrapped.__name__ = handler.__name__
    return wrapped


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/state"})
@websocket_api.async_response
@_guard
async def ws_state(hass, connection, msg):
    """Everything the panel shows. Non-admins get only what covers lights they can see."""
    manager, user = _manager(hass), connection.user
    topo = manager.topology()
    admin = user.is_admin
    seen = {e for e in topo.light_areas if admin or manager.can_read(user, e)}
    lights = [{"entity_id": e, "name": topo.names.get(e, e), "area_id": a,
               "color_modes": (s := hass.states.get(e)) and s.attributes.get("supported_color_modes") or [],
               "can_control": admin or manager.can_control(user, e)}
              for e, a in sorted(topo.light_areas.items(), key=lambda i: topo.names.get(i[0], i[0]).lower())
              if e in seen]
    areas = {k: v for k, v in topo.areas.items() if admin or k in {l["area_id"] for l in lights}}
    floors = {k: v for k, v in topo.floors.items() if admin or any(a["floor_id"] == k for a in areas.values())}
    data = manager.library.data if admin else _for_user(manager, user, topo, manager.library.data)
    placement = {}
    for sid in data["sequences"]:
        level, target = manager.library.placement(sid, topo)
        placement[sid] = {"level": level, "target": target, "lights": sorted(e for e in manager.library.plan(sid, topo) if e in seen)}
    plans = manager.layout["plans"]
    if not admin:
        # Only the plans the user can see, as the panel groups them: a visible floor, "other" for
        # lights with no room or no known floor, "house" when the home has no floors at all.
        keep = set(floors)
        if topo.floors:
            if any(topo.areas.get(l["area_id"], {}).get("floor_id") not in topo.floors for l in lights):
                keep.add("other")
        elif lights:
            keep.add("house")
        plans = {k: p for k, p in plans.items() if k in keep}
    layout = {"plans": {k: {**p, "positions": {e: v for e, v in p["positions"].items() if e in seen}}
                        for k, p in plans.items()}}
    connection.send_result(msg["id"], {
        "version": VERSION, "layout": layout, "can_edit": admin, **data, "placement": placement,
        "areas": sorted(({"id": k, **v} for k, v in areas.items()), key=lambda a: a["name"].lower()),
        "floors": [{"id": k, **v} for k, v in floors.items()],
        "lights": lights, "runs": _visible_runs(manager, user)})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/save",
                                  vol.Required("collection"): vol.In(COLLECTIONS), vol.Required("item"): dict})
@websocket_api.require_admin
@websocket_api.async_response
@_guard
async def ws_save(hass, connection, msg):
    saved = await _manager(hass).save(msg["collection"], msg["item"])
    connection.send_result(msg["id"], saved)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/save_layout", vol.Required("layout"): dict})
@websocket_api.require_admin
@websocket_api.async_response
@_guard
async def ws_save_layout(hass, connection, msg):
    """Where lights sit on each floor plan, and the plans' pictures."""
    connection.send_result(msg["id"], await _manager(hass).save_layout(msg["layout"]))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/delete",
                                  vol.Required("collection"): vol.In(COLLECTIONS), vol.Required("item_id"): str})
@websocket_api.require_admin
@websocket_api.async_response
@_guard
async def ws_delete(hass, connection, msg):
    manager = _manager(hass)
    if msg["item_id"] in manager.library.data[msg["collection"]]:
        await manager.stop(connection.context(msg), sequence_id=msg["item_id"])
    await manager.delete(msg["collection"], msg["item_id"])
    connection.send_result(msg["id"], {})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/for_light", vol.Required("entity_id"): str})
@websocket_api.async_response
@_guard
async def ws_for_light(hass, connection, msg):
    manager = _manager(hass)
    manager.require(connection.user, [msg["entity_id"]], "read")
    result = manager.for_light(msg["entity_id"])
    result["can_control"] = connection.user.permissions.check_entity(msg["entity_id"], "control")
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/start", vol.Required("sequence_id"): str,
                                  vol.Optional("entity_ids"): [str]})
@websocket_api.async_response
@_guard
async def ws_start(hass, connection, msg):
    run_id = await _manager(hass).start(msg["sequence_id"], connection.context(msg), msg.get("entity_ids"))
    connection.send_result(msg["id"], {"run_id": run_id})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/stop", vol.Optional("run_id"): str,
                                  vol.Optional("sequence_id"): str, vol.Optional("entity_ids"): [str]})
@websocket_api.async_response
@_guard
async def ws_stop(hass, connection, msg):
    manager = _manager(hass)
    if not any(k in msg for k in ("run_id", "sequence_id", "entity_ids")) and not connection.user.is_admin:
        raise SequenceError("Say what to stop.")
    restored = await manager.stop(connection.context(msg), run_id=msg.get("run_id"),
                                  sequence_id=msg.get("sequence_id"), entity_ids=msg.get("entity_ids"))
    connection.send_result(msg["id"], {"restored": restored})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/subscribe"})
@websocket_api.async_response
@_guard
async def ws_subscribe(hass, connection, msg):
    """Pushes {"runs": [...]} whenever sequences start, stop or are edited."""
    manager = _manager(hass)

    @callback
    def send():
        connection.send_message(websocket_api.event_message(msg["id"], {"runs": _visible_runs(manager, connection.user)}))

    connection.subscriptions[msg["id"]] = manager.listen(send)
    connection.send_result(msg["id"])
    send()
