# Changelog

## 0.1.0 (2026-11-28)

First working version.

- Sequences at five levels: light, light group (in sync or staggered), room, room group (your own groups and Home Assistant floors) and house.
- **Sequences** sidebar panel for administrators: a tree of the house, create/edit/delete sequences and groups, a step editor, and play/stop.
- A **Sequences** section in Home Assistant's own light popup: pick a level and play or stop the sequences that cover that light.
- `light_sequencer.start` / `light_sequencer.stop` actions and a select entity per level and target.
- Plays inside Home Assistant; saves each light's state before taking it and restores it on stop; overlapping sequences hand lights over; light commands run as the user who started them.
