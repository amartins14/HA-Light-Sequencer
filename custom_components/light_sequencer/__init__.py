"""Light Sequencer: light effects and sequences for lights, light groups, rooms, room groups and
the whole house, played by Home Assistant itself.

Sequences are edited in the Sequences sidebar panel (admins) and started from it, from a light's
own popup (any user, for lights they may control), from the `start`/`stop` actions, or from
the "active sequence" select entities.
"""
import logging
from pathlib import Path

import voluptuous as vol
from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.const import EVENT_STATE_CHANGED, Platform
from homeassistant.core import ServiceCall, SupportsResponse, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import area_registry as ar, config_validation as cv, device_registry as dr
from homeassistant.helpers import entity_registry as er, floor_registry as fr

from . import websocket
from .const import ASSETS, DOMAIN, PANEL_URL, VERSION
from .manager import Manager
from .model import SequenceError

_LOGGER = logging.getLogger(__name__)
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
PLATFORMS = [Platform.SELECT]
MORE_INFO_JS = f"{ASSETS}/more-info.js?v={VERSION}"

START_SCHEMA = vol.Schema({vol.Required("sequence_id"): cv.string, vol.Optional("entity_id"): cv.entity_ids})
STOP_SCHEMA = vol.Schema({vol.Optional("run_id"): cv.string, vol.Optional("sequence_id"): cv.string,
                          vol.Optional("entity_id"): cv.entity_ids})


async def async_setup(hass, config):
    await hass.http.async_register_static_paths([
        StaticPathConfig(ASSETS, str(Path(__file__).parent / "frontend"), False)])
    websocket.register(hass)
    return True


async def async_setup_entry(hass, entry):
    manager = Manager(hass)
    await manager.load()
    hass.data[DOMAIN] = manager

    async def start(call: ServiceCall):
        try:
            return {"run_id": await manager.start(call.data["sequence_id"], call.context, call.data.get("entity_id"))}
        except SequenceError as err:
            raise HomeAssistantError(str(err)) from err

    async def stop(call: ServiceCall):
        restored = await manager.stop(call.context, run_id=call.data.get("run_id"),
                                      sequence_id=call.data.get("sequence_id"), entity_ids=call.data.get("entity_id"))
        return {"restored": restored}

    hass.services.async_register(DOMAIN, "start", start, START_SCHEMA, supports_response=SupportsResponse.OPTIONAL)
    hass.services.async_register(DOMAIN, "stop", stop, STOP_SCHEMA, supports_response=SupportsResponse.OPTIONAL)

    # Rooms, floors and lights changing can change what a sequence covers and which entities exist.
    @callback
    def registry_changed(_event):
        manager.changed()

    # Someone changing a playing light by hand takes it back from its sequence.
    entry.async_on_unload(hass.bus.async_listen(EVENT_STATE_CHANGED, manager.state_changed))

    for event in (ar.EVENT_AREA_REGISTRY_UPDATED, fr.EVENT_FLOOR_REGISTRY_UPDATED,
                  dr.EVENT_DEVICE_REGISTRY_UPDATED, er.EVENT_ENTITY_REGISTRY_UPDATED):
        entry.async_on_unload(hass.bus.async_listen(event, registry_changed))

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    await panel_custom.async_register_panel(
        hass=hass, webcomponent_name="light-sequencer-panel", frontend_url_path=PANEL_URL,
        sidebar_title="Sequences", sidebar_icon="mdi:string-lights",
        module_url=f"{ASSETS}/panel.js?v={VERSION}", require_admin=False, config={"version": VERSION})
    # Adds a "Sequences" section to HA's own light popup.
    frontend.add_extra_js_url(hass, MORE_INFO_JS)
    return True


async def async_unload_entry(hass, entry):
    unloaded = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    manager = hass.data.pop(DOMAIN, None)
    if manager is not None:
        await manager.engine.stop()  # Put every light back as it was.
    frontend.remove_extra_js_url(hass, MORE_INFO_JS)
    frontend.async_remove_panel(hass, PANEL_URL)
    for service in ("start", "stop"):
        hass.services.async_remove(DOMAIN, service)
    return unloaded
