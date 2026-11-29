<h1 align="center">Light Sequencer</h1>

<p align="center">
  <b>Light effects and sequences for Home Assistant, from one lamp to the whole house.</b><br>
  Build them in a <b>Sequences</b> panel; start them from any light&#39;s own popup.
</p>

<p align="center">
  <a href="#install"><img src="https://img.shields.io/badge/Marketplace-Custom%20repository-41BDF5?style=for-the-badge&logo=homeassistant&logoColor=white" alt="Install from the Home Assistant Marketplace as a custom repository"></a>
  <img src="https://img.shields.io/badge/Home%20Assistant-2026.10%2B-41BDF5?style=for-the-badge&logo=homeassistant&logoColor=white" alt="Home Assistant 2026.10 or newer">
  <img src="https://img.shields.io/badge/version-0.6.0-18BCF2?style=for-the-badge" alt="Version 0.6.0">
  <a href="https://github.com/amartins14/HA-Light-Sequencer/actions/workflows/ci.yml"><img src="https://img.shields.io/badge/CI-GitHub%20Actions-2088FF?style=for-the-badge&logo=githubactions&logoColor=white" alt="CI"></a>
  <a href="https://ko-fi.com/amdeploy"><img src="https://img.shields.io/badge/Ko--fi-Support-FF5E5B?style=for-the-badge&logo=kofi&logoColor=white" alt="Support on Ko-fi"></a>
</p>

<p align="center">
  <a href="https://my.home-assistant.io/redirect/hacs_repository/?owner=amartins14&repository=HA-Light-Sequencer&category=integration"><img src="https://my.home-assistant.io/badges/hacs_repository.svg" alt="Open this repository in the Home Assistant Marketplace"></a>
  <a href="https://my.home-assistant.io/redirect/config_flow_start/?domain=light_sequencer"><img src="https://my.home-assistant.io/badges/config_flow_start.svg" alt="Add the Light Sequencer integration"></a>
</p>

Light effects and sequences for Home Assistant at five nested levels: **light**, **light group**, **room**, **room group** and **house**. Home Assistant plays them itself. You build them in a **Sequences** sidebar panel and start them from each light's own popup.

