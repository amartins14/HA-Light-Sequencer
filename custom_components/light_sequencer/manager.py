"""Connects the model and engine to Home Assistant: storage, registries, lights, permissions."""
import logging

from homeassistant.auth.permissions.const import POLICY_CONTROL, POLICY_READ
from homeassistant.const import STATE_OFF, STATE_ON, STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import Context, callback
from homeassistant.exceptions import Unauthorized
from homeassistant.helpers import area_registry as ar, device_registry as dr, entity_registry as er
from homeassistant.helpers import floor_registry as fr
from homeassistant.helpers.state import async_reproduce_state
from homeassistant.helpers.storage import Store

from .const import DOMAIN
from .engine import Engine, LightIO
from .model import Library, SequenceError, Topology, clean_layout, migrate_v1, service_call

_LOGGER = logging.getLogger(__name__)
STORAGE_KEY = f"{DOMAIN}.data"
STORAGE_VERSION = 2
LAYOUT_KEY = f"{DOMAIN}.layout"


class LibraryStore(Store):
    """Version 1 had five sequence levels and two kinds of group; version 2 has effects and
    sequences. The old data is kept next to it, untouched, before it is changed."""

    async def _async_migrate_func(self, old_major_version, old_minor_version, old_data):
        if old_major_version < 2:
            await Store(self.hass, 1, f"{STORAGE_KEY}.v1_backup").async_save(old_data)
            _LOGGER.info("Light Sequencer: converted sequences to effects and sequences; "
                         "the old data is kept in %s.v1_backup", STORAGE_KEY)
            return migrate_v1(old_data)
        return old_data


class HassLightIO(LightIO):
    """Lights through HA's own services, so permissions and other integrations' rules apply."""

    def __init__(self, hass):
        self.hass = hass

    def snapshot(self, entity_id):
        return self.hass.states.get(entity_id)  # State objects are immutable: a safe snapshot.

    async def apply(self, entity_id, step, context):
        service, data = service_call(step)
        await self.hass.services.async_call(
            "light", service, {"entity_id": entity_id, **data}, blocking=True, context=context)

    async def restore(self, snapshots, context):
        # The same restore scene.create + scene.turn_on uses.
        states = [s for s in snapshots.values() if s is not None and s.state not in (STATE_UNAVAILABLE, STATE_UNKNOWN)]
        if states:
            await async_reproduce_state(self.hass, states, context=context or Context())


def topology(hass):
    entities, devices = er.async_get(hass), dr.async_get(hass)
    light_areas, names = {}, {}
    for state in hass.states.async_all("light"):
        entry = entities.async_get(state.entity_id)
        area_id = None
        if entry is not None:
            if entry.disabled_by:
                continue
            area_id = entry.area_id
            if area_id is None and entry.device_id and (device := devices.async_get(entry.device_id)):
                area_id = device.area_id
        light_areas[state.entity_id] = area_id
        names[state.entity_id] = state.name
    areas = {a.id: {"name": a.name, "floor_id": a.floor_id, "icon": a.icon} for a in ar.async_get(hass).async_list_areas()}
    floors = {f.floor_id: {"name": f.name, "level": f.level} for f in fr.async_get(hass).async_list_floors()}
    return Topology(light_areas=light_areas, areas=areas, floors=floors, names=names)


