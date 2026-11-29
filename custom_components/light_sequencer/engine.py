"""Plays sequences as asyncio tasks, one per light; no Home Assistant imports.

The integration passes a `LightIO` that reads and sets lights through HA. Rules:
- Each light is played by at most one run. Starting a sequence takes its lights over from
  whatever runs had them; those runs carry on with their other lights, and end when they have
  none left. So a house sequence keeps going elsewhere when one light gets its own sequence.
- Before a light is first taken, its state is saved. Takeovers keep that first snapshot, so
  stopping always returns the light to how it was before any sequence touched it.
- Stopping restores the snapshot. A play-once sequence that ends keeps its last step, or
  restores if its `on_finish` is "restore".
- Every light command and restore carries the context of the user who started or stopped it.
"""
import asyncio
from dataclasses import dataclass, field
import itertools
import logging
import random
import time

from .model import finishes_with_restore, is_continuous, period, step_seconds, stream

_LOGGER = logging.getLogger(__name__)


class LightIO:
    """How the engine reaches lights. Replaced by a fake in tests."""

    def snapshot(self, entity_id):
        raise NotImplementedError

    async def apply(self, entity_id, step, context):
        raise NotImplementedError

    async def restore(self, snapshots, context):
        """Return lights to `snapshots` ({entity_id: snapshot}); skip missing ones."""
        raise NotImplementedError


@dataclass
class Run:
    run_id: str
    level: str
    target: str
    sequence_id: str
    name: str
    context: object
    started: float = field(default_factory=time.time)
    tasks: dict = field(default_factory=dict)  # entity_id → asyncio.Task

    def as_dict(self):
        return {"run_id": self.run_id, "level": self.level, "target": self.target,
                "sequence_id": self.sequence_id, "name": self.name, "started": self.started,
                "lights": sorted(self.tasks)}


class Engine:
    def __init__(self, io, on_change=None, rng=None):
        self._io = io
        self._rng = rng or random.Random()  # For the random effects (candle, twinkle).
        self._on_change = on_change or (lambda: None)
        self._ids = itertools.count(1)
        self.runs = {}  # run_id → Run
        self.owner = {}  # entity_id → run_id
        self.snapshots = {}  # entity_id → state before the first sequence took it

    # ---- queries -------------------------------------------------------------------------
    def active(self, level, target):
        """The newest run started at this level and target that still plays a light."""
        matches = [r for r in self.runs.values() if r.level == level and r.target == target and r.tasks]
        if level == "light" and not matches:  # A light sequence started on several lights.
            run = self.runs.get(self.owner.get(target))
            matches = [run] if run and run.level == "light" else []
        return max(matches, key=lambda r: r.started, default=None)

    def runs_of(self, sequence_id):
        return [r for r in self.runs.values() if r.sequence_id == sequence_id]

    def state(self):
        return [run.as_dict() for run in self.runs.values()]

    # ---- start ---------------------------------------------------------------------------
    def start(self, resolved, context):
        """Start `resolved` (from Library.resolve). Returns the new run's id."""
        plan = resolved["plan"]
        for entity_id in plan:
            self._detach(entity_id)  # Overlapping runs give these lights up; snapshot stays.
        for entity_id in plan:
            if entity_id not in self.snapshots:
                self.snapshots[entity_id] = self._io.snapshot(entity_id)
        run = Run(f"run_{next(self._ids)}", resolved["level"], resolved["target"],
                  resolved["sequence_id"], resolved["name"], context)
        self.runs[run.run_id] = run
        for entity_id, (sequence, offset) in plan.items():
            self.owner[entity_id] = run.run_id
            run.tasks[entity_id] = asyncio.get_running_loop().create_task(
                self._play(run, entity_id, sequence, offset), name=f"light_sequencer {run.name} {entity_id}")
        self._prune()
        self._on_change()
        return run.run_id

    def _detach(self, entity_id):
        """Take a light away from its run without restoring it."""
        run = self.runs.get(self.owner.pop(entity_id, None))
        if run is None:
            return None
        task = run.tasks.pop(entity_id, None)
        if task is not None:
            task.cancel()
        return task

    def release(self, entity_id):
        """Someone else changed this light: let it go and keep what they set (no restore)."""
        if self._detach(entity_id) is None:
            return False
        self.snapshots.pop(entity_id, None)
        self._prune()
        self._on_change()
        return True

    def _prune(self):
        for run_id in [r.run_id for r in self.runs.values() if not r.tasks]:
            del self.runs[run_id]

    # ---- stop ----------------------------------------------------------------------------
    async def stop(self, run_id=None, sequence_id=None, entity_ids=None, context=None):
        """Stop and restore: one run, every run of a sequence, the runs on some lights
        (only those lights), or everything when nothing is given. Returns the lights restored."""
        if run_id is not None:
            lights = sorted(self.runs[run_id].tasks) if run_id in self.runs else []
        elif sequence_id is not None:
            lights = sorted(e for r in self.runs_of(sequence_id) for e in r.tasks)
        elif entity_ids is not None:
            lights = [e for e in entity_ids if e in self.owner]
        else:
            lights = sorted(self.owner)
        tasks = [t for t in (self._detach(e) for e in lights) if t is not None]
        if tasks:
            await asyncio.gather(*tasks, return_exceptions=True)
        snapshots = {e: self.snapshots.pop(e) for e in lights if e in self.snapshots}
        self._prune()
        self._on_change()
        if snapshots:
            await self._restore(snapshots, context)
        return sorted(snapshots)

    async def _restore(self, snapshots, context):
        try:
            await self._io.restore(snapshots, context)
        except Exception:  # noqa: BLE001 - a light that can't be restored mustn't block the rest.
            _LOGGER.exception("Light Sequencer: couldn't restore %s", ", ".join(sorted(snapshots)))

    # ---- playing -------------------------------------------------------------------------
    async def _play(self, run, entity_id, sequence, offset):
        loop = asyncio.get_running_loop()
        try:
            phase = 0.0
            if offset and is_continuous(sequence):
                # A chase on a looping effect: every light starts now, `offset` seconds behind the
                # previous one. Random effects (candle, twinkle) are out of step anyway.
                rounds = period(sequence)
                phase = -offset % rounds if rounds else 0.0
            elif offset:
                await asyncio.sleep(offset)
            for step in stream(sequence, self._rng, phase):
                began = loop.time()
                await self._io.apply(entity_id, step, run.context)
                # Time each step from when it was sent, so slow lights don't stretch the sequence.
                await asyncio.sleep(max(0.0, step_seconds(step) - (loop.time() - began)))
        except asyncio.CancelledError:
            raise  # Stopped or taken over: whoever did that handles the light.
        except Exception as err:  # noqa: BLE001
            _LOGGER.warning("Light Sequencer: %s stopped on %s: %s", run.name, entity_id, err)
            await self._finished(run, entity_id, restore=False)
            return
        await self._finished(run, entity_id, restore=finishes_with_restore(sequence))

    async def _finished(self, run, entity_id, restore):
        """A light reached the end of its sequence (or failed)."""
        if run.tasks.get(entity_id) is not asyncio.current_task():
            return  # Already taken over.
        del run.tasks[entity_id]
        self.owner.pop(entity_id, None)
        snapshot = self.snapshots.pop(entity_id, None)
        self._prune()
        self._on_change()
        if restore and snapshot is not None:
            await self._restore({entity_id: snapshot}, run.context)
