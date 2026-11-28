# Changelog

## 0.2.0 (2026-11-28)

A new step editor built from Home Assistant's own components.

- **Colour:** the colour wheel from Home Assistant's light popup, plus quick colours. **White:** Home Assistant's colour temperature slider, with the kelvin value shown. **Brightness:** a slider. **Fade in** and **Hold:** number boxes in seconds.
- Each step is a card with *Color / White / Brightness / Off* buttons, plus move, duplicate and remove. A colour strip shows the whole sequence and its length.
- Every other editor uses Home Assistant's pickers: entity pickers for paired lights and group members, area pickers for rooms, and dropdowns for sequences.
- Fixed: the step buttons (move, remove) submitted the form.
- Steps saved in RGB open as the same colour on the wheel.
- New sidebar icon (string lights).

## 0.1.0 (2026-11-28)

First working version.

- Sequences at five levels: light, light group (in sync or staggered), room, room group (your own groups and Home Assistant floors) and house.
- **Sequences** sidebar panel for administrators: a tree of the house, create/edit/delete sequences and groups, a step editor, and play/stop.
- A **Sequences** section in Home Assistant's own light popup: pick a level and play or stop the sequences that cover that light.
- `light_sequencer.start` / `light_sequencer.stop` actions and a select entity per level and target.
- Plays inside Home Assistant; saves each light's state before taking it and restores it on stop; overlapping sequences hand lights over; light commands run as the user who started them.
