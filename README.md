# Light Sequencer

Light effects and sequences for Home Assistant at five nested levels: **light**, **light group**, **room**, **room group** and **house**. Home Assistant plays them itself. You build them in a **Sequences** sidebar panel and start them from each light's own popup.

- **Light sequence:** steps of colour (hue/saturation, RGB or colour temperature), brightness only, or off. Each step has a transition and a hold time. It plays once or loops.
- **Light group:** a set of lights. A group sequence plays one light sequence on every member, either in sync or staggered by an offset for chase effects.
- **Room** (a Home Assistant area): a room sequence picks a sequence for each light and light group in the room.
- **Room group:** groups of rooms you define, plus every Home Assistant floor as a ready-made group. A room group sequence picks a room sequence per room.
- **House:** picks room group sequences and room sequences across the house.

Where two parts of one sequence cover the same light, the more specific choice wins: a light's own choice beats its group's, and a room's beats its room group's.

> Status: early working core (0.1). The panel has a plain step editor. A timeline, drag-and-drop and animated previews are planned.

## Install

**HACS:** add this repository as a custom repository (category *Integration*), install **Light Sequencer** and restart Home Assistant. Then go to Settings → Devices & services → Add integration → **Light Sequencer**.

**Manual:** copy `custom_components/light_sequencer` into your `config/custom_components/`, restart, and add the integration.

Requires Home Assistant **2026.10** or newer.

## Use

### The Sequences panel (administrators)

The left side is a tree: **Light sequences** (all of them), then **House** → room groups and floors → rooms → light groups → lights. Pick a node to see its sequences, play or stop them, edit them, or create new ones.

A typical build, bottom-up:
1. **Light sequences:** create one, for example a looping colour pulse. Pair it with lights to offer it only there, or leave it unpaired to offer it on every light.
2. **A room → New light group:** tick the members. The order you tick them is the chase order.
3. **The group → New sequence:** pick the light sequence, then *in sync* or *staggered* with an offset.
4. **The room → New sequence:** choose a sequence for each group and light.
5. **A floor, or House → New room group → New sequence:** choose a room sequence per room.
6. **House → New sequence:** choose sequences for room groups and rooms.

An item that another sequence still uses can't be deleted. The panel names what uses it.

### The light popup (everyone)

Open any light, from a dashboard or anywhere else. Below the controls, a **Sequences** section lists the levels that have a sequence covering that light: *This light*, its *Group*s, its *Room*, its *Room group*s and *House*. Pick a level, then press ▶ or ■. *Playing here* marks what currently drives this light.

Users see the section only for lights they can read. Play and stop need control of **every** light the sequence would touch.

The section extends Home Assistant's own popup. It hooks the `more-info-light` element through Lit's public `updated` lifecycle and adds one element. If a future Home Assistant release changes that element, the section stops appearing and nothing else changes.

### Actions and entities

- `light_sequencer.start`: `sequence_id` (shown at the top of each sequence's editor in the panel), plus optional `entity_id` for a light sequence (defaults to its paired lights). Returns `run_id`.
- `light_sequencer.stop`: `run_id`, `sequence_id` or `entity_id` (stops only those lights). With nothing given, it stops everything.
- **Select entities** (`select.<target>_sequence`): one each for the house, every room group, room and light group that has sequences, and every light paired with a light sequence. The state is the sequence playing there, or *Off*. Choosing an option starts it, and *Off* stops it. Attributes: `level`, `target`, `run_id`, `lights`.

## How it plays

- Each light runs as its own asyncio task inside Home Assistant, so a closed browser doesn't matter.
- **Snapshots:** before a sequence first takes a light, its state is saved the way `scene.create` does it. **Stop** puts it back with Home Assistant's own scene restore (`async_reproduce_state`). A play-once sequence that ends keeps its last step, unless you set it to *restore the lights*.
- **Conflicts:** starting a sequence takes its lights over from anything already playing on them. The other sequence keeps its remaining lights and ends when it has none. For example, the house can keep playing while one lamp gets its own sequence. A takeover keeps the original snapshot, so stopping always returns a light to how it was before any sequence touched it.
- **Permissions:** every light command runs under the context of the user who started the sequence, and every restore under the user who stopped it. Home Assistant's entity permissions, the logbook, and other integrations that limit service calls all see that user.
- Running sequences aren't resumed after a restart. Reloading or removing the integration stops them and restores the lights.

## Development

```
docker run --rm -v "$PWD:/work" -w /work --entrypoint sh ghcr.io/home-assistant/home-assistant:2026.10.1 \
  -c "pip install pytest && python -m pytest tests"
```

- `tests/test_model.py` and `tests/test_engine.py` cover the levels, validation, resolution, conflicts, snapshots and restore. They need no Home Assistant.
- `tests/test_ha.py` boots a real Home Assistant with test lights (`tests/fake_light`). It sets the integration up through its config flow, builds every level through the websocket API, checks permissions, the select entities and the actions, then reloads and unloads. It is skipped when Home Assistant isn't installed.

## License

MIT
