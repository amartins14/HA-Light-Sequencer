"""Websocket API for the panel and the light popup.

Anyone may see and play sequences, limited to the lights their permissions let them see and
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
    """The library as a non-admin sees it: only what covers lights they can see, trimmed to those
    lights, without system sequences, and each sequence marked with whether they can play it."""
    library = manager.library
    seen = {e for e in topo.light_areas if manager.can_read(user, e)}
    data = copy.deepcopy(data)
    groups = data["light_groups"]
    for gid, group in list(groups.items()):
        group["lights"] = [e for e in group["lights"] if e in seen]
        if not group["lights"]:
            del groups[gid]
    for collection in ("light_sequences", "group_sequences", "room_sequences",
                       "room_group_sequences", "house_sequences"):
        items = data[collection]
        for sid, item in list(items.items()):
            if item.get("system"):
                del items[sid]
                continue
            if collection == "light_sequences" and not item["lights"]:
                item["can_play"] = True  # Played from a light the user picks.
                continue
            try:
                lights = list(library.resolve(sid, topo)["plan"])
            except SequenceError:
                lights = []
            if not any(e in seen for e in lights):
                del items[sid]
                continue
            item["can_play"] = any(manager.can_control(user, e) for e in lights)
            if collection == "light_sequences":
                item["lights"] = [e for e in item["lights"] if e in seen]
            elif collection == "room_sequences":
                item["assignments"] = {k: v for k, v in item["assignments"].items()
                                       if (k.partition(":")[2] in seen if k.startswith("light:")
                                           else k.partition(":")[2] in groups)}
    return data


def register(hass):
    for handler in (ws_state, ws_save, ws_delete, ws_for_light, ws_start, ws_stop, ws_subscribe):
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
    room_groups = [{"id": k, **v} for k, v in manager.library.room_groups(topo).items()]
    if not admin:
        room_groups = [{**g, "areas": [a for a in g["areas"] if a in areas]} for g in room_groups]
        room_groups = [g for g in room_groups if g["areas"]]
    data = manager.library.data if admin else _for_user(manager, user, topo, manager.library.data)
    if not admin:
        data["room_groups"] = {g["id"]: data["room_groups"][g["id"]] | {"areas": g["areas"]}
                               for g in room_groups if g["id"] in data["room_groups"]}
    connection.send_result(msg["id"], {
        "version": VERSION, "can_edit": admin, **data,
        "room_group_list": room_groups,
        "areas": sorted(({"id": k, **v} for k, v in areas.items()), key=lambda a: a["name"].lower()),
        "floors": [{"id": k, **v} for k, v in topo.floors.items()
                   if admin or any(g["id"] == f"floor:{k}" for g in room_groups)],
        "lights": lights, "runs": _visible_runs(manager, user)})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/save",
                                  vol.Required("collection"): vol.In(COLLECTIONS), vol.Required("item"): dict})
@websocket_api.require_admin
@websocket_api.async_response
@_guard
async def ws_save(hass, connection, msg):
    saved = await _manager(hass).save(msg["collection"], msg["item"])
    connection.send_result(msg["id"], saved)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/delete",
                                  vol.Required("collection"): vol.In(COLLECTIONS), vol.Required("item_id"): str})
@websocket_api.require_admin
@websocket_api.async_response
@_guard
async def ws_delete(hass, connection, msg):
    manager = _manager(hass)
    if msg["collection"] in ("light_sequences", "group_sequences", "room_sequences",
                             "room_group_sequences", "house_sequences"):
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
