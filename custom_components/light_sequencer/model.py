"""Sequences at five nested levels, and how each one resolves to a per-light plan.

No Home Assistant imports: the integration passes a `Topology` (lights, areas, floors) built
from HA's registries, so these rules are tested without HA.

Levels, from the smallest:
- light: a light sequence (steps, play once or loop), optionally paired with some lights.
- group: a light group's sequence plays one light sequence on every member, in sync or
  staggered (member i starts i × offset seconds later, for chases).
- room: a room (HA area) sequence assigns a light sequence to lights in the room and a group
  sequence to light groups placed in it.
- room_group: a room group (custom list of areas, or an HA floor as `floor:<id>`) sequence
  picks a room sequence per room.
- house: picks a room group sequence per room group and a room sequence per room.

A plan maps entity_id → (light sequence, start offset). Where two parts of one sequence cover
the same light, the more specific part wins: a light over its group, a room over its room group.
"""
from dataclasses import dataclass, field
import colorsys
import math
import re
import uuid

LEVELS = ("light", "group", "room", "room_group", "house")
SEQUENCES = {  # collection → level
    "light_sequences": "light",
    "group_sequences": "group",
    "room_sequences": "room",
    "room_group_sequences": "room_group",
    "house_sequences": "house",
}
GROUPS = ("light_groups", "room_groups")
COLLECTIONS = (*SEQUENCES, *GROUPS)
MODES = ("hs", "rgb", "color_temp", "brightness", "off")
FLOOR = "floor:"
MAX_STEPS = 100
MAX_SECONDS = 24 * 3600
MIN_LOOP_SECONDS = 0.2  # A loop must take some time, or it would flood the lights with commands.
HOUSE = "house"


class SequenceError(ValueError):
    """Invalid input or a reference that doesn't exist; the message is shown to the user."""


@dataclass
class Topology:
    """What HA knows about lights and rooms, as plain data."""
    light_areas: dict = field(default_factory=dict)  # entity_id → area_id or None
    areas: dict = field(default_factory=dict)  # area_id → {"name", "floor_id"}
    floors: dict = field(default_factory=dict)  # floor_id → {"name"}
    names: dict = field(default_factory=dict)  # entity_id → friendly name

    def lights_in(self, area_id):
        return sorted(e for e, a in self.light_areas.items() if a == area_id)

    def floor_areas(self, floor_id):
        return sorted(a for a, info in self.areas.items() if info.get("floor_id") == floor_id)


def new_id(prefix):
    return f"{prefix}_{uuid.uuid4().hex[:10]}"


def _name(value):
    if not isinstance(value, str) or not value.strip():
        raise SequenceError("Give it a name.")
    name = re.sub(r"\s+", " ", value).strip()
    if len(name) > 80:
        raise SequenceError("Keep the name under 80 characters.")
    return name


def _number(value, what, low, high):
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        raise SequenceError(f"{what} must be a number.")
    if not low <= value <= high:
        raise SequenceError(f"{what} must be between {low:g} and {high:g}.")
    return value


def clean_step(step, index=0):
    """One step: a color (hs, rgb or color temperature), brightness only, or off; then
    `transition` seconds to fade into it and `hold` seconds to stay."""
    where = f"Step {index + 1}"
    if not isinstance(step, dict):
        raise SequenceError(f"{where} is not valid.")
    mode = step.get("mode", "hs")
    if mode not in MODES:
        raise SequenceError(f"{where}: unknown color mode {mode!r}.")
    clean = {"mode": mode,
             "transition": float(_number(step.get("transition", 1), f"{where} transition", 0, 3600)),
             "hold": float(_number(step.get("hold", 0), f"{where} hold", 0, MAX_SECONDS))}
    if mode != "off":
        clean["brightness"] = int(round(_number(step.get("brightness", 100), f"{where} brightness", 1, 100)))
    if mode == "hs":
        hs = step.get("hs")
        if not isinstance(hs, (list, tuple)) or len(hs) != 2:
            raise SequenceError(f"{where}: hs needs hue and saturation.")
        clean["hs"] = [float(_number(hs[0], f"{where} hue", 0, 360)),
                       float(_number(hs[1], f"{where} saturation", 0, 100))]
    elif mode == "rgb":
        rgb = step.get("rgb")
        if not isinstance(rgb, (list, tuple)) or len(rgb) != 3:
            raise SequenceError(f"{where}: rgb needs red, green and blue.")
        clean["rgb"] = [int(_number(c, f"{where} color", 0, 255)) for c in rgb]
    elif mode == "color_temp":
        clean["kelvin"] = int(_number(step.get("kelvin", 3000), f"{where} color temperature", 1000, 10000))
    return clean


def step_seconds(step):
    return step["transition"] + step["hold"]


def sequence_seconds(sequence):
    return sum(step_seconds(step) for step in sequence["steps"])