class Manager:
    def __init__(self, hass):
        self.hass = hass
        self._store = LibraryStore(hass, STORAGE_VERSION, STORAGE_KEY)
        self.library = Library()
        self._layout_store = Store(hass, 1, LAYOUT_KEY)
        self.layout = {"plans": {}}
        self.engine = Engine(HassLightIO(hass), on_change=self.changed)
        self._listeners = set()

    async def load(self):
        self.library = Library(await self._store.async_load())
        try:
            self.layout = clean_layout(await self._layout_store.async_load() or {}, drop_bad_images=True)
        except SequenceError:
            _LOGGER.warning("Light Sequencer: the floor plan layout couldn't be read; starting with an empty one")

    def topology(self):
        return topology(self.hass)

    # ---- change notifications ------------------------------------------------------------
    @callback
    def listen(self, listener):
        self._listeners.add(listener)
        return lambda: self._listeners.discard(listener)

    @callback
    def changed(self):
        for listener in list(self._listeners):
            try:
                listener()
            except Exception:  # noqa: BLE001
                _LOGGER.exception("Light Sequencer listener failed")

    # ---- manual changes ------------------------------------------------------------------
    @callback
    def state_changed(self, event):
        """A light a sequence is playing on was changed by someone else: the sequence lets go of
        it and leaves it as they set it. Counts as someone else: a person (from a dashboard, the
        app or a voice assistant), an automation or script, or the light being switched off at
        the device. Plain state reports from the light itself don't count."""
        entity_id = event.data.get("entity_id")
        engine = self.engine
        run = engine.runs.get(engine.owner.get(entity_id))
        if run is None:
            return
        context, mine = event.context, run.context
        if context.id == mine.id or context.parent_id == mine.id:
            return
        old, new = event.data.get("old_state"), event.data.get("new_state")
        if new is None or new.state in (STATE_UNAVAILABLE, STATE_UNKNOWN):
            return
        by_someone = context.user_id is not None or context.parent_id is not None
        switched_off = old is not None and old.state == STATE_ON and new.state == STATE_OFF
        if by_someone or switched_off:
            _LOGGER.debug("Light Sequencer: %s changed by hand; %s lets go of it", entity_id, run.name)
            engine.release(entity_id)

    # ---- editing -------------------------------------------------------------------------
    async def save(self, collection, item):
        saved = self.library.save(collection, item, self.topology())
        await self._store.async_save(self.library.data)
        self.changed()
        return saved

    async def delete(self, collection, item_id):
        self.library.delete(collection, item_id)
        await self._store.async_save(self.library.data)
        self.changed()

    async def save_layout(self, layout):
        self.layout = clean_layout(layout)
        await self._layout_store.async_save(self.layout)
        self.changed()
        return self.layout

    # ---- permissions ---------------------------------------------------------------------
    async def user(self, user_id):
        return await self.hass.auth.async_get_user(user_id) if user_id else None

    def require(self, user, entity_ids, policy=POLICY_CONTROL):
        """Refuse when a signed-in user may not control (or read) every light.
        No user (an automation or script without one) passes, as with HA's own services."""
        if user is None:
            return
        denied = [e for e in entity_ids if not user.permissions.check_entity(e, policy)]
        if denied:
            raise Unauthorized(perm_category="entities", permission=policy, entity_id=denied[0])

    def can_read(self, user, entity_id):
        return user is None or user.permissions.check_entity(entity_id, POLICY_READ)

    def can_control(self, user, entity_id):
        return user is None or user.permissions.check_entity(entity_id, POLICY_CONTROL)

    def _yours(self, user, lights):
        """The lights in `lights` that `user` may control; refuses when that is none of them.
        Sequences that span lights a user can't control play (or stop) on the rest."""
        lights = list(lights)
        mine = [e for e in lights if self.can_control(user, e)]
        if lights and not mine:
            raise Unauthorized(perm_category="entities", permission=POLICY_CONTROL, entity_id=lights[0])
        return mine

    # ---- playing -------------------------------------------------------------------------
    async def start(self, sequence_id, context, entity_ids=None):
        """Start a sequence (by id or name) as the user in `context`; returns the run id."""
        sequence_id = self.library.lookup(sequence_id)
        resolved = self.library.resolve(sequence_id, self.topology(), entity_ids)
        user = await self.user(context.user_id)
        if user is not None and not user.is_admin and not entity_ids:
            # Lights the user can't control are left out; lights they chose by name are not.
            mine = self._yours(user, resolved["plan"])
            resolved["plan"] = {e: v for e, v in resolved["plan"].items()
                                if e in mine and self.hass.states.get(e) is not None}
            if not resolved["plan"]:
                raise SequenceError("None of its lights are available.")
        missing = [e for e in resolved["plan"] if self.hass.states.get(e) is None]
        if missing:
            raise SequenceError(f"Not found: {', '.join(missing)}.")
        self.require(user, resolved["plan"])
        # A child context: the logbook shows who started it; HA checks that user's permissions.
        run_context = Context(user_id=context.user_id, parent_id=context.id)
        return self.engine.start(resolved, run_context)

    async def stop(self, context, run_id=None, sequence_id=None, entity_ids=None):
        engine = self.engine
        if run_id is None and sequence_id is not None:
            sequence_id = self.library.lookup(sequence_id)
        if run_id is not None:
            lights = list(engine.runs[run_id].tasks) if run_id in engine.runs else []
        elif sequence_id is not None:
            lights = [e for r in engine.runs_of(sequence_id) for e in r.tasks]
        elif entity_ids is not None:
            lights = [e for e in entity_ids if e in engine.owner]
        else:
            lights = list(engine.owner)
        user = await self.user(context.user_id)
        if user is not None and not user.is_admin and entity_ids is None and (run_id or sequence_id):
            # A run or sequence that spans other people's lights stops only on this user's.
            run_id, sequence_id, entity_ids = None, None, self._yours(user, lights)
            if not entity_ids:
                return []
            lights = entity_ids
        self.require(user, lights)
        return await engine.stop(run_id=run_id, sequence_id=sequence_id, entity_ids=entity_ids,
                                 context=Context(user_id=context.user_id, parent_id=context.id))

    def for_light(self, entity_id):
        """The popup's levels for this light, with what is playing now."""
        engine = self.engine
        owner = engine.runs.get(engine.owner.get(entity_id))
        levels = self.library.for_light(entity_id, self.topology())
        for level in levels:
            for row in level["sequences"]:
                runs = engine.runs_of(row["id"])
                row["running"] = [r.run_id for r in runs]
                row["here"] = bool(owner and owner.sequence_id == row["id"])
        return {"entity_id": entity_id, "levels": levels, "active": owner.as_dict() if owner else None}
