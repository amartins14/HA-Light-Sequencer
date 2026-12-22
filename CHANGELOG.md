# Changelog

## 0.9.5 (2026-12-22)

- **Clearer documentation.** The README is reorganised, with separate install and update steps for the Marketplace, HACS and the release zip, and new sections on limits, restarting and removing, and the files that are kept. It now has screenshots, taken with made-up sample data. The security policy now describes what users who aren't administrators can play and see. Nothing in the integration itself changes.

## 0.9.4 (2026-12-22)

- **Floor plans only for what you can see.** Users who are not administrators now only get the floor plans that contain a light they can see; other plans are no longer sent to them.

## 0.9.3 (2026-12-22)

- **Releases carry their own download.** Each GitHub release now has a `light_sequencer.zip`, and HACS installs and updates from it. Nothing in the integration itself changes.
- **Releases can be checked.** `python scripts/verify_release.py` confirms that a release's zip matches the checked-out code.

## 0.9.2 (2026-12-12)

- **Safer floor plan picture paths.** A picture path with a backslash, or with a tab, line break or other control character anywhere in it, is now refused when saving. Browsers ignore tabs and line breaks in links, so such a path could have pointed at another website. A stored plan with such a path loses only its picture, with a warning in the log.

## 0.9.1 (2026-12-12)

Floor plan pictures must now be local.

- **Local pictures only.** A floor plan picture has to be a path on this Home Assistant, such as an upload or `/local/floorplan.png`. Links to other websites (`https://...`, `//...`) are refused when saving.
- **Older plans keep working.** If a saved plan already uses an outside link, Home Assistant logs a warning and shows that floor without the picture. Its lights and other floors are kept.

## 0.9.0 (2026-12-09)

A floor plan of your lights at the top of the Play tab.

- **Pick lights on a plan.** Each floor is drawn with its lights where they are, glowing in their current colour. Tap lights to pick them, or drag a box across several; Shift or Ctrl adds to what is picked. A long press opens a light's own popup.
- **One room at a time.** Chips above the plan switch floors or zoom into a single room.
- **Set the picked lights together:** on/off, brightness, white, a colour wheel (long-press for a bigger one) and quick colours.
- **Play an effect on just the picked lights**, and stop it again, from a row under the controls.
- **A row of scenes** for the floor or room shown.
- **Arrange (admins):** add a picture of the floor plan, by upload or link, and drag each light to its place. Without a picture, rooms are drawn as boxes from Home Assistant's areas.
- New websocket command `light_sequencer/save_layout` (admins); the plan is stored in `.storage/light_sequencer.layout`.

## 0.8.4 (2026-12-05)

Phone layout checked against Home Assistant 2026.12, at 360, 390 and 430 px wide, in light and dark themes.

- **Room cards fit the screen.** On a 360 px phone, a room whose name or sequence names were long pushed every card on that floor past the right edge. Long names now end in an ellipsis inside the card.
- **Switches line up with their labels.** Home Assistant 2026.12 changed its on/off field, so *Only for automations* sat above its label and *Whole house* and *Repeat until stopped* left a gap below. They are now on the same line as their label.
- **All three tabs fit in the header.** On a 360 px phone *Effects* was cut off behind a scroll arrow. The tabs are a little narrower on phones.
- **Light names in a room card are easier to tap.** They were about 20 px tall; on phones they are now 40 px.
- **Editor titles end in an ellipsis** instead of being cut off mid-word by the header buttons.
- **A colour's arrows, copy and delete stay on one line** with *Colour 1 of 3* on narrow phones.

## 0.8.3 (2026-11-30)

- **Header as tall as Home Assistant's own on phones.** In the Home Assistant iPhone app, the Sequences header had a band of empty space above it. It now starts right under the status bar, like the Overview.
- **Tabs in the header, as on Home Assistant's dashboards.** *Play*, *Sequences* and *Effects* sit in the header row on phones and wide screens. The 0.8.2 bottom bar is gone.
- Uses ha-panel-kit 0.5.6.

## 0.8.2 (2026-11-30)

