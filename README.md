<p align="center">
  <img src="docs/images/logo.svg" alt="" width="120" height="120">
</p>

<h1 align="center">Light Sequencer</h1>

<p align="center">
  <b>Light effects and sequences for Home Assistant, from one lamp to the whole house.</b><br>
  Build them in a <b>Sequences</b> panel; start them from any light&#39;s own popup.
</p>

<p align="center">
  <a href="#install"><img src="https://img.shields.io/badge/Marketplace-Custom%20repository-41BDF5?style=for-the-badge&logo=homeassistant&logoColor=white" alt="Install from the Home Assistant Marketplace as a custom repository"></a>
  <img src="https://img.shields.io/badge/Home%20Assistant-2026.10%2B-41BDF5?style=for-the-badge&logo=homeassistant&logoColor=white" alt="Home Assistant 2026.10 or newer">
  <img src="https://img.shields.io/badge/version-0.9.5-18BCF2?style=for-the-badge" alt="Version 0.9.5">
  <a href="https://github.com/amartins14/HA-Light-Sequencer/actions/workflows/ci.yml"><img src="https://img.shields.io/badge/CI-GitHub%20Actions-2088FF?style=for-the-badge&logo=githubactions&logoColor=white" alt="CI"></a>
  <a href="https://ko-fi.com/amdeploy"><img src="https://img.shields.io/badge/Ko--fi-Support-FF5E5B?style=for-the-badge&logo=kofi&logoColor=white" alt="Support on Ko-fi"></a>
</p>

<p align="center">
  <a href="https://my.home-assistant.io/redirect/hacs_repository/?owner=amartins14&repository=HA-Light-Sequencer&category=integration"><img src="https://my.home-assistant.io/badges/hacs_repository.svg" alt="Open this repository in the Home Assistant Marketplace"></a>
  <a href="https://my.home-assistant.io/redirect/config_flow_start/?domain=light_sequencer"><img src="https://my.home-assistant.io/badges/config_flow_start.svg" alt="Add the Light Sequencer integration"></a>
</p>

<p align="center">
  <img src="docs/images/floor-plan.jpg" alt="Play tab: a floor plan with the living room lights picked, the colour controls and effects beside it, and room cards underneath" width="49%">
  <img src="docs/images/sequence-editor.jpg" alt="Sequence editor: Movie night plays sunset colours one after another across the living room, with a What plays where list" width="49%">
</p>

<sub>Screenshots use made-up sample data and HA's dark theme; the panel follows whatever theme you use.</sub>

---

## Contents

