"""Effects and sequences, and how a sequence resolves to a per-light plan.

No Home Assistant imports: the integration passes a `Topology` (lights, areas, floors) built
from HA's registries, so these rules are tested without HA.

- An effect is what a light does (Flow, Colour loop, Breathe, Candle, ...). It isn't tied to
  any lights; it plays on whichever lights it is started on.
- A sequence is where effects play: a list of parts. Each part plays one effect on some
  lights, rooms (HA areas), floors or the whole house, together or one light after another
  (light i starts i × offset seconds later, for chases). A part can instead play another
  sequence.

A plan maps entity_id → (effect, start offset). Where two parts of one sequence cover the same
light, the more specific choice wins: a light over a room, a room over a floor, a floor over
the house. On a tie, the later part wins.
"""
from dataclasses import dataclass, field
import colorsys
import logging
import math
import re
import uuid

COLLECTIONS = ("effects", "sequences")
MAX_PARTS = 50
MODES = ("hs", "rgb", "color_temp", "brightness", "off")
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
    """(service, data) for the light domain's turn_on / turn_off, without entity_id."""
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


def clean_effect(item):
    """Validate an effect's settings (everything but its id, name and system flag)."""
    effect = item.get("effect", "flow")
    if effect not in EFFECTS:
        raise SequenceError(f"Unknown effect {effect!r}.")
    clean = {"effect": effect, "loop": item.get("loop") is True, "on_finish": item.get("on_finish", "keep"),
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
        raise SequenceError(f"A looping effect must take at least {MIN_LOOP_SECONDS} seconds per round.")
    return clean


class Library:
    """All stored effects and sequences. `data` is what the Store saves."""

    def __init__(self, data=None):
        data = data if isinstance(data, dict) else {}
        self.data = {name: {k: v for k, v in (data.get(name) or {}).items() if isinstance(v, dict)}
                     for name in COLLECTIONS}

    # ---- lookups -------------------------------------------------------------------------
    def find(self, item_id):
        """(collection, item) for an effect or sequence id."""
        for collection in COLLECTIONS:
            if item_id in self.data[collection]:
                return collection, self.data[collection][item_id]
        raise SequenceError("That sequence no longer exists.")

    def lookup(self, ref):
        """An effect or sequence id from its id or, for actions written by hand, its name (any case)."""
        if any(ref in self.data[c] for c in COLLECTIONS):
            return ref
        wanted = str(ref).strip().lower()
        ids = [i for c in COLLECTIONS for i, s in self.data[c].items() if s["name"].lower() == wanted]
        if len(ids) > 1:
            raise SequenceError(f"Several effects or sequences are called “{ref}”. Use the ID shown in its editor.")
        if not ids:
            raise SequenceError(f"No effect or sequence has the ID or name “{ref}”.")
        return ids[0]

    def is_system(self, item_id):
        return any(self.data[c].get(item_id, {}).get("system") for c in COLLECTIONS)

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
        clean = {"id": item_id or new_id({"effects": "ef", "sequences": "sq"}[collection]),
                 "name": _name(item.get("name"))}
        if collection == "effects":
            clean.update(clean_effect(item))
        else:
            clean["parts"] = self._clean_parts(clean["id"], item.get("parts"), topo)
        # A system item is for actions and automations only: not in light popups or selects.
        clean["system"] = item.get("system") is True
        return clean

    def _clean_parts(self, sequence_id, parts, topo):
        if not isinstance(parts, list) or not parts:
            raise SequenceError("Add at least one part.")
        if len(parts) > MAX_PARTS:
            raise SequenceError(f"Use at most {MAX_PARTS} parts.")
        clean = []
        for i, part in enumerate(parts, 1):
            if not isinstance(part, dict):
                raise SequenceError(f"Part {i} is not valid.")
            if part.get("sequence"):
                other = part["sequence"]
                if other not in self.data["sequences"]:
                    raise SequenceError(f"Part {i}: pick a sequence.")
                if other == sequence_id or sequence_id in self._includes(other):
                    raise SequenceError(f"Part {i}: a sequence can't play itself.")
                clean.append({"sequence": other})
                continue
            if part.get("effect") not in self.data["effects"]:
                raise SequenceError(f"Part {i}: pick an effect.")
            lights = part.get("lights", [])
            if not isinstance(lights, list) or not all(isinstance(e, str) for e in lights):
                raise SequenceError(f"Part {i}: lights must be a list.")
            if unknown := [e for e in lights if e not in topo.light_areas]:
                raise SequenceError(f"Part {i}: unknown light {', '.join(unknown)}.")
            areas, floors = part.get("areas", []), part.get("floors", [])
            if not isinstance(areas, list) or any(a not in topo.areas for a in areas):
                raise SequenceError(f"Part {i}: a room no longer exists.")
            if not isinstance(floors, list) or any(f not in topo.floors for f in floors):
                raise SequenceError(f"Part {i}: a floor no longer exists.")
            house = part.get("house") is True
            if not (lights or areas or floors or house):
                raise SequenceError(f"Part {i}: choose where it plays.")
            mode = part.get("mode", "sync")
            if mode not in ("sync", "stagger"):
                raise SequenceError(f"Part {i}: play together or one after another.")
            offset = float(_number(part.get("offset", 0), f"Part {i}: time between lights", 0, 3600)) \
                if mode == "stagger" else 0.0
            clean.append({"effect": part["effect"], "lights": list(dict.fromkeys(lights)),
                          "areas": list(dict.fromkeys(areas)), "floors": list(dict.fromkeys(floors)),
                          "house": house, "mode": mode, "offset": offset})
        return clean

    def _includes(self, sequence_id, seen=None):
        """Every sequence that `sequence_id` plays, directly or through others."""
        seen = set() if seen is None else seen
        for part in self.data["sequences"].get(sequence_id, {}).get("parts", []):
            other = part.get("sequence")
            if other and other not in seen:
                seen.add(other)
                self._includes(other, seen)
        return seen

    # ---- changes -------------------------------------------------------------------------
    def save(self, collection, item, topo):
        clean = self.clean(collection, item, topo)
        self.data[collection][clean["id"]] = clean
        return clean

    def references(self, collection, item_id):
        """Names of sequences that use this item (so it can't be deleted yet)."""
        key = "effect" if collection == "effects" else "sequence"
        return sorted({s["name"] for s in self.data["sequences"].values()
                       if any(p.get(key) == item_id for p in s["parts"])})

    def delete(self, collection, item_id):
        if collection not in COLLECTIONS or item_id not in self.data[collection]:
            raise SequenceError("That item no longer exists.")
        if used := self.references(collection, item_id):
            raise SequenceError(f"Still used by: {', '.join(used)}. Change those first.")
        del self.data[collection][item_id]

    # ---- resolution ----------------------------------------------------------------------
    def part_lights(self, part, topo):
        """A part's lights in play order, each with how specific its choice was:
        listed lights first (0), then rooms (1), floors (2) and the whole house (3)."""
        out = {}

        def add(lights, rank):
            for e in lights:
                out.setdefault(e, rank)

        by_name = lambda e: (topo.names.get(e, e).lower(), e)  # noqa: E731
        add([e for e in part.get("lights", []) if e in topo.light_areas], 0)
        for area_id in part.get("areas", []):
            add(sorted(topo.lights_in(area_id), key=by_name), 1)
        for floor_id in part.get("floors", []):
            for area_id in topo.floor_areas(floor_id):
                add(sorted(topo.lights_in(area_id), key=by_name), 2)
        if part.get("house"):
            add(sorted(topo.light_areas, key=by_name), 3)
        return out

    def _plan(self, sequence, topo, seen):
        """{entity_id: (effect, offset, rank)}. Where parts overlap, the more specific choice
        wins (a light over a room, a room over a floor, a floor over the house); on a tie,
        the later part. A part that plays another sequence brings that sequence's choices."""
        plan = {}
        for part in sequence["parts"]:
            if other := part.get("sequence"):
                if other in seen or other not in self.data["sequences"]:
                    continue
                entries = self._plan(self.data["sequences"][other], topo, seen | {other})
            else:
                effect = self.data["effects"].get(part["effect"])
                if effect is None:
                    continue
                step = part["offset"] if part["mode"] == "stagger" else 0.0
                entries = {e: (effect, i * step, rank)
                           for i, (e, rank) in enumerate(self.part_lights(part, topo).items())}
            for e, entry in entries.items():
                if e not in plan or entry[2] <= plan[e][2]:
                    plan[e] = entry
        return plan

    def plan(self, sequence_id, topo):
        """{entity_id: (effect, offset)} for a sequence."""
        sequence = self.data["sequences"][sequence_id]
        return {e: (effect, offset) for e, (effect, offset, _) in self._plan(sequence, topo, {sequence_id}).items()}

    def _scope(self, sequence_id, topo, seen=None):
        """What a sequence names: (house, floors, areas, lights), through the sequences it plays."""
        seen = {sequence_id} if seen is None else seen
        house, floors, areas, lights = False, set(), set(), set()
        for part in self.data["sequences"].get(sequence_id, {}).get("parts", []):
            if other := part.get("sequence"):
                if other not in seen:
                    seen.add(other)
                    h, f, a, li = self._scope(other, topo, seen)
                    house, floors, areas, lights = house or h, floors | f, areas | a, lights | li
                continue
            house = house or part["house"]
            floors |= set(part["floors"])
            areas |= set(part["areas"])
            lights |= set(part["lights"])
        return house, floors, areas, lights

    def placement(self, sequence_id, topo):
        """Where a sequence belongs (level, target): the one light, room or floor it covers,
        else the house. Its select entity and its place in the panel follow from this."""
        house, floors, areas, lights = self._scope(sequence_id, topo)
        if house:
            return "house", HOUSE
        light_areas = {topo.light_areas.get(e) for e in lights}
        if not floors and not areas and len(lights) == 1:
            return "light", next(iter(lights))
        rooms = areas | light_areas
        if not floors and len(rooms) == 1 and None not in rooms:
            return "room", next(iter(rooms))
        room_floors = {topo.areas.get(a, {}).get("floor_id") for a in rooms}
        all_floors = floors | room_floors
        if len(all_floors) == 1 and None not in all_floors:
            return "floor", next(iter(all_floors))
        return "house", HOUSE

    def resolve(self, item_id, topo, entity_ids=None):
        """What starting an effect or sequence does: {"level", "target", "name", "sequence_id", "plan"}.

        An effect plays on `entity_ids`. A sequence plays on its own lights, or only on those of
        them in `entity_ids`."""
        collection, item = self.find(item_id)
        if collection == "effects":
            lights = list(dict.fromkeys(entity_ids or []))
            if not lights:
                raise SequenceError("Choose the lights to play it on.")
            plan = {e: (item, 0.0) for e in lights}
            level, target = "light", lights[0] if len(lights) == 1 else ",".join(sorted(lights))
        else:
            plan = self.plan(item_id, topo)
            if entity_ids:
                if outside := [e for e in entity_ids if e not in plan]:
                    raise SequenceError(f"“{item['name']}” doesn't play on {', '.join(outside)}.")
                plan = {e: plan[e] for e in entity_ids}
            level, target = self.placement(item_id, topo)
        if not plan:
            raise SequenceError("It has no lights to play on.")
        return {"level": level, "target": target, "name": item["name"], "sequence_id": item_id, "plan": plan}

    def for_light(self, entity_id, topo):
        """What the light's popup offers: the sequences covering this light, by where they
        belong, then every effect, as [{"level", "target", "name", "sequences": [{"id", "name"}]}]."""
        names = {"light": topo.names.get(entity_id, entity_id), "house": "House"}
        groups = {}
        for sid, s in self.data["sequences"].items():
            if s.get("system") or entity_id not in self.plan(sid, topo):
                continue
            level, target = self.placement(sid, topo)
            groups.setdefault((level, target), []).append({"id": sid, "name": s["name"]})
        out = []
        for level in ("light", "room", "floor", "house"):
            for (lv, target), rows in sorted(groups.items(), key=lambda g: g[0][1]):
                if lv != level:
                    continue
                name = names.get(level) or (topo.areas if level == "room" else topo.floors).get(target, {}).get("name", target)
                out.append({"level": level, "target": target, "name": name,
                            "sequences": sorted(rows, key=lambda r: r["name"].lower())})
        effects = [{"id": i, "name": e["name"]} for i, e in self.data["effects"].items() if not e.get("system")]
        if effects:
            out.append({"level": "effect", "target": entity_id, "name": "Effects",
                        "sequences": sorted(effects, key=lambda r: r["name"].lower())})
        return out

    def targets(self, topo):
        """Places that get an "active sequence" entity: (level, target, name, [sequence ids]).
        The house always; each floor, room and light that has sequences belonging to it.
        System sequences are left out: they are for actions and automations."""
        rows = {("house", HOUSE): []}
        for sid, s in sorted(self.data["sequences"].items(), key=lambda i: (i[1]["name"].lower(), i[0])):
            if not s.get("system"):
                rows.setdefault(self.placement(sid, topo), []).append(sid)
        out = []
        for (level, target), ids in rows.items():
            name = {"house": "House", "light": topo.names.get(target, target),
                    "room": topo.areas.get(target, {}).get("name") or target,
                    "floor": topo.floors.get(target, {}).get("name") or target}[level]
            out.append((level, target, name, ids))
        return out


# ---- migration from the five-level store (version 1) ---------------------------------------
def migrate_v1(old):
    """Turn the old store (light, light group, room, room group and house sequences, light
    groups and room groups) into effects and sequences. Every old ID keeps working:
    - a light sequence becomes an effect with the same ID; if it had paired lights, the ID goes
      to a new sequence that plays the effect on them, and the effect gets a new ID;
    - a light group sequence becomes a sequence with one part: the group's lights, in order;
    - a room sequence gets one part per choice (groups first, so a light's own choice wins);
    - a room group (or floor) sequence and a house sequence play the room and room group
      sequences they picked (room groups first, so a room's own choice wins).
    Light groups and room groups are copied into the parts that used them."""
    old = old if isinstance(old, dict) else {}
    get = lambda name: {k: v for k, v in (old.get(name) or {}).items() if isinstance(v, dict)}  # noqa: E731
    light_seqs, groups = get("light_sequences"), get("light_groups")
    group_seqs, room_seqs = get("group_sequences"), get("room_sequences")
    rg_seqs, house_seqs = get("room_group_sequences"), get("house_sequences")
    effects, sequences, effect_of = {}, {}, {}
    keep = ("effect", "loop", "on_finish", "steps", "params")

    for sid, s in light_seqs.items():
        paired = list(s.get("lights") or [])
        eid = new_id("ef") if paired else sid
        effects[eid] = {"id": eid, "name": s.get("name", sid), **{k: s[k] for k in keep if k in s},
                        "system": s.get("system") is True}
        effect_of[sid] = eid
        if paired:
            sequences[sid] = {"id": sid, "name": s.get("name", sid), "system": s.get("system") is True,
                              "parts": [_part(eid, lights=paired)]}

    def group_part(gs):
        group = groups.get(gs.get("group_id"))
        effect = effect_of.get(gs.get("light_sequence"))
        if group is None or effect is None:
            return None
        return _part(effect, lights=list(group.get("lights") or []), mode=gs.get("mode", "sync"),
                     offset=gs.get("offset", 0.0))

    for sid, gs in group_seqs.items():
        if part := group_part(gs):
            sequences[sid] = {"id": sid, "name": gs.get("name", sid), "system": gs.get("system") is True,
                              "parts": [part]}

    for sid, rs in room_seqs.items():
        group_parts, light_parts = [], []
        for key, choice in (rs.get("assignments") or {}).items():
            kind, _, target = str(key).partition(":")
            if kind == "group" and (gs := group_seqs.get(choice)) and (part := group_part(gs)):
                group_parts.append(part)
            elif kind == "light" and choice in effect_of:
                light_parts.append(_part(effect_of[choice], lights=[target]))
        if group_parts or light_parts:
            sequences[sid] = {"id": sid, "name": rs.get("name", sid), "system": rs.get("system") is True,
                              "parts": group_parts + light_parts}

    for sid, rgs in rg_seqs.items():
        parts = [{"sequence": r} for r in (rgs.get("rooms") or {}).values() if r in sequences]
        if parts:
            sequences[sid] = {"id": sid, "name": rgs.get("name", sid), "system": rgs.get("system") is True,
                              "parts": parts}

    for sid, hs in house_seqs.items():
        picks = hs.get("parts") or {}
        ordered = [v for k, v in picks.items() if str(k).startswith("room_group:")] + \
                  [v for k, v in picks.items() if str(k).startswith("room:")]
        parts = [{"sequence": r} for r in ordered if r in sequences]
        if parts:
            sequences[sid] = {"id": sid, "name": hs.get("name", sid), "system": hs.get("system") is True,
                              "parts": parts}
    return {"effects": effects, "sequences": sequences}


def _part(effect, lights=(), mode="sync", offset=0.0):
    mode = mode if mode in ("sync", "stagger") else "sync"
    return {"effect": effect, "lights": list(lights), "areas": [], "floors": [], "house": False,
            "mode": mode, "offset": float(offset or 0.0) if mode == "stagger" else 0.0}


# ---- floor plans -----------------------------------------------------------------------------
# Where lights sit on each floor's plan, for the panel's floor plan picker. Positions are
# percentages of the plan's width and height; the picture is optional.
MAX_PLANS = 50
MAX_POSITIONS = 1000
ENTITY_ID = re.compile(r"^[a-z0-9_]+\.[a-z0-9_]+$")
# Same-origin paths only: one leading "/", not "//host" or "/\host" (browsers read both as another host).
# No backslashes and no ASCII control characters anywhere: browsers drop tab, newline and CR from URLs,
# so "/<tab>/host" would become "//host".
LOCAL_PATH = re.compile(r"/(?![/\\])[^\x00-\x1f\x7f\\]*")
_CONTROL = re.compile(r"[\x00-\x1f\x7f]")
_LOGGER = logging.getLogger(__name__)


def clean_layout(data, drop_bad_images=False):
    """{"plans": {key: {"image": url or None, "positions": {entity_id: [x, y]}}}}, checked.

    A plan's key is a floor id, or "house" / "other" for lights without a floor.

    With drop_bad_images (used for stored layouts) a picture that isn't a local path is dropped
    with a warning instead of failing the whole layout."""
    if not isinstance(data, dict):
        raise SequenceError("A layout must be an object.")
    plans = data.get("plans") or {}
    if not isinstance(plans, dict) or len(plans) > MAX_PLANS:
        raise SequenceError(f"A layout has at most {MAX_PLANS} floor plans.")
    out = {}
    for key, plan in plans.items():
        if not isinstance(key, str) or not 0 < len(key) <= 100 or not isinstance(plan, dict):
            raise SequenceError("Each floor plan needs a floor.")
        image = plan.get("image") or None
        if image is not None:
            if not isinstance(image, str) or len(image) > 1000 or _CONTROL.search(image) or not LOCAL_PATH.fullmatch(image.strip()):
                if not drop_bad_images:
                    raise SequenceError("The floor plan picture must be a local path starting with a single /, with no backslashes or control characters, such as /local/floorplan.png.")
                _LOGGER.warning("Light Sequencer: dropped the picture of floor plan %r; only local paths starting with / are allowed", key)
                image = None
            else:
                image = image.strip()
        positions = plan.get("positions") or {}
        if not isinstance(positions, dict) or len(positions) > MAX_POSITIONS:
            raise SequenceError(f"A floor plan holds at most {MAX_POSITIONS} lights.")
        clean = {}
        for entity_id, at in positions.items():
            if not isinstance(entity_id, str) or not ENTITY_ID.match(entity_id):
                raise SequenceError(f"Not an entity: {entity_id}.")
            if not isinstance(at, (list, tuple)) or len(at) != 2:
                raise SequenceError(f"{entity_id}: a position is [x, y].")
            clean[entity_id] = [round(_number(v, "A position", 0, 100), 2) for v in at]
        out[key] = {"image": image, "positions": clean}
    return {"plans": out}
