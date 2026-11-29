# Changelog

## 0.6.0 (2026-11-29)

A new Sequences panel, laid out like Home Assistant's own settings pages.

- **Play tab:** a card per room, grouped by floor, with its sequences as play/stop buttons and its lights with their current colour (pick one for its controls). Whole-house, room-group and floor sequences sit alongside. *Stop all* in the toolbar.
- **Sequences tab:** every sequence in one searchable, filterable list instead of a tree.
- **Groups tab:** light groups and room groups.
- **Add sequence** asks what it should light, then opens a full-page editor with *Save* and *Play*, *Duplicate* and *Delete*. The editor asks before leaving with unsaved changes.
- **Changing a light by hand stops its sequence on that light:** a person, an automation or a script changing it, or switching it off at the device, takes it back. The light stays as set; the sequence carries on elsewhere.

## 0.5.0 (2026-11-28)

The Sequences panel for everyone.

- **Every user** can open *Sequences* from the sidebar. Admins still create, edit and delete; other users see and play.
- **Non-admins see only what's theirs:** rooms, light groups, lights and sequences that cover lights they can read, trimmed to those lights. System sequences are hidden from them.
- **Playing on part of a sequence:** when a non-admin plays a group, room, room group or house sequence, it plays on the lights they can control and leaves the others alone. Only a sequence with none of their lights is refused. Stopping works the same way, on their lights only.

## 0.4.0 (2026-11-28)

An easier light sequence editor, and whites everywhere.

- **Flow** is now a row of colour cards in order instead of a timeline you drag on. Pick a card to change it, move it earlier or later, duplicate or remove it, and *Add colour* adds one. A bar above shows the whole sequence over time, and *Timing* sets the same fade and stay for every colour at once.
- **One colour picker everywhere,** with *Colour* and *White* tabs and quick picks of both colours and named whites (candle, warm, soft, neutral, daylight, cool). It names the colour you picked.
- **Colour loop** can go through your own colours and whites, in order, instead of round the whole wheel.
- **Candle** flickers around any colour or white you pick; *Candle* and *Fire* set how lively it is.
- **Sunrise** goes between a start and an end colour or white. Two whites give a plain white wake-up light. A colour and a white pass through amber on the way.
- Settings are grouped into boxes (*Colours*, *Speed and brightness*, and so on).

## 0.3.0 (2026-11-28)

Effects, a timeline editor and system sequences.

- **Eight effects** for light sequences: Flow (your own colours), Colour loop, Breathe, Candle (or fire), Twinkle (a palette), Sunrise (or sunset), Strobe and the light's own built-in effects. Each one works in groups, rooms, room groups and the house like any light sequence.
- **Timeline editor** for Flow: click the bar to add a point, drag points to move them and their hold handles to hold a colour, and drag brightness dots up or down. Edit the selected point's colour, white, brightness, fade-in and hold below the timeline.
- **Live preview** of every effect while you edit it.
- **System sequences:** a switch on every sequence. A system sequence is only for actions and automations: it isn't offered in light popups and gets no select entity.
- `light_sequencer.start` and `stop` accept a sequence's name as well as its ID.
- Chases on looping effects start every light at once, each one a step behind the previous one, instead of waiting.
- Generated effects never send a light more than about three commands a second.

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