- [Why](#why) · [Features](#features) · [Install](#install) · [Using it](#using-it)
- [How it plays](#how-it-plays) · [Home Assistant versions](#home-assistant-versions)
- [Limits](#limits) · [Lifecycle](#lifecycle) · [Files and data](#files-and-data) · [Development](#development) · [Support](#support)

## Why

Home Assistant can set a light or recall a scene, but an effect that moves over time across
several lights usually means a long script, or an effect built into one brand of bulb.

Light Sequencer lets you build those effects and sequences in a sidebar panel and start them
from there, from a light's own popup or from automations. Home Assistant plays them itself, so
they keep going with the browser closed, work across brands, and put the lights back when you
stop them.

There are two things to build:

- **Effect:** what a light does. It is one of eight [effects](#effects): your own colours one after another (*Flow*), or a colour loop, breathe, candle, twinkle, sunrise, strobe or one of the light's built-in effects. An effect isn't tied to any lights. Any light can play it from its popup.
- **Sequence:** where effects play. A sequence is a short list of **parts**, and each part reads as one sentence:
  > *These lights, rooms, floors or the whole house* play *this effect*, *together* or *one after another*.

  A part can also play **another sequence**, so a house sequence can be built from room sequences.

Where two parts cover the same light, the more specific choice wins: a light beats its room, a room beats its floor, and a floor beats the whole house. On a tie, the later part wins.

## Features

| | |
|---|---|
| ✨ **Eight effects** | Your own colours, colour loop, breathe, candle, twinkle, sunrise and sunset, strobe, and the light's built-in effects. |
| 🏠 **Any scale** | One lamp, a room, a floor or the whole house, together or one light after another. |
| 🗺️ **Floor plan** | Pick lights where they are, set them together or play an effect on them. |
| 💡 **Light popup** | Start and stop sequences from any light's own popup. |
| 🤖 **Automations** | `start` and `stop` actions, and a select entity for the house and each place with sequences. |
| ↩️ **Puts lights back** | Stopping restores each light to how it was, and changing a light by hand takes it out of the sequence. |
| 🔒 **Permissions** | Only administrators edit; everyone else plays only on lights they can control. |
| 🎨 **Native feel** | Built from Home Assistant's own elements, so your theme applies. Every colour setting takes a colour or a white, and each effect has a live preview. |

<p align="center">
  <img src="docs/images/effects.jpg" alt="Effects tab: a searchable list of effects with their kind and colours, one marked System" width="49%">
  <img src="docs/images/effect-editor.jpg" alt="Effect editor: a Flow effect with its four colours in order and a live preview" width="49%">
</p>

## Install

Requires Home Assistant **2026.10** or newer. All three ways end the same: restart, then add the integration.

### Marketplace (recommended)

Home Assistant 2026.11 and newer have a built-in **Marketplace** for community integrations.

1. Use the **Open this repository** button above, or in the Marketplace open ⋮ → **Custom repositories** and add `https://github.com/amartins14/HA-Light-Sequencer` as type *Integration*.
2. Open **Light Sequencer** and select **Download**.
3. Restart Home Assistant.
4. Use the **Add integration** button above, or go to Settings → Devices & services → Add integration → **Light Sequencer**.

**Updating:** new releases appear under Settings → Updates. Install the update there and restart Home Assistant.

### HACS (custom repository)

Use this on Home Assistant 2026.10, which has no Marketplace.

1. Install [HACS](https://hacs.xyz) if you don't have it.
2. In HACS, open ⋮ → **Custom repositories**, add `https://github.com/amartins14/HA-Light-Sequencer` as type *Integration*.
3. Open **Light Sequencer** and select **Download**.
4. Restart Home Assistant.
5. Go to Settings → Devices & services → Add integration → **Light Sequencer**.

**Updating:** HACS offers each new release as an update. Install it there and restart Home Assistant.

### Manual

1. Download `light_sequencer.zip` from the latest [release](https://github.com/amartins14/HA-Light-Sequencer/releases).
2. Create the folder `config/custom_components/light_sequencer/` and extract the zip's contents into it. The zip has `manifest.json` at its root, not inside a folder.
3. Restart Home Assistant.
4. Go to Settings → Devices & services → Add integration → **Light Sequencer**.

**Updating:** delete the `light_sequencer` folder, extract the new release's zip into a new one as in step 2, and restart Home Assistant. Your effects, sequences and floor plan are kept elsewhere (see [Files and data](#files-and-data)).

## Using it

### The Sequences panel

<img src="docs/images/phone.jpg" alt="The Play tab on a phone" width="240" align="right">

It is laid out like Home Assistant's own settings pages, in three tabs:

- **Play:** a **floor plan** of your lights at the top (see below), then room cards in a grid, grouped by floor. Each card shows the sequences that belong to that room as buttons: press one to play it, and press it again to stop it. The room's lights are listed with their current colour; pick one to open its controls. Floor sequences sit next to each floor, and whole-house sequences at the top. A room card's **+** starts a new sequence for that room. Administrators also get *Stop all*, which stops everything.
- **Sequences:** every sequence in one searchable list, showing where it belongs. Pick a row to edit it; ▶ plays it.
- **Effects:** every effect in one searchable list.

A sequence belongs where its lights are: on one light, in one room, on one floor, or else the whole house. That decides its place on the Play tab, in light popups, and which select entity it is on.

The editors take the full page, with *Save*, and *Play*, *Duplicate* and *Delete* at the top:

- **Effect:** the effect and its settings, with a live preview next to them.
- **Sequence:** its parts, with a **What plays where** list next to them. That list shows every light the sequence reaches, its effect and which part won it.

On wide screens the preview and the *What plays where* list sit in a second column. On phones everything is one column. Explanations sit behind the small **?** next to a setting: hover over it, or tap it on a touch screen.

Every user has the panel in the sidebar. Each user can hide it from their own sidebar, and a page-access tool such as [Access Manager](https://github.com/amartins14/HA-Access-Manager) can take it away per role. Only admins create, edit and delete. Other users see the effects, plus the sequences that cover lights they can read, trimmed to those lights and without system ones. They can play and stop them on the lights they can control.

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

With no picture, each floor's rooms (Home Assistant's areas) are drawn as boxes with their lights inside. An admin can press **Arrange** (the four arrows): upload a picture of the floor plan or give a local path (for example `/local/floorplan.png`; links to other websites are refused), drag each light to its place, and **Save**. Places are kept per floor, on the server, so every device shows the same plan. Users who aren't administrators only get the plans that have a light they can see.

### The light popup (everyone)

<img src="docs/images/light-popup.jpg" alt="A light's popup with the Sequences section: Movie night is playing here, with play and stop buttons" width="300" align="right">

Open any light, from a dashboard or anywhere else. Below the controls, a **Sequences** section lists the sequences that cover that light, by where they belong: *This light*, its *Room*, its *Floor* and *House*. *Effects* lists every effect, to play on this light alone. Pick one of these, then press ▶ or ■. *Playing here* marks what currently drives this light.

Users see the section only for lights they can read. An admin plays a sequence on all its lights. Other users play it only on the lights they can control and the rest are left alone; a sequence with none of their lights is refused. Stopping works the same way: a non-admin stops a sequence only on their own lights.

The section extends Home Assistant's own popup. It hooks the `more-info-light` element through Lit's public `updated` lifecycle and adds one element. If a future Home Assistant release changes that element, the section stops appearing and nothing else changes.

<br clear="right">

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

**Speed:** smart bulbs take only a few commands a second, and Zigbee networks slow down when many lights get commands at once. The generated effects lean on each bulb's own fades. At their default settings they send about one command a second per light or fewer (*Strobe* about two while it flashes); at the fastest settings, up to about three. *Flow* sends what you put in it, so very short steps can be more than a light keeps up with.

### System effects and sequences

Turn on **Only for automations** in an editor for effects and sequences that only automations should start, such as a doorbell strobe. They aren't offered in light popups or on the Play tab, and get no select entity, but `light_sequencer.start` plays them like any other. The panel marks them *System*.

### Actions and entities

- `light_sequencer.start`: `sequence_id`, an effect's or sequence's ID (shown in its editor) or its exact name (any case), plus `entity_id`. For an effect, `entity_id` gives the lights to play it on. For a sequence it is optional: given, the sequence plays only on those of its lights. Returns `run_id`.

  ```yaml
  action: light_sequencer.start
  data:
    sequence_id: Doorbell flash
    entity_id: light.my_hallway
  ```
- `light_sequencer.stop`: `run_id`, `sequence_id` (ID or name) or `entity_id` (stops only those lights). With nothing given, it stops everything. A user who isn't an administrator can do that only if they can control every light that is playing.
- **Select entities** (`select.<target>_sequence`): one for the house, plus one for every floor, room and light that has sequences belonging to it. System sequences are left out. The state is the sequence playing there, or *Off*. Choosing an option starts it, and *Off* stops it. Attributes: `level`, `target`, `run_id`, `lights`.

### Upgrading from 0.6 or earlier

The five sequence levels, light groups and room groups are converted once, automatically, the first time 0.7 starts. The old data is kept untouched in `.storage/light_sequencer.data.v1_backup`. Every ID keeps working, so automations don't need changing:

- A light sequence becomes an effect with the same ID. If it was paired with lights, its ID goes to a new sequence that plays the effect on those lights.
- A light group sequence becomes a sequence with one part: the group's lights, in the same order and timing.
- A room, room group (or floor) and house sequence becomes a sequence with the same choices. A light's own choice still beats its group's, and a room's still beats its room group's.
- Light groups and room groups are copied into the parts that used them, and don't exist on their own any more. Floors are picked directly.

Select entities now follow where a sequence belongs. The ones for the house, rooms, floors and lights keep their entity IDs. Those for light groups and custom room groups are removed. A sequence that only covers one room or one light moves to that room's or light's entity.

## How it plays

- Each light runs as its own asyncio task inside Home Assistant, so a closed browser doesn't matter.
- **Snapshots:** before a sequence first takes a light, its state is saved the way `scene.create` does it. **Stop** puts it back with Home Assistant's own scene restore (`async_reproduce_state`). A play-once sequence that ends keeps its last step, unless you set it to *restore the lights*.
- **Conflicts:** starting a sequence takes its lights over from anything already playing on them. The other sequence keeps its remaining lights and ends when it has none. For example, the house can keep playing while one lamp gets its own sequence. A takeover keeps the original snapshot, so stopping always returns a light to how it was before any sequence touched it.
- **Changing a light by hand:** when a person (from a dashboard, the app or a voice assistant), an automation or a script changes a light a sequence is playing on, or the light is switched off at the device, the sequence lets go of that light and leaves it as it was set. The rest of the sequence keeps playing. Plain state reports from the light don't count.
- **Permissions:** every light command runs under the context of the user who started the sequence, and every restore under the user who stopped it. Home Assistant's entity permissions, the logbook, and other integrations that limit service calls all see that user.

## Home Assistant versions

Light Sequencer needs Home Assistant **2026.10** or newer. CI tests it on **2026.10.1** and **2026.12.0**.
The light popup section and the panel's elements rely on parts of Home Assistant's frontend that
a later release can change; if the popup's light element changes, the section stops appearing.

## Limits

| What | Limit |
|---|---|
| Name of an effect or sequence | 80 characters |
| Parts in a sequence | 50 |
| Steps (colours) in a *Flow* effect | 100 |
| Colours in a colour loop or twinkle palette | 12 |
| Fade into a *Flow* step | 1 hour |
| Stay on a *Flow* step | 24 hours |
| One round of a looping *Flow* | at least 0.2 seconds |
| Time between lights, one after another | 1 hour |
| Sunrise or sunset duration | 10 seconds to 4 hours |
| Strobe on and off time | 0.3 to 10 seconds, up to 100 flashes |
| Command rate of the generated effects | up to about 3 a second per light (see **Speed** under [Effects](#effects)) |
| Floor plans | 50, with up to 1000 lights each |
| Floor plan picture | a local path on your Home Assistant, starting with a single `/`, at most 1000 characters, with no backslashes |

- Running sequences are not saved: see [Lifecycle](#lifecycle).
- There is one Light Sequencer per Home Assistant, and it is set up in the UI only (no YAML).
- A light that fails to take a command drops out of its sequence and is left as it is; the others keep playing.

## Lifecycle

- **Restart:** effects, sequences and the floor plan are kept. Running sequences are not resumed, and a restart does not put their lights back first: they stay as they were.
- **Reload, disable:** every running sequence is stopped and its lights are restored. While disabled there is no panel, popup section or actions, and the select entities are unavailable; stored data is kept. A browser tab that was already open may need a refresh.
- **Update:** install the update, then restart Home Assistant (see [Install](#install)). Releases before 0.9.3 have no `light_sequencer.zip`, so the Manual steps don't work for them.
- **Remove:** delete the integration under Settings → Devices & services, which stops sequences and restores the lights. Then remove it in the Marketplace or HACS (or delete `config/custom_components/light_sequencer/`) and restart. The stored data **stays** in `.storage`, so adding it again brings everything back. To erase it, stop Home Assistant and delete only these files from `config/.storage/`: `light_sequencer.data`, `light_sequencer.data.v1_backup` (if you have it) and `light_sequencer.layout`. Floor plan pictures, both uploaded ones and those in `config/www/`, are not removed. Don't delete `config/image/` or `config/www/` as a whole: they can hold files that have nothing to do with Light Sequencer.

## Files and data

| What | Where |
|---|---|
| Effects and sequences | `config/.storage/light_sequencer.data` |
| The data from 0.6 or earlier, untouched (only after that upgrade) | `config/.storage/light_sequencer.data.v1_backup` |
| Floor plan: light positions and each picture's path | `config/.storage/light_sequencer.layout` |
| Floor plan pictures you upload | Home Assistant's image store, `config/image/` |
| Floor plan pictures you give as `/local/...` | your own `config/www/` folder |

Which sequences are playing, and the saved light states used to restore them, are held in memory only.
Home Assistant serves uploaded pictures and `/local/` files to anyone who has the address, without signing in.

## Development

The frontend uses a vendored copy of ha-panel-kit, with its licence, in `custom_components/light_sequencer/frontend/ha-panel-kit-<version>/`. The panel creates no Home Assistant elements or native controls itself; it calls the kit. Update it with the kit's `scripts/vendor.mjs custom_components/light_sequencer/frontend`, and check a change with its `scripts/scan-public.mjs`.

```
docker run --rm -v "$PWD:/work" -w /work --entrypoint sh ghcr.io/home-assistant/home-assistant:2026.10.1 \
  -c "pip install pytest && python -m pytest tests"
```

- `tests/test_model.py` and `tests/test_engine.py` cover effects, sequences and their parts, validation, which part wins a light, where a sequence belongs, the migration from 0.6, conflicts, snapshots and restore. They need no Home Assistant.
- `tests/test_ha.py` boots a real Home Assistant with test lights (`tests/fake_light`). It starts from a 0.6 store, which is converted on setup, then sets the integration up through its config flow and builds effects and sequences through the websocket API. It then checks permissions, the select entities and the actions, and finally reloads and unloads. It is skipped when Home Assistant isn't installed.

CI runs these on Home Assistant 2026.10.1 and 2026.12.0, checks the syntax of the frontend modules, and runs hassfest and the HACS check. Changes in each release are listed in [CHANGELOG.md](CHANGELOG.md).

### Releases

1. Bump the version in `manifest.json`, `const.py` and the README badge, and add a dated CHANGELOG entry. `tests/test_release.py` fails if they disagree.
2. Publish a GitHub release for the tag `v<version>`.
3. The [release workflow](.github/workflows/release.yml) then attaches `light_sequencer.zip`: the tracked files of `custom_components/light_sequencer` at that tag, with `manifest.json` at the zip root. It fails, attaching nothing, if the tag doesn't match `manifest.json`. It doesn't touch the release or its notes.
4. The Marketplace and HACS download that zip when the update is installed.

To check that a release serves what you have checked out:

```
python scripts/verify_release.py
```

It exits 0 only when the published release `v<version>`, with the version taken from `manifest.json`, has a `light_sequencer.zip` whose files match `custom_components/light_sequencer` at `HEAD` (uncommitted changes aren't counted). Otherwise it says why and exits 1. It needs Python 3 and git, but no token or secrets file. It waits up to 5 minutes for the release and its zip; change that with `--timeout SECONDS`. It checks GitHub only, not your Home Assistant.

If the zip is missing from a release, the Marketplace and HACS can't download that version. Run the workflow again from the **Actions** tab (*Release* → *Run workflow*) with the tag, or with `gh workflow run release.yml -f tag=v<version>`. It replaces the file if it's already there.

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
