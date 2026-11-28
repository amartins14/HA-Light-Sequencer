"""Websocket API for the panel (admins) and the light popup (any user, own lights only)."""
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
    return [run for run in manager.engine.state() if all(manager.can_read(user, e) for e in run["lights"])]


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
@websocket_api.require_admin
@websocket_api.async_response
@_guard
async def ws_state(hass, connection, msg):
    manager = _manager(hass)
    topo = manager.topology()
    lights = [{"entity_id": e, "name": topo.names.get(e, e), "area_id": a,
               "color_modes": (s := hass.states.get(e)) and s.attributes.get("supported_color_modes") or []}
              for e, a in sorted(topo.light_areas.items(), key=lambda i: topo.names.get(i[0], i[0]).lower())]
    connection.send_result(msg["id"], {
        "version": VERSION, **manager.library.data,
        "room_group_list": [{"id": k, **v} for k, v in manager.library.room_groups(topo).items()],
        "areas": sorted(({"id": k, **v} for k, v in topo.areas.items()), key=lambda a: a["name"].lower()),
        "floors": [{"id": k, **v} for k, v in topo.floors.items()],
        "lights": lights, "runs": manager.engine.state()})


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