- **One top bar on phones.** On a phone, the *Play*, *Sequences* and *Effects* tabs now sit in a bar at the bottom of the screen, each with its icon, as on Home Assistant's own tabbed pages. Before, they sat in a second bar under the header. On wider screens they stay under the header.
- Uses ha-panel-kit 0.5.5.

## 0.8.1 (2026-11-29)

Better on phones, and colours are picked the way Home Assistant does it for a light.

- **Colours open Home Assistant's own colour popup**, the one a colour light shows: the colour wheel or the white-temperature slider, with *Cancel* and *Done*. On a phone it opens as a bottom sheet. A colour shows as a swatch with its name, with quick picks of colours and whites below it.
- **Flow steps** choose *Colour* (colour or white, in the popup), *Brightness* or *Off*.
- **Phone layout:**
  - Settings and the colour panel no longer sit in boxes inside boxes, so they use the full width.
  - The effect types are a compact grid, four across.
  - The preview and the first card are smaller.
  - The effect editor is about a third shorter.
- Uses ha-panel-kit 0.5.4.

## 0.8.0 (2026-11-29)

The panel and the light popup now use Home Assistant's own elements, through the shared ha-panel-kit 0.5.3 (included in the integration). Your theme applies to them exactly as it does to the rest of Home Assistant.

- **Home Assistant's own pieces:** the header (with its sidebar button, and a back arrow in the editors), the tabs under it, the *Add* button at the bottom right, cards, buttons, icon buttons, the search field and every form field. The page keeps its scroll position when it updates. Confirmations (leaving unsaved changes, deleting) use Home Assistant's own dialog.
- **Adding:** the *Add sequence* button on the Play tab opens a new sequence straight away (or, with no effects yet, a new effect first), instead of asking which to add.
- **Colours** use Home Assistant's own colour wheel, the one in a light's controls, with the quick picks of colours and whites beside it (or below it in a narrow column).
- **No browser tooltips:** labels on buttons are for screen readers only.
- Tests use placeholder entity IDs, such as `light.my_sofa`.

## 0.7.2 (2026-11-29)

- **No more black page after an update.** A browser page left open across an update kept running the old panel against the new server. In 0.6 → 0.7 that left the panel blank (black) on the old Groups tab. Now:
  - The panel reloads its data when Home Assistant reconnects after a restart.
  - If the server runs a different version, the panel asks you to *Reload* instead of drawing data it doesn't understand.
  - If drawing a page fails for any other reason, it shows a message with *Reload* instead of a blank page.
  - A tab this version doesn't have opens *Play*.

## 0.7.1 (2026-11-29)

- **Help icons:** every **?** now sits right after its label and is centred on it. It uses Home Assistant's help icon, and its explanation shows in a tooltip that no card cuts off: on hover or keyboard focus, or after a tap until the next tap elsewhere or a scroll.

## 0.7.0 (2026-11-29)

Fewer ideas to learn: **effects** and **sequences** replace the five sequence levels and the two kinds of group.

- **Effect:** what a light does (Flow, Colour loop, Breathe, Candle, Twinkle, Sunrise, Strobe, Built-in). It isn't tied to any lights. Every light's popup offers every effect.
- **Sequence:** a list of parts. Each part plays one effect on some lights, rooms, floors or the whole house, *together* or *one after another*. A part can instead play another sequence. Where parts cover the same light, the more specific one wins (light, then room, then floor, then house); on a tie, the later part wins.
- **No more light groups or room groups.** A part lists its lights in chase order, and floors are picked directly.
- **Automatic upgrade:** existing sequences are converted on first start and keep their IDs, so automations keep working. The old data is kept in `.storage/light_sequencer.data.v1_backup`. Select entities follow where a sequence belongs: the ones for light groups and custom room groups go away.
- **Panel:** *Play*, *Sequences* and *Effects* tabs, with the Groups tab gone. The sequence editor shows **What plays where**: every light, its effect and which part won it.
- **Space and text:**
  - On wide screens, the editors use two columns: the effect preview and *What plays where* sit beside the settings. Room cards fill a wider grid.
  - Explanations moved behind a small **?** next to the setting. It shows on hover; on touch screens a tap shows it until the next tap or a scroll.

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