def service_call(step):
    """(service, data) for light.turn_on / light.turn_off, without entity_id."""
    if step["mode"] == "effect":  # The light's own built-in effect.
        data = {"effect": step["effect"]}
        if step.get("brightness"):
            data["brightness_pct"] = step["brightness"]
        return "turn_on", data
    data = {"transition": step["transition"]}
    if step["mode"] == "off":
        return "turn_off", data
    data["brightness_pct"] = step["brightness"]
    if step["mode"] == "hs":
        data["hs_color"] = list(step["hs"])
    elif step["mode"] == "rgb":
        data["rgb_color"] = list(step["rgb"])
    elif step["mode"] == "color_temp":
        data["color_temp_kelvin"] = step["kelvin"]
    return "turn_on", data


# ---- effects ---------------------------------------------------------------------------------
# A light sequence is one of these effects. "flow" plays its own steps; the others are described
# by a few settings (`params`) and generate their steps as they play (`stream`).
EFFECTS = ("flow", "color_loop", "breathe", "candle", "twinkle", "sunrise", "strobe", "native")
CONTINUOUS = ("color_loop", "breathe", "candle", "twinkle")  # Play until stopped.
MIN_COMMAND_SECONDS = 0.3  # The fastest a generated effect sends a light a command.
MAX_COLORS = 12
DEFAULT_LOOP_COLORS = [{"mode": "hs", "hs": [0, 100]}, {"mode": "hs", "hs": [120, 100]}, {"mode": "hs", "hs": [240, 100]}]
CANDLE_COLORS = {"candle": {"mode": "hs", "hs": [29, 92]}, "fire": {"mode": "hs", "hs": [16, 100]}}
SUNRISE_RED = {"mode": "hs", "hs": [0, 100]}
SUNRISE_WHITE = {"mode": "color_temp", "kelvin": 4000}


def _color(value, what):
    """A colour setting: {"mode": "hs", "hs": [h, s]} or {"mode": "color_temp", "kelvin": k}."""
    if not isinstance(value, dict):
        raise SequenceError(f"{what} is not a valid colour.")
    if value.get("mode") == "color_temp":
        return {"mode": "color_temp", "kelvin": int(_number(value.get("kelvin"), f"{what} temperature", 1000, 10000))}
    hs = value.get("hs")
    if value.get("mode", "hs") != "hs" or not isinstance(hs, (list, tuple)) or len(hs) != 2:
        raise SequenceError(f"{what} is not a valid colour.")
    return {"mode": "hs", "hs": [float(_number(hs[0], f"{what} hue", 0, 360)),
                                 float(_number(hs[1], f"{what} saturation", 0, 100))]}


def _colors(value, default, least=1):
    colors = default if value is None else value
    if not isinstance(colors, list) or len(colors) < least:
        raise SequenceError(f"Add at least {least} colour{'s' if least > 1 else ''}.")
    if len(colors) > MAX_COLORS:
        raise SequenceError(f"Use at most {MAX_COLORS} colours.")
    return [_color(c, f"Colour {i + 1}") for i, c in enumerate(colors)]


def kelvin_hs(kelvin):
    """Roughly the hue and saturation of a white of `kelvin` (Tanner Helland's fit)."""
    t = max(1000, min(40000, kelvin)) / 100
    red = 255 if t <= 66 else 329.7 * (t - 60) ** -0.1332
    green = 99.47 * math.log(t) - 161.12 if t <= 66 else 288.12 * (t - 60) ** -0.0755
    blue = 255 if t >= 66 else (0 if t <= 19 else 138.52 * math.log(t - 10) - 305.04)
    h, s, _v = colorsys.rgb_to_hsv(*(max(0, min(255, c)) / 255 for c in (red, green, blue)))
    return [round(h * 360, 1), round(s * 100, 1)]


def _as_hs(color):
    return list(color["hs"]) if color["mode"] == "hs" else kelvin_hs(color["kelvin"])


def _blend(a, b, k):
    """The colour `k` (0-1) of the way from colour `a` to `b`: kelvin between two whites,
    otherwise hue (the short way round) and saturation."""
    if k >= 1:
        return dict(b)
    if a["mode"] == b["mode"] == "color_temp":
        return {"mode": "color_temp", "kelvin": int(round(a["kelvin"] + (b["kelvin"] - a["kelvin"]) * k))}
    (ha, sa), (hb, sb) = _as_hs(a), _as_hs(b)
    turn = (hb - ha + 180) % 360 - 180
    return {"mode": "hs", "hs": [round((ha + turn * k) % 360, 1), round(sa + (sb - sa) * k, 1)]}


def _param(params, key, default, what, low, high, integer=False):
    value = _number(params.get(key, default), what, low, high)
    return int(round(value)) if integer else float(value)


