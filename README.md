<h1 align="center">Light Sequencer</h1>

<p align="center">
  <b>Light effects and sequences for Home Assistant, from one lamp to the whole house.</b><br>
  Build them in a <b>Sequences</b> panel; start them from any light&#39;s own popup.
</p>

<p align="center">
  <a href="#install"><img src="https://img.shields.io/badge/Marketplace-Custom%20repository-41BDF5?style=for-the-badge&logo=homeassistant&logoColor=white" alt="Install from the Home Assistant Marketplace as a custom repository"></a>
  <img src="https://img.shields.io/badge/Home%20Assistant-2026.10%2B-41BDF5?style=for-the-badge&logo=homeassistant&logoColor=white" alt="Home Assistant 2026.10 or newer">
  <img src="https://img.shields.io/badge/version-0.9.3-18BCF2?style=for-the-badge" alt="Version 0.9.3">
  <a href="https://github.com/amartins14/HA-Light-Sequencer/actions/workflows/ci.yml"><img src="https://img.shields.io/badge/CI-GitHub%20Actions-2088FF?style=for-the-badge&logo=githubactions&logoColor=white" alt="CI"></a>
  <a href="https://ko-fi.com/amdeploy"><img src="https://img.shields.io/badge/Ko--fi-Support-FF5E5B?style=for-the-badge&logo=kofi&logoColor=white" alt="Support on Ko-fi"></a>
</p>

<p align="center">
  <a href="https://my.home-assistant.io/redirect/hacs_repository/?owner=amartins14&repository=HA-Light-Sequencer&category=integration"><img src="https://my.home-assistant.io/badges/hacs_repository.svg" alt="Open this repository in the Home Assistant Marketplace"></a>
  <a href="https://my.home-assistant.io/redirect/config_flow_start/?domain=light_sequencer"><img src="https://my.home-assistant.io/badges/config_flow_start.svg" alt="Add the Light Sequencer integration"></a>
</p>

Light effects and sequences for Home Assistant, from one lamp to the whole house. Home Assistant plays them itself. You build them in a **Sequences** sidebar panel and start them from it or from each light's own popup.

There are two things to build:

- **Effect:** what a light does. It is one of eight [effects](#effects): your own colours one after another (*Flow*), or a colour loop, breathe, candle, twinkle, sunrise, strobe or one of the light's built-in effects. An effect isn't tied to any lights. Any light can play it from its popup.
- **Sequence:** where effects play. A sequence is a short list of **parts**, and each part reads as one sentence:
  > *These lights, rooms, floors or the whole house* play *this effect*, *together* or *one after another*.

  A part can also play **another sequence**, so a house sequence can be built from room sequences.

Where two parts cover the same light, the more specific choice wins: a light beats its room, a room beats its floor, and a floor beats the whole house. On a tie, the later part wins.

> Status: early (0.8). The panel and the light popup are built from Home Assistant's own elements through the shared ha-panel-kit, so your theme applies to them. Every colour setting takes a colour or a white, with quick picks of both. Each effect shows a live preview while you edit it.

## Install

**HACS:** use the button above, or in HACS open ⋮ → *Custom repositories*, add `https://github.com/amartins14/HA-Light-Sequencer` as an *Integration*, install **Light Sequencer** and restart Home Assistant. Then go to Settings → Devices & services → Add integration → **Light Sequencer**.

**Updates:** new versions reach Home Assistant as [GitHub releases](https://github.com/amartins14/HA-Light-Sequencer/releases). HACS offers each one as an update; install it there and restart Home Assistant.

**Manual:** copy `custom_components/light_sequencer` into your `config/custom_components/`, restart, and add the integration.

Requires Home Assistant **2026.10** or newer.

## Use

### The Sequences panel

It is laid out like Home Assistant's own settings pages, in three tabs:

- **Play:** a **floor plan** of your lights at the top (see below), then room cards in a grid, grouped by floor. Each card shows the sequences that belong to that room as buttons: press one to play it, and press it again to stop it. The room's lights are listed with their current colour; pick one to open its controls. Floor sequences sit next to each floor, and whole-house sequences at the top. A room card's **+** starts a new sequence for that room. *Stop all* stops everything.
- **Sequences:** every sequence in one searchable list, showing where it belongs. Pick a row to edit it; ▶ plays it.
- **Effects:** every effect in one searchable list.

A sequence belongs where its lights are: on one light, in one room, on one floor, or else the whole house. That decides its place on the Play tab, in light popups, and which select entity it is on.

The editors take the full page, with *Save*, and *Play*, *Duplicate* and *Delete* at the top:

- **Effect:** the effect and its settings, with a live preview next to them.
- **Sequence:** its parts, with a **What plays where** list next to them. That list shows every light the sequence reaches, its effect and which part won it.

On wide screens the preview and the *What plays where* list sit in a second column. On phones everything is one column. Explanations sit behind the small **?** next to a setting: hover over it, or tap it on a touch screen.

Every user has the panel in the sidebar; an admin can hide it per user (*Settings → People*, or a page-access tool such as Access Manager). Only admins create, edit and delete. Other users see the effects, plus the sequences that cover lights they can read, trimmed to those lights and without system ones. They can play and stop them.

To build one:
1. **Effects tab → Add effect:** pick an [effect](#effects), for example a colour loop or your own colours one after another.
2. **Sequences tab → Add sequence:** for each part, pick the effect and where it plays, *together* or *one after another*. With *one after another*, the lights start in the order they are listed, then each room's lights, each floor's, and the rest of the house.
3. Add more parts for other places or other effects, or a part that plays another sequence.

An effect or sequence that another sequence still uses can't be deleted. The panel names what uses it.

### The floor plan

The top of the Play tab shows each floor as a plan with its lights where they are, lit in their current colour. Pick lights on it, then set them all at once:

- **Pick:** tap a light to add or remove it, or drag a box across several. Shift (or Ctrl) and drag adds to what is picked. Tapping empty space lets go of them all. A long press (or double click) on a light opens its own popup.
- **Floors and rooms:** the chips above the plan switch floors, or zoom into **one room** at a time. Lights picked outside the room you open are let go, so the controls only act on lights you can see.
- **Set them:** on/off, brightness, white (for lights that have it), the colour wheel (long-press it for a bigger one) and quick colours. Each setting goes only to the picked lights that support it.
- **Play an effect on them:** any of your effects, on just the picked lights. Press it again to stop it.
- **Scenes:** Home Assistant's scenes in the rooms shown (or the floor, with scenes in no room), one tap to start.

With no picture, each floor's rooms (Home Assistant's areas) are drawn as boxes with their lights inside. An admin can press **Arrange** (the four arrows): upload a picture of the floor plan or give a local link (for example `/local/floorplan.png`), drag each light to its place, and **Save**. Places are kept per floor, on the server, so every device shows the same plan.

### Upgrading from 0.6 or earlier

The five sequence levels, light groups and room groups are converted once, automatically, the first time 0.7 starts. The old data is kept untouched in `.storage/light_sequencer.data.v1_backup`. Every ID keeps working, so automations don't need changing:

- A light sequence becomes an effect with the same ID. If it was paired with lights, its ID goes to a new sequence that plays the effect on those lights.
- A light group sequence becomes a sequence with one part: the group's lights, in the same order and timing.
- A room, room group (or floor) and house sequence becomes a sequence with the same choices. A light's own choice still beats its group's, and a room's still beats its room group's.
- Light groups and room groups are copied into the parts that used them, and don't exist on their own any more. Floors are picked directly.

Select entities now follow where a sequence belongs. The ones for the house, rooms, floors and lights keep their entity IDs. Those for light groups and custom room groups are removed. A sequence that only covers one room or one light moves to that room's or light's entity.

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

**One after another:** in a sequence part set to *one after another*, looping effects (Flow with loop, Colour loop, Breathe) start on every light at once, each light that many seconds behind the previous one. Colours then travel along the lights. Effects that play once start one light after another instead. Candle and Twinkle are random per light anyway.

**Speed:** smart bulbs take only a few commands a second, and Zigbee networks slow down when many lights get commands at once. The generated effects lean on each bulb's own fades and send at most about one command a second per light (Candle and Strobe up to about three).

### System effects and sequences

Turn on **Only for automations** in an editor for effects and sequences that only automations should start, such as a doorbell strobe. They aren't offered in light popups or on the Play tab, and get no select entity, but `light_sequencer.start` plays them like any other. The panel marks them *System*.

### The light popup (everyone)

Open any light, from a dashboard or anywhere else. Below the controls, a **Sequences** section lists the sequences that cover that light, by where they belong: *This light*, its *Room*, its *Floor* and *House*. *Effects* lists every effect, to play on this light alone. Pick one of these, then press ▶ or ■. *Playing here* marks what currently drives this light.

Users see the section only for lights they can read. An admin plays a sequence on all its lights. Other users play it only on the lights they can control and the rest are left alone; a sequence with none of their lights is refused. Stopping works the same way: a non-admin stops a sequence only on their own lights.

The section extends Home Assistant's own popup. It hooks the `more-info-light` element through Lit's public `updated` lifecycle and adds one element. If a future Home Assistant release changes that element, the section stops appearing and nothing else changes.

### Actions and entities

- `light_sequencer.start`: `sequence_id`, an effect's or sequence's ID (shown in its editor) or its exact name (any case), plus `entity_id`. For an effect, `entity_id` gives the lights to play it on. For a sequence it is optional: given, the sequence plays only on those of its lights. Returns `run_id`.

  ```yaml
  action: light_sequencer.start
  data:
    sequence_id: Doorbell flash
    entity_id: light.my_hallway
  ```
- `light_sequencer.stop`: `run_id`, `sequence_id` (ID or name) or `entity_id` (stops only those lights). With nothing given, it stops everything.
- **Select entities** (`select.<target>_sequence`): one for the house, plus one for every floor, room and light that has sequences belonging to it. System sequences are left out. The state is the sequence playing there, or *Off*. Choosing an option starts it, and *Off* stops it. Attributes: `level`, `target`, `run_id`, `lights`.

## How it plays

- Each light runs as its own asyncio task inside Home Assistant, so a closed browser doesn't matter.
- **Snapshots:** before a sequence first takes a light, its state is saved the way `scene.create` does it. **Stop** puts it back with Home Assistant's own scene restore (`async_reproduce_state`). A play-once sequence that ends keeps its last step, unless you set it to *restore the lights*.
- **Conflicts:** starting a sequence takes its lights over from anything already playing on them. The other sequence keeps its remaining lights and ends when it has none. For example, the house can keep playing while one lamp gets its own sequence. A takeover keeps the original snapshot, so stopping always returns a light to how it was before any sequence touched it.
- **Changing a light by hand:** when a person (from a dashboard, the app or a voice assistant), an automation or a script changes a light a sequence is playing on, or the light is switched off at the device, the sequence lets go of that light and leaves it as it was set. The rest of the sequence keeps playing. Plain state reports from the light don't count.
- **Permissions:** every light command runs under the context of the user who started the sequence, and every restore under the user who stopped it. Home Assistant's entity permissions, the logbook, and other integrations that limit service calls all see that user.
- Running sequences aren't resumed after a restart. Reloading or removing the integration stops them and restores the lights.

## Development

The frontend uses a vendored copy of ha-panel-kit, with its licence, in `custom_components/light_sequencer/frontend/ha-panel-kit-<version>/`. The panel creates no Home Assistant elements or native controls itself; it calls the kit. Update it with the kit's `scripts/vendor.mjs custom_components/light_sequencer/frontend`, and check a change with its `scripts/scan-public.mjs`.

```
docker run --rm -v "$PWD:/work" -w /work --entrypoint sh ghcr.io/home-assistant/home-assistant:2026.10.1 \
  -c "pip install pytest && python -m pytest tests"
```

- `tests/test_model.py` and `tests/test_engine.py` cover effects, sequences and their parts, validation, which part wins a light, where a sequence belongs, the migration from 0.6, conflicts, snapshots and restore. They need no Home Assistant.
- `tests/test_ha.py` boots a real Home Assistant with test lights (`tests/fake_light`). It starts from a 0.6 store, which is converted on setup, then sets the integration up through its config flow and builds effects and sequences through the websocket API. It then checks permissions, the select entities and the actions, and finally reloads and unloads. It is skipped when Home Assistant isn't installed.

CI runs these on Home Assistant 2026.10.1 and 2026.11.3, plus hassfest and the HACS check. Changes in each release are listed in [CHANGELOG.md](CHANGELOG.md).

### Releases

1. Bump the version in `manifest.json`, `const.py` and the README badge, and add a dated CHANGELOG entry. `tests/test_release.py` fails if they disagree.
2. Publish a GitHub release for the tag `v<version>`.
3. The [release workflow](.github/workflows/release.yml) then attaches `light_sequencer.zip`: the tracked files of `custom_components/light_sequencer` at that tag, with `manifest.json` at the zip root. It fails, attaching nothing, if the tag doesn't match `manifest.json`. It doesn't touch the release or its notes.
4. HACS downloads that zip when the update is installed.

To check that a release serves what you have checked out:

```
python scripts/verify_release.py
```

It exits 0 only when the published release `v<version>`, with the version taken from `manifest.json`, has a `light_sequencer.zip` whose files match `custom_components/light_sequencer` at `HEAD` (uncommitted changes aren't counted). Otherwise it says why and exits 1. It needs Python 3 and git, but no token or secrets file. It waits up to 5 minutes for the release and its zip; change that with `--timeout SECONDS`. It checks GitHub only, not your Home Assistant.

If the zip is missing from a release, HACS can't download that version. Run the workflow again from the **Actions** tab (*Release* → *Run workflow*) with the tag, or with `gh workflow run release.yml -f tag=v<version>`. It replaces the file if it's already there.

### Secret scanning (optional)

A [gitleaks](https://github.com/gitleaks/gitleaks) pre-commit hook is set up in `.pre-commit-config.yaml` to stop you committing tokens or passwords by mistake. It's opt-in and doesn't run in CI. To enable it:

```
pip install pre-commit
pre-commit install
```

From then on, each `git commit` scans the staged changes and blocks the commit if it finds a secret. Run `pre-commit run gitleaks --all-files` to scan the whole tree, and `pre-commit autoupdate` to move to a newer gitleaks. To skip it once, use `git commit --no-verify` (only for a known false positive).

## Support

Light Sequencer is free and open source. If it is useful to you, you can buy me a coffee on
[Ko-fi](https://ko-fi.com/amdeploy). Bugs and ideas go in
[issues](https://github.com/amartins14/HA-Light-Sequencer/issues); security problems through
[SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE).