- **Light sequence:** one of eight [effects](#effects): your own colours one after another (*Flow*), or a colour loop, breathe, candle, twinkle, sunrise, strobe or one of the light's built-in effects.
- **Light group:** a set of lights. A group sequence plays one light sequence on every member, either in sync or staggered by an offset for chase effects.
- **Room** (a Home Assistant area): a room sequence picks a sequence for each light and light group in the room.
- **Room group:** groups of rooms you define, plus every Home Assistant floor as a ready-made group. A room group sequence picks a room sequence per room.
- **House:** picks room group sequences and room sequences across the house.

Where two parts of one sequence cover the same light, the more specific choice wins: a light's own choice beats its group's, and a room's beats its room group's.

> Status: early (0.6). Every colour setting takes a colour (Home Assistant's colour wheel) or a white (its colour temperature slider), with quick picks of both. Each light sequence shows a live preview while you edit it.

## Install

**HACS:** use the button above, or in HACS open ⋮ → *Custom repositories*, add `https://github.com/amartins14/HA-Light-Sequencer` as an *Integration*, install **Light Sequencer** and restart Home Assistant. Then go to Settings → Devices & services → Add integration → **Light Sequencer**.

**Manual:** copy `custom_components/light_sequencer` into your `config/custom_components/`, restart, and add the integration.

Requires Home Assistant **2026.10** or newer.

## Use

### The Sequences panel

It is laid out like Home Assistant's own settings pages, in three tabs:

- **Play:** a card for each room, grouped by floor, with its sequences as buttons. Press one to play it and again to stop it. The room's lights are listed with their current colour; pick one to open its controls. Whole-house and room-group sequences sit at the top, floor sequences next to each floor. *Stop all* stops everything.
- **Sequences:** every sequence in one searchable list, with filters by what it plays on. Pick a row to edit it; ▶ plays it.
- **Groups:** light groups and room groups. Home Assistant floors work as room groups without setting anything up.

*Add sequence* asks what it should light: *Lights*, *A light group*, *A room*, *Several rooms or a floor* or *The whole house*. Each opens a full-page editor with *Save*, and *Play*, *Duplicate* and *Delete* at the top.

Every user has the panel in the sidebar; an admin can hide it per user (*Settings → People*, or a page-access tool such as Access Manager). Only admins create, edit and delete. Other users see only the rooms, groups, lights and sequences that cover lights they can read, without system sequences, and can play and stop them.

Bigger sequences are built from smaller ones:
1. **Lights:** pick an [effect](#effects), for example a colour loop or your own colours one after another. *Plays on* sets its lights; leave it empty to offer it on every light, from the light's popup.
2. **Groups tab → Add group → Light group:** add the members. Their order is the chase order.
3. **A light group:** pick the group and a *Lights* sequence, then *in sync* or *one after another*.
4. **A room:** choose a sequence for each light and group in it.
5. **Several rooms or a floor:** choose a room sequence per room.
6. **The whole house:** choose sequences for floors, room groups and rooms.

An item that another sequence still uses can't be deleted. The panel names what uses it.

### Effects

| Effect | What it does | Settings |
| --- | --- | --- |
| **Flow** | Your own colours, one after another. Each one is a card: pick a card to change it, and *Add colour* adds one. A bar above shows the whole sequence over time. The light fades into each colour, stays, then fades into the next. | Each colour: a colour, a white, brightness only or off; brightness, fade and stay. The same fade and stay for all at once. Repeat, and what happens at the end. |
| **Colour loop** | Goes round the colour wheel, or through your own colours and whites in order. | Which colours, time per round, direction, saturation, brightness. |
| **Breathe** | Brightness rises and falls on one colour. | Colour, lowest and highest brightness, time per breath. |
| **Candle** | Random flicker around a colour or a white. Each light flickers on its own. | Candle (gentle) or fire (lively), the colour or white, brightness, flicker strength, time per flicker. |
| **Twinkle** | Each light changes to another colour from a palette at random moments. | Palette (up to 12 colours), time between changes, fade, brightness range. |
| **Sunrise** | One long change from dim to bright (sunrise), or bright to dim and then off (sunset). Plays once. By default red to white, passing through orange and amber. | Sunrise or sunset, duration, brightness, the start and end colour or white (two whites make a plain white wake-up light). |
| **Strobe** | Flashes a colour a few times, then puts the lights back. Made for doorbells and alerts. | Colour, brightness, flashes, on and off time (0.3 s at least). |
| **Built-in effect** | Starts an effect the light has itself (Hue, WLED, LIFX, Govee and others), from its effect list. | Effect, brightness, duration (or until stopped). |

**In a group:** with *one after another*, looping effects (Flow with loop, Colour loop, Breathe) start on every light at once, each light that many seconds behind the previous one. Colours then travel along the group. Effects that play once start one light after another instead. Candle and Twinkle are random per light anyway.

**Speed:** smart bulbs take only a few commands a second, and Zigbee networks slow down when many lights get commands at once. The generated effects lean on each bulb's own fades and send at most about one command a second per light (Candle and Strobe up to about three).

### System sequences

Turn on **System sequence** in any sequence's editor for sequences that only automations should start, such as a doorbell strobe. A system sequence isn't offered in light popups and gets no select entity, but `light_sequencer.start` plays it like any other. The panel marks it *System*.

### The light popup (everyone)

Open any light, from a dashboard or anywhere else. Below the controls, a **Sequences** section lists the levels that have a sequence covering that light: *This light*, its *Group*s, its *Room*, its *Room group*s and *House*. Pick a level, then press ▶ or ■. *Playing here* marks what currently drives this light.

Users see the section only for lights they can read. An admin plays a sequence on all its lights. Other users play it only on the lights they can control and the rest are left alone; a sequence with none of their lights is refused. Stopping works the same way: a non-admin stops a sequence only on their own lights.

The section extends Home Assistant's own popup. It hooks the `more-info-light` element through Lit's public `updated` lifecycle and adds one element. If a future Home Assistant release changes that element, the section stops appearing and nothing else changes.

### Actions and entities

- `light_sequencer.start`: `sequence_id`, either the ID shown at the top of each sequence's editor or the sequence's exact name (any case), plus optional `entity_id` for a light sequence (defaults to its paired lights). Returns `run_id`.

  ```yaml
  action: light_sequencer.start
  data:
    sequence_id: Doorbell flash
    entity_id: light.hallway
  ```
- `light_sequencer.stop`: `run_id`, `sequence_id` (ID or name) or `entity_id` (stops only those lights). With nothing given, it stops everything.
- **Select entities** (`select.<target>_sequence`): one each for the house, every room group, room and light group that has sequences, and every light paired with a light sequence. System sequences are left out. The state is the sequence playing there, or *Off*. Choosing an option starts it, and *Off* stops it. Attributes: `level`, `target`, `run_id`, `lights`.

## How it plays

- Each light runs as its own asyncio task inside Home Assistant, so a closed browser doesn't matter.
- **Snapshots:** before a sequence first takes a light, its state is saved the way `scene.create` does it. **Stop** puts it back with Home Assistant's own scene restore (`async_reproduce_state`). A play-once sequence that ends keeps its last step, unless you set it to *restore the lights*.
- **Conflicts:** starting a sequence takes its lights over from anything already playing on them. The other sequence keeps its remaining lights and ends when it has none. For example, the house can keep playing while one lamp gets its own sequence. A takeover keeps the original snapshot, so stopping always returns a light to how it was before any sequence touched it.
- **Changing a light by hand:** when a person (from a dashboard, the app or a voice assistant), an automation or a script changes a light a sequence is playing on, or the light is switched off at the device, the sequence lets go of that light and leaves it as it was set. The rest of the sequence keeps playing. Plain state reports from the light don't count.
- **Permissions:** every light command runs under the context of the user who started the sequence, and every restore under the user who stopped it. Home Assistant's entity permissions, the logbook, and other integrations that limit service calls all see that user.
- Running sequences aren't resumed after a restart. Reloading or removing the integration stops them and restores the lights.

## Development

```
docker run --rm -v "$PWD:/work" -w /work --entrypoint sh ghcr.io/home-assistant/home-assistant:2026.10.1 \
  -c "pip install pytest && python -m pytest tests"
```

- `tests/test_model.py` and `tests/test_engine.py` cover the levels, validation, resolution, conflicts, snapshots and restore. They need no Home Assistant.
- `tests/test_ha.py` boots a real Home Assistant with test lights (`tests/fake_light`). It sets the integration up through its config flow, builds every level through the websocket API, checks permissions, the select entities and the actions, then reloads and unloads. It is skipped when Home Assistant isn't installed.

CI runs these on Home Assistant 2026.10.1 and 2026.11.3, plus hassfest and the HACS check. Changes in each release are listed in [CHANGELOG.md](CHANGELOG.md).

## Support

Light Sequencer is free and open source. If it is useful to you, you can buy me a coffee on
[Ko-fi](https://ko-fi.com/amdeploy). Bugs and ideas go in
[issues](https://github.com/amartins14/HA-Light-Sequencer/issues); security problems through
[SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE).