def clean_params(effect, params):
    """Validate the settings of a generated effect."""
    p = params if isinstance(params, dict) else {}
    if effect == "color_loop":
        direction = p.get("direction", "forward")
        if direction not in ("forward", "reverse"):
            raise SequenceError("Direction is forward or reverse.")
        source = p.get("source", "wheel")
        if source not in ("wheel", "colors"):
            raise SequenceError("Go round the colour wheel or through your own colours.")
        return {"period": _param(p, "period", 30, "Time per round", 3, 3600),
                "saturation": _param(p, "saturation", 100, "Saturation", 0, 100, True),
                "brightness": _param(p, "brightness", 100, "Brightness", 1, 100, True),
                "direction": direction, "source": source,
                "colors": _colors(p.get("colors"), DEFAULT_LOOP_COLORS, 2 if source == "colors" else 1)}
    if effect == "breathe":
        clean = {"color": _color(p.get("color", {"mode": "hs", "hs": [30, 100]}), "Colour"),
                 "low": _param(p, "low", 10, "Lowest brightness", 1, 100, True),
                 "high": _param(p, "high", 100, "Highest brightness", 1, 100, True),
                 "period": _param(p, "period", 6, "Time per breath", 1, 600)}
        if clean["low"] >= clean["high"]:
            raise SequenceError("The lowest brightness must be below the highest.")
        return clean
    if effect == "candle":
        tone = p.get("tone", "candle")
        if tone not in ("candle", "fire"):
            raise SequenceError("Tone is candle or fire.")
        return {"tone": tone, "color": _color(p.get("color", CANDLE_COLORS[tone]), "Colour"),
                "brightness": _param(p, "brightness", 60, "Brightness", 1, 100, True),
                "flicker": _param(p, "flicker", 40, "Flicker strength", 0, 100, True),
                "speed": _param(p, "speed", 1, "Time per flicker", 0.4, 10)}
    if effect == "twinkle":
        clean = {"colors": _colors(p.get("colors"), [{"mode": "hs", "hs": [0, 100]}, {"mode": "hs", "hs": [230, 100]}]),
                 "interval": _param(p, "interval", 4, "Time between changes", 1, 3600),
                 "fade": _param(p, "fade", 1.5, "Fade", 0, 60),
                 "low": _param(p, "low", 60, "Lowest brightness", 1, 100, True),
                 "high": _param(p, "high", 100, "Highest brightness", 1, 100, True)}
        if clean["low"] > clean["high"]:
            raise SequenceError("The lowest brightness must not be above the highest.")
        return clean
    if effect == "sunrise":
        direction = p.get("direction", "sunrise")
        if direction not in ("sunrise", "sunset"):
            raise SequenceError("Pick sunrise or sunset.")
        start, end = (SUNRISE_RED, SUNRISE_WHITE) if direction == "sunrise" else (SUNRISE_WHITE, SUNRISE_RED)
        return {"direction": direction, "duration": _param(p, "duration", 1800, "Duration", 10, 4 * 3600),
                "brightness": _param(p, "brightness", 100, "Brightness", 1, 100, True),
                "start": _color(p.get("start", start), "Start colour"), "end": _color(p.get("end", end), "End colour")}
    if effect == "strobe":
        return {"color": _color(p.get("color", {"mode": "hs", "hs": [0, 100]}), "Colour"),
                "brightness": _param(p, "brightness", 100, "Brightness", 1, 100, True),
                "flashes": _param(p, "flashes", 5, "Flashes", 1, 100, True),
                "on": _param(p, "on", 0.5, "On time", MIN_COMMAND_SECONDS, 10),
                "off": _param(p, "off", 0.5, "Off time", MIN_COMMAND_SECONDS, 10)}
    if effect == "native":
        name = p.get("effect")
        if not isinstance(name, str) or not name.strip() or len(name) > 100:
            raise SequenceError("Pick the light's effect.")
        brightness = p.get("brightness")
        return {"effect": name.strip(),
                "brightness": None if brightness in (None, 0) else _param(p, "brightness", 100, "Brightness", 1, 100, True),
                "duration": _param(p, "duration", 0, "Duration", 0, MAX_SECONDS)}
    raise SequenceError(f"Unknown effect {effect!r}.")


def is_continuous(sequence):
    """Plays until stopped, so a group's offset shifts it in time rather than delaying it."""
    effect = sequence.get("effect", "flow")
    return effect in CONTINUOUS or (effect == "flow" and bool(sequence.get("loop")))


def finishes_with_restore(sequence):
    return sequence.get("effect") == "strobe" or sequence.get("on_finish") == "restore"


def _step(color, brightness, transition, hold):
    return {**color, "brightness": max(1, min(100, int(round(brightness)))),
            "transition": round(max(0.0, transition), 2), "hold": round(max(0.0, hold), 2)}


def _flow(sequence, phase):
    steps, start = sequence["steps"], 0
    total = sequence_seconds(sequence)
    if sequence.get("loop") and phase and total > 0:
        phase %= total
        elapsed = 0.0
        for start, step in enumerate(steps):
            if elapsed + step_seconds(step) > phase:
                break
            elapsed += step_seconds(step)
        into = phase - elapsed
        step = steps[start]
        transition = max(0.0, step["transition"] - into)
        yield {**step, "transition": transition, "hold": max(0.0, step_seconds(step) - into - transition)}
        start += 1
    while True:
        yield from steps[start:]
        start = 0
        if not sequence.get("loop"):
            return


