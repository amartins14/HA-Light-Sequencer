"""One select for the house and for each floor, room and light that sequences belong to,
showing the sequence playing there ("Off" when none).

Choosing an option starts that sequence as the user who chose it; "Off" stops it and restores
the lights. Entities follow the stored sequences: added for new targets, removed with the last
sequence of a target (the House one always exists).
"""
import re

from homeassistant.components.select import SelectEntity
from homeassistant.core import Context, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er

from .const import DOMAIN
from .model import SequenceError

OFF = "Off"
LEVEL_ICONS = {"light": "mdi:lightbulb-auto", "room": "mdi:sofa", "floor": "mdi:home-floor-1",
               "house": "mdi:home-lightbulb"}


def _key(level, target):
    if level == "floor":  # Floors were "room groups" before 0.7; keep their entities.
        level, target = "room_group", f"floor:{target}"
    return re.sub(r"[^a-z0-9_]+", "_", f"{level}_{target}".lower())


async def async_setup_entry(hass, entry, async_add_entities):
    manager = hass.data[DOMAIN]
    entities = {}

    @callback
    def sync():
        rows = {_key(level, target): (level, target, name, ids)
                for level, target, name, ids in manager.library.targets(manager.topology())}
        new = []
        for key, row in rows.items():
            if key in entities:
                entities[key].set_row(row)
            else:
                entities[key] = SequenceSelect(manager, key, row)
                new.append(entities[key])
        registry = er.async_get(hass)
        for key in set(entities) - set(rows):
            entity = entities.pop(key)
            if entity.registry_entry is not None:
                registry.async_remove(entity.entity_id)
            else:
                hass.async_create_task(entity.async_remove())
        if new:
            async_add_entities(new)

    sync()
    entry.async_on_unload(manager.listen(sync))


class SequenceSelect(SelectEntity):
    _attr_should_poll = False

    def __init__(self, manager, key, row):
        self._manager = manager
        self._attr_unique_id = key
        self._level, self._target = row[0], row[1]
        self._attr_icon = LEVEL_ICONS[self._level]
        self.set_row(row, write=False)

    def set_row(self, row, write=True):
        _level, _target, name, ids = row
        library = self._manager.library
        self._attr_name = f"{name} sequence"
        self._ids = {}
        for sequence_id in ids:
            label = library.find(sequence_id)[1]["name"]
            while label in self._ids or label == OFF:
                label += " ·"  # Keep options unique when two sequences share a name.
            self._ids[label] = sequence_id
        self._attr_options = [OFF, *self._ids]
        if write and self.hass is not None and self.entity_id:
            self.async_write_ha_state()

    @property
    def current_option(self):
        run = self._manager.engine.active(self._level, self._target)
        if run is None:
            return OFF
        return next((label for label, sid in self._ids.items() if sid == run.sequence_id), None)

    @property
    def extra_state_attributes(self):
        run = self._manager.engine.active(self._level, self._target)
        return {"level": self._level, "target": self._target, "run_id": run.run_id if run else None,
                "lights": run.as_dict()["lights"] if run else []}

    async def async_select_option(self, option):
        context = self._context or Context()
        try:
            if option == OFF:
                if self._level == "light":
                    await self._manager.stop(context, entity_ids=[self._target])
                elif run := self._manager.engine.active(self._level, self._target):
                    await self._manager.stop(context, run_id=run.run_id)
                return
            await self._manager.start(self._ids[option], context)
        except SequenceError as err:
            raise HomeAssistantError(str(err)) from err