def _color_loop(p, phase):
    if p.get("source") == "colors":
        yield from _color_list_loop(p, phase)
        return
    rounds = max(6, min(36, int(p["period"])))  # About one command a second, never coarser than 60°.
    seconds = p["period"] / rounds
    direction = 1 if p["direction"] == "forward" else -1
    hue = (360.0 * phase / p["period"]) % 360
    transition = min(1.0, seconds)
    while True:
        yield _step({"mode": "hs", "hs": [round(hue % 360, 1), p["saturation"]]}, p["brightness"], transition, 0)
        hue += direction * 360.0 / rounds
        transition = seconds


def _color_list_loop(p, phase):
    """Your own colours in order, fading from each to the next."""
    colors = p["colors"] if p["direction"] == "forward" else list(reversed(p["colors"]))
    seconds = max(MIN_COMMAND_SECONDS, p["period"] / len(colors))
    index = int(phase // seconds) % len(colors)
    yield _step(colors[index], p["brightness"], min(1.0, seconds), 0)
    while True:
        index = (index + 1) % len(colors)
        yield _step(colors[index], p["brightness"], seconds, 0)


def _breathe(p, phase):
    half = p["period"] / 2
    rising = (phase % p["period"]) >= half
    yield _step(p["color"], p["low"] if rising else p["high"], min(1.0, half), 0)
    while True:
        yield _step(p["color"], p["high"] if rising else p["low"], half, 0)
        rising = not rising


def _candle(p, rng):
    fire = p["tone"] == "fire"
    base = p.get("color") or CANDLE_COLORS[p["tone"]]
    while True:
        seconds = max(MIN_COMMAND_SECONDS, p["speed"] * rng.uniform(0.5, 1.5))
        dip = p["flicker"] / 100 * rng.random()
        brightness = p["brightness"] * (1 - dip)
        if fire:  # Flames also flare up.
            brightness += p["brightness"] * 0.3 * p["flicker"] / 100 * rng.random()
        if base["mode"] == "color_temp":  # A white flickers a little warmer and cooler.
            spread = 300 if fire else 120
            color = {"mode": "color_temp",
                     "kelvin": int(max(1000, min(10000, base["kelvin"] + rng.uniform(-spread, spread))))}
        else:  # A colour flickers round its hue; fire more than a candle.
            hue, saturation = base["hs"]
            spread = 14 if fire else 5
            saturation += rng.uniform(-8, 0) if fire else rng.uniform(-8, 7)
            color = {"mode": "hs", "hs": [round((hue + rng.uniform(-spread, spread)) % 360, 1),
                                          round(max(0, min(100, saturation)))]}
        transition = seconds * 0.7
        yield _step(color, brightness, transition, seconds - transition)


def _twinkle(p, rng):
    colors, last, first = p["colors"], None, True
    while True:
        choices = [i for i in range(len(colors)) if i != last] or [0]
        last = rng.choice(choices)
        seconds = max(MIN_COMMAND_SECONDS, p["interval"] * (rng.random() if first else rng.uniform(0.5, 1.5)))
        first = False  # The first change comes at a random moment, so the lights don't change together.
        transition = min(p["fade"], seconds)
        yield _step(colors[last], rng.uniform(p["low"], p["high"]), transition, seconds - transition)


SUNRISE = ((0.0, 0.01), (0.25, 0.08), (0.5, 0.3), (0.75, 0.65), (1.0, 1.0))  # (time, brightness) fractions
CHUNK_SECONDS = 120  # Long fades are sent in pieces, so lights that cap transitions still follow.
AMBER = {"mode": "color_temp", "kelvin": 2000}  # Where colours meet whites on the way.


def sunrise_color(start, end, k):
    """The colour `k` (0-1) of the way through a sunrise or sunset. Between a colour and a white
    it passes through deep amber, so red to white goes red, orange, warm white, white."""
    if start["mode"] == end["mode"]:
        return _blend(start, end, k)
    if start["mode"] == "hs":  # Colour to white: colours for 60 %, then whites.
        return _blend(start, AMBER, k / 0.6) if k < 0.6 else _blend(AMBER, end, (k - 0.6) / 0.4)
    return _blend(start, AMBER, k / 0.4) if k < 0.4 else _blend(AMBER, end, (k - 0.4) / 0.6)


def _sunrise(p):
    start, end = p.get("start", SUNRISE_RED), p.get("end", SUNRISE_WHITE)
    curve = list(SUNRISE) if p["direction"] == "sunrise" else [(1 - t, b) for t, b in reversed(SUNRISE)]
    yield _step(dict(start), curve[0][1] * p["brightness"], 1.0, 0)
    elapsed = 0.0
    for (ta, ba), (tb, bb) in zip(curve, curve[1:]):
        seconds = abs(tb - ta) * p["duration"]
        pieces = max(1, math.ceil(seconds / CHUNK_SECONDS))
        for i in range(1, pieces + 1):
            k = i / pieces
            elapsed += seconds / pieces
            yield _step(sunrise_color(start, end, elapsed / p["duration"]), (ba + (bb - ba) * k) * p["brightness"],
                        seconds / pieces, 0)
    if p["direction"] == "sunset":
        yield {"mode": "off", "transition": 2.0, "hold": 0.0}


def _strobe(p):
    for _ in range(p["flashes"]):
        yield _step(p["color"], p["brightness"], 0, p["on"])
        yield {"mode": "off", "transition": 0.0, "hold": p["off"]}


def _native(p):
    step = {"mode": "effect", "effect": p["effect"], "brightness": p["brightness"], "transition": 0.0,
            "hold": p["duration"] or MAX_SECONDS}
    yield step
    while not p["duration"]:  # Until stopped.
        yield step


def stream(sequence, rng, phase=0.0):
    """The steps a light plays for `sequence`, one at a time; endless for continuous effects.
    `phase` (seconds) starts a looping sequence part-way through, for chases."""
    effect, p = sequence.get("effect", "flow"), sequence.get("params") or {}
    if effect == "flow":
        return _flow(sequence, phase)
    return {"color_loop": lambda: _color_loop(p, phase), "breathe": lambda: _breathe(p, phase),
            "candle": lambda: _candle(p, rng), "twinkle": lambda: _twinkle(p, rng),
            "sunrise": lambda: _sunrise(p), "strobe": lambda: _strobe(p), "native": lambda: _native(p)}[effect]()


def period(sequence):
    """Seconds per round of a looping sequence, for phase shifts; None when it has no rounds."""
    effect, p = sequence.get("effect", "flow"), sequence.get("params") or {}
    if effect == "flow":
        return sequence_seconds(sequence) if sequence.get("loop") else None
    return p.get("period") if effect in ("color_loop", "breathe") else None


class Library:
    """All stored sequences and groups. `data` is what the Store saves."""

    def __init__(self, data=None):
        data = data if isinstance(data, dict) else {}
        self.data = {name: {k: v for k, v in (data.get(name) or {}).items() if isinstance(v, dict)}
                     for name in COLLECTIONS}

    # ---- lookups -------------------------------------------------------------------------
    def find(self, sequence_id):
        """(collection, item) for any sequence id."""
        for collection in SEQUENCES:
            if sequence_id in self.data[collection]:
                return collection, self.data[collection][sequence_id]
        raise SequenceError("That sequence no longer exists.")

    def lookup(self, ref):
        """A sequence id from its id or, for actions written by hand, its name (any case)."""
        if any(ref in self.data[c] for c in SEQUENCES):
            return ref
        wanted = str(ref).strip().lower()
        ids = [i for c in SEQUENCES for i, s in self.data[c].items() if s["name"].lower() == wanted]
        if len(ids) > 1:
            raise SequenceError(f"Several sequences are called “{ref}”. Use the ID shown in its editor.")
        if not ids:
            raise SequenceError(f"No sequence has the ID or name “{ref}”.")
        return ids[0]

    def is_system(self, sequence_id):
        return any(self.data[c].get(sequence_id, {}).get("system") for c in SEQUENCES)

    def room_groups(self, topo):
        """Custom room groups plus every HA floor, as key → {"name", "areas", "floor"}."""
        groups = {key: {"name": g["name"], "areas": list(g["areas"]), "floor": False}
                  for key, g in self.data["room_groups"].items()}
        for floor_id, floor in topo.floors.items():
            groups[f"{FLOOR}{floor_id}"] = {"name": floor.get("name") or floor_id,
                                            "areas": topo.floor_areas(floor_id), "floor": True}
        return groups

    def room_group_areas(self, key, topo):
        group = self.room_groups(topo).get(key)
        if group is None:
            raise SequenceError("That room group no longer exists.")
        return group["areas"]

    def groups_in(self, area_id):
        return sorted(gid for gid, g in self.data["light_groups"].items() if g.get("area_id") == area_id)

    def light_sequences_for(self, entity_id):
        """Light sequences offered for a light: those paired with it, and unpaired ones."""
        return [sid for sid, s in self.data["light_sequences"].items()
                if not s["lights"] or entity_id in s["lights"]]

    # ---- validation ----------------------------------------------------------------------
    def clean(self, collection, item, topo):
        """Validate an item for `collection`; returns the stored form (with an id)."""
        if collection not in COLLECTIONS:
            raise SequenceError(f"Unknown collection {collection!r}.")
        if not isinstance(item, dict):
            raise SequenceError("Nothing to save.")
        item_id = item.get("id")
        if item_id is not None and item_id not in self.data[collection]:
            raise SequenceError("That item no longer exists.")
        prefix = {"light_sequences": "ls", "group_sequences": "gs", "room_sequences": "rs",
                  "room_group_sequences": "rgs", "house_sequences": "hs", "light_groups": "lg",
                  "room_groups": "rg"}[collection]
        clean = {"id": item_id or new_id(prefix), "name": _name(item.get("name"))}
        clean.update(getattr(self, f"_clean_{collection}")(item, topo))
        if collection in SEQUENCES:
            # A system sequence is for actions and automations only: not in light popups or selects.
            clean["system"] = item.get("system") is True
        return clean

    def _known_lights(self, lights, topo, what):
        if not isinstance(lights, list) or not all(isinstance(e, str) for e in lights):
            raise SequenceError(f"{what} must be a list of lights.")
        unknown = [e for e in lights if e not in topo.light_areas]
        if unknown:
            raise SequenceError(f"Unknown light: {', '.join(unknown)}.")
        return list(dict.fromkeys(lights))

    def _clean_light_sequences(self, item, topo):
        effect = item.get("effect", "flow")
        if effect not in EFFECTS:
            raise SequenceError(f"Unknown effect {effect!r}.")
        clean = {"effect": effect, "loop": item.get("loop") is True, "on_finish": item.get("on_finish", "keep"),
                 "lights": self._known_lights(item.get("lights", []), topo, "Paired lights"),
                 "steps": [], "params": {}}
        if clean["on_finish"] not in ("keep", "restore"):
            raise SequenceError("When it ends, either keep the last step or restore the lights.")
        if effect != "flow":
            clean["params"] = clean_params(effect, item.get("params"))
            clean["loop"] = effect in CONTINUOUS
            if effect == "strobe":
                clean["on_finish"] = "restore"
            return clean
        steps = item.get("steps")
        if not isinstance(steps, list) or not steps:
            raise SequenceError("Add at least one step.")
        if len(steps) > MAX_STEPS:
            raise SequenceError(f"Use at most {MAX_STEPS} steps.")
        clean["steps"] = [clean_step(step, i) for i, step in enumerate(steps)]
        if clean["loop"] and sequence_seconds(clean) < MIN_LOOP_SECONDS:
            raise SequenceError(f"A looping sequence must take at least {MIN_LOOP_SECONDS} seconds per round.")
        return clean

    def _clean_light_groups(self, item, topo):
        lights = self._known_lights(item.get("lights", []), topo, "Members")
        if not lights:
            raise SequenceError("Add at least one light to the group.")
        area_id = item.get("area_id")
        if area_id is not None and area_id not in topo.areas:
            raise SequenceError("That room no longer exists.")
        return {"lights": lights, "area_id": area_id}

    def _clean_room_groups(self, item, topo):
        areas = item.get("areas")
        if not isinstance(areas, list) or not areas:
            raise SequenceError("Add at least one room to the group.")
        unknown = [a for a in areas if a not in topo.areas]
        if unknown:
            raise SequenceError("A room in the group no longer exists.")
        return {"areas": list(dict.fromkeys(areas))}

    def _clean_group_sequences(self, item, topo):
        group_id, sequence_id = item.get("group_id"), item.get("light_sequence")
        if group_id not in self.data["light_groups"]:
            raise SequenceError("Pick a light group.")
        if sequence_id not in self.data["light_sequences"]:
            raise SequenceError("Pick a light sequence.")
        mode = item.get("mode", "sync")
        if mode not in ("sync", "stagger"):
            raise SequenceError("Play members in sync or staggered.")
        offset = float(_number(item.get("offset", 0), "Offset", 0, 3600)) if mode == "stagger" else 0.0
        return {"group_id": group_id, "light_sequence": sequence_id, "mode": mode, "offset": offset}

    def _clean_room_sequences(self, item, topo):
        area_id = item.get("area_id")
        if area_id not in topo.areas:
            raise SequenceError("Pick a room.")
        assignments = item.get("assignments")
        if not isinstance(assignments, dict):
            raise SequenceError("Assignments are not valid.")
        clean = {}
        for key, sequence_id in assignments.items():
            if not sequence_id:
                continue
            kind, _, target = str(key).partition(":")
            if kind == "light":
                if topo.light_areas.get(target, "\0") != area_id:
                    raise SequenceError(f"{target} is not in this room.")
                if sequence_id not in self.light_sequences_for(target):
                    raise SequenceError(f"That light sequence can't play on {target}.")
            elif kind == "group":
                group = self.data["light_groups"].get(target)
                if group is None or group.get("area_id") != area_id:
                    raise SequenceError("That light group is not in this room.")
                sequence = self.data["group_sequences"].get(sequence_id)
                if sequence is None or sequence["group_id"] != target:
                    raise SequenceError(f"Pick one of {group['name']}'s sequences.")
            else:
                raise SequenceError(f"Unknown assignment {key!r}.")
            clean[key] = sequence_id
        if not clean:
            raise SequenceError("Assign a sequence to at least one light or group.")
        return {"area_id": area_id, "assignments": clean}

    def _room_picks(self, rooms, allowed_areas):
        if not isinstance(rooms, dict):
            raise SequenceError("Room choices are not valid.")
        clean = {}
        for area_id, sequence_id in rooms.items():
            if not sequence_id:
                continue
            if area_id not in allowed_areas:
                raise SequenceError("A room is not part of this group.")
            sequence = self.data["room_sequences"].get(sequence_id)
            if sequence is None or sequence["area_id"] != area_id:
                raise SequenceError("Pick one of that room's own sequences.")
            clean[area_id] = sequence_id
        return clean

    def _clean_room_group_sequences(self, item, topo):
        key = item.get("room_group")
        areas = self.room_group_areas(key, topo)
        rooms = self._room_picks(item.get("rooms"), set(areas))
        if not rooms:
            raise SequenceError("Pick a sequence for at least one room.")
        return {"room_group": key, "rooms": rooms}

    def _clean_house_sequences(self, item, topo):
        parts = item.get("parts")
        if not isinstance(parts, dict):
            raise SequenceError("Choices are not valid.")
        groups = self.room_groups(topo)
        clean = {}
        for key, sequence_id in parts.items():
            if not sequence_id:
                continue
            kind, _, target = str(key).partition(":")
            if kind == "room_group":
                sequence = self.data["room_group_sequences"].get(sequence_id)
                if target not in groups or sequence is None or sequence["room_group"] != target:
                    raise SequenceError("Pick one of that room group's own sequences.")
            elif kind == "room":
                clean.update({f"room:{a}": s for a, s in self._room_picks({target: sequence_id}, topo.areas).items()})
                continue
            else:
                raise SequenceError(f"Unknown choice {key!r}.")
            clean[key] = sequence_id
        if not clean:
            raise SequenceError("Pick at least one room group or room sequence.")
        return {"parts": clean}

    # ---- changes -------------------------------------------------------------------------
    def save(self, collection, item, topo):
        clean = self.clean(collection, item, topo)
        self.data[collection][clean["id"]] = clean
        return clean

    def references(self, collection, item_id):
        """Names of items that use this one (so it can't be deleted yet)."""
        d = self.data
        if collection == "light_sequences":
            used = [g["name"] for g in d["group_sequences"].values() if g["light_sequence"] == item_id]
            used += [r["name"] for r in d["room_sequences"].values() if item_id in r["assignments"].values()]
        elif collection == "light_groups":
            used = [g["name"] for g in d["group_sequences"].values() if g["group_id"] == item_id]
            used += [r["name"] for r in d["room_sequences"].values() if f"group:{item_id}" in r["assignments"]]
        elif collection == "group_sequences":
            used = [r["name"] for r in d["room_sequences"].values() if item_id in r["assignments"].values()]
        elif collection == "room_sequences":
            used = [g["name"] for g in d["room_group_sequences"].values() if item_id in g["rooms"].values()]
            used += [h["name"] for h in d["house_sequences"].values() if item_id in h["parts"].values()]
        elif collection == "room_groups":
            used = [g["name"] for g in d["room_group_sequences"].values() if g["room_group"] == item_id]
            used += [h["name"] for h in d["house_sequences"].values() if f"room_group:{item_id}" in h["parts"]]
        elif collection == "room_group_sequences":
            used = [h["name"] for h in d["house_sequences"].values() if item_id in h["parts"].values()]
        else:
            used = []
        return sorted(set(used))

    def delete(self, collection, item_id):
        if collection not in COLLECTIONS or item_id not in self.data[collection]:
            raise SequenceError("That item no longer exists.")
        if used := self.references(collection, item_id):
            raise SequenceError(f"Still used by: {', '.join(used)}. Change those first.")
        del self.data[collection][item_id]

    # ---- resolution ----------------------------------------------------------------------
    def resolve(self, sequence_id, topo, entity_ids=None):
        """What starting `sequence_id` does: {"level", "target", "name", "plan"}.

        `entity_ids` picks the lights for a light sequence (default: its paired lights)."""
        collection, item = self.find(sequence_id)
        level = SEQUENCES[collection]
        if level == "light":
            lights = list(entity_ids or item["lights"])
            if not lights:
                raise SequenceError("Choose the lights to play it on.")
            plan = {e: (item, 0.0) for e in lights}
            target = lights[0] if len(lights) == 1 else ",".join(sorted(lights))
        elif level == "group":
            plan, target = self._group_plan(item), item["group_id"]
        elif level == "room":
            plan, target = self._room_plan(item), item["area_id"]
        elif level == "room_group":
            plan, target = self._room_group_plan(item), item["room_group"]
        else:
            plan, target = self._house_plan(item), HOUSE
        if not plan:
            raise SequenceError("It has no lights to play on.")
        return {"level": level, "target": target, "name": item["name"], "sequence_id": sequence_id, "plan": plan}

    def _group_plan(self, item):
        group = self.data["light_groups"].get(item["group_id"])
        sequence = self.data["light_sequences"].get(item["light_sequence"])
        if group is None or sequence is None:
            return {}
        step = item["offset"] if item["mode"] == "stagger" else 0.0
        return {e: (sequence, i * step) for i, e in enumerate(group["lights"])}

    def _room_plan(self, item):
        plan, lights = {}, {}
        for key, sequence_id in item["assignments"].items():
            kind, _, target = key.partition(":")
            if kind == "group" and (sequence := self.data["group_sequences"].get(sequence_id)):
                plan.update(self._group_plan(sequence))
            elif kind == "light" and (sequence := self.data["light_sequences"].get(sequence_id)):
                lights[target] = (sequence, 0.0)
        plan.update(lights)  # A light's own choice beats its group's.
        return plan

    def _room_group_plan(self, item):
        plan = {}
        for sequence_id in item["rooms"].values():
            if room := self.data["room_sequences"].get(sequence_id):
                plan.update(self._room_plan(room))
        return plan

    def _house_plan(self, item):
        plan, rooms = {}, {}
        for key, sequence_id in item["parts"].items():
            if key.startswith("room_group:") and (seq := self.data["room_group_sequences"].get(sequence_id)):
                plan.update(self._room_group_plan(seq))
            elif key.startswith("room:") and (seq := self.data["room_sequences"].get(sequence_id)):
                rooms.update(self._room_plan(seq))
        plan.update(rooms)  # A room's own choice beats its room group's.
        return plan

    def covers(self, sequence_id, entity_id, topo):
        try:
            return entity_id in self.resolve(sequence_id, topo)["plan"]
        except SequenceError:
            return False

    def for_light(self, entity_id, topo):
        """What the light's popup offers: each level and target that has sequences covering
        this light, as [{"level", "target", "name", "sequences": [{"id", "name"}]}]."""
        d, out = self.data, []

        def add(level, target, name, ids):
            rows = [{"id": i, "name": d[collection][i]["name"]}
                    for collection in SEQUENCES for i in ids
                    if i in d[collection] and not d[collection][i].get("system")]
            if rows:
                out.append({"level": level, "target": target, "name": name,
                            "sequences": sorted(rows, key=lambda r: r["name"].lower())})

        add("light", entity_id, topo.names.get(entity_id, entity_id), self.light_sequences_for(entity_id))
        for gid, group in sorted(d["light_groups"].items(), key=lambda g: g[1]["name"].lower()):
            if entity_id in group["lights"]:
                add("group", gid, group["name"], [s for s, v in d["group_sequences"].items() if v["group_id"] == gid])
        area_id = topo.light_areas.get(entity_id)
        if area_id:
            add("room", area_id, topo.areas.get(area_id, {}).get("name", area_id),
                [s for s, v in d["room_sequences"].items() if v["area_id"] == area_id and self.covers(s, entity_id, topo)])
            for key, group in sorted(self.room_groups(topo).items(), key=lambda g: g[1]["name"].lower()):
                if area_id in group["areas"]:
                    add("room_group", key, group["name"],
                        [s for s, v in d["room_group_sequences"].items()
                         if v["room_group"] == key and self.covers(s, entity_id, topo)])
        add("house", HOUSE, "House", [s for s in d["house_sequences"] if self.covers(s, entity_id, topo)])
        return out

    def targets(self, topo):
        """Targets that get an "active sequence" entity: (level, target, name, [sequence ids]).
        House always; room groups, rooms and light groups with sequences; paired lights.
        System sequences are left out: they are for actions and automations."""
        d = {c: {k: v for k, v in items.items() if not v.get("system")} if c in SEQUENCES else items
             for c, items in self.data.items()}
        rows = [("house", HOUSE, "House", sorted(d["house_sequences"]))]
        for key, group in self.room_groups(topo).items():
            ids = sorted(s for s, v in d["room_group_sequences"].items() if v["room_group"] == key)
            if ids:
                rows.append(("room_group", key, group["name"], ids))
        for area_id, area in topo.areas.items():
            ids = sorted(s for s, v in d["room_sequences"].items() if v["area_id"] == area_id)
            if ids:
                rows.append(("room", area_id, area.get("name") or area_id, ids))
        for gid, group in d["light_groups"].items():
            ids = sorted(s for s, v in d["group_sequences"].items() if v["group_id"] == gid)
            if ids:
                rows.append(("group", gid, group["name"], ids))
        paired = sorted({e for s in d["light_sequences"].values() for e in s["lights"]})
        for entity_id in paired:
            ids = sorted(s for s, v in d["light_sequences"].items() if entity_id in v["lights"])
            rows.append(("light", entity_id, topo.names.get(entity_id, entity_id), ids))
        return rows
