// The Play tab's floor plan: each floor drawn as a plan with its lights where they are, to pick
// lights by tapping them or dragging a box around several, then set them (on/off, brightness,
// white, colour), play an effect on them, or start a scene. A room chip zooms into one room.
//
// With no picture, a floor's rooms are drawn as boxes from Home Assistant's areas and the
// lights are spread inside them. An admin can add a picture of the real floor plan and drag
// each light to its place (Arrange); positions are percentages of the plan, saved on the server.
//
// Written for Light Sequencer; the idea (a 2D picker with box select) comes from
// hass-spatial-lights-card (MIT), but no code is taken from it.
import {
  el, mdi, card, button as kitButton, iconButton as kitIconButton, textField, pictureUpload, colorWheel, colorDialog,
  slider as kitSlider, hasHa, kelvin2rgb,
} from './ha-panel-kit-0.5.6/index.js';

const P = {
  bulb: 'M12,2A7,7 0 0,0 5,9C5,11.38 6.19,13.47 8,14.74V17A1,1 0 0,0 9,18H15A1,1 0 0,0 16,17V14.74C17.81,13.47 19,11.38 19,9A7,7 0 0,0 12,2M9,21A1,1 0 0,0 10,22H14A1,1 0 0,0 15,21V20H9V21Z',
  power: 'M16.56,5.44L15.11,6.89C16.84,7.94 18,9.83 18,12A6,6 0 0,1 12,18A6,6 0 0,1 6,12C6,9.83 7.16,7.94 8.88,6.88L7.44,5.44C5.36,6.88 4,9.28 4,12A8,8 0 0,0 12,20A8,8 0 0,0 20,12C20,9.28 18.64,6.88 16.56,5.44M13,3H11V13H13',
  scene: 'M17.5,12A1.5,1.5 0 0,1 16,10.5A1.5,1.5 0 0,1 17.5,9A1.5,1.5 0 0,1 19,10.5A1.5,1.5 0 0,1 17.5,12M14.5,8A1.5,1.5 0 0,1 13,6.5A1.5,1.5 0 0,1 14.5,5A1.5,1.5 0 0,1 16,6.5A1.5,1.5 0 0,1 14.5,8M9.5,8A1.5,1.5 0 0,1 8,6.5A1.5,1.5 0 0,1 9.5,5A1.5,1.5 0 0,1 11,6.5A1.5,1.5 0 0,1 9.5,8M6.5,12A1.5,1.5 0 0,1 5,10.5A1.5,1.5 0 0,1 6.5,9A1.5,1.5 0 0,1 8,10.5A1.5,1.5 0 0,1 6.5,12M12,3A9,9 0 0,0 3,12A9,9 0 0,0 12,21A1.5,1.5 0 0,0 13.5,19.5C13.5,19.11 13.35,18.76 13.11,18.5C12.88,18.23 12.73,17.88 12.73,17.5A1.5,1.5 0 0,1 14.23,16H16A5,5 0 0,0 21,11C21,6.58 16.97,3 12,3Z',
  play: 'M8,5.14V19.14L19,12.14L8,5.14Z',
  stop: 'M18,18H6V6H18V18Z',
  white: 'M15 13V5A3 3 0 0 0 9 5V13A5 5 0 1 0 15 13M12 4A1 1 0 0 1 13 5V8H11V5A1 1 0 0 1 12 4Z',
  arrange: 'M13,6V11H18V7.75L22.25,12L18,16.25V13H13V18H16.25L12,22.25L7.75,18H11V13H6V16.25L1.75,12L6,7.75V11H11V6H7.75L12,1.75L16.25,6H13Z',
  all: 'M9,9H15V15H9M7,17H17V7H7M15,5H17V3H15M15,21H17V19H15M19,17H21V15H19M19,9H21V7H19M19,21A2,2 0 0,0 21,19H19M19,13H21V11H19M11,21H13V19H11M9,3H7V5H9M3,17H5V15H3M5,21V19H3A2,2 0 0,0 5,21M19,3V5H21A2,2 0 0,0 19,3M13,3H11V5H13M3,9H5V7H3M7,21H9V19H7M3,13H5V11H3M3,5H5V3A2,2 0 0,0 3,5Z',
  clear: 'M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z',
  floor: 'M16,3H8V5H16V3M16,7H8V9H16V7M3,11V21H21V11H3M19,19H5V13H19V19Z',
  room: 'M12,3L2,12H5V20H19V12H22L12,3M12,8.75A2.25,2.25 0 0,1 14.25,11A2.25,2.25 0 0,1 12,13.25A2.25,2.25 0 0,1 9.75,11A2.25,2.25 0 0,1 12,8.75Z',
};
// Quick picks under the wheel: colours [name, hue], then whites [name, kelvin].
const COLOURS = [['Red', 0], ['Orange', 30], ['Yellow', 55], ['Green', 120], ['Cyan', 180], ['Blue', 230], ['Purple', 275], ['Pink', 320]];
const WHITES = [['Warm white', 2700], ['Neutral white', 4000], ['Cool white', 6500]];
const NO_ROOM = '_none';
const TAP = 6; // px a pointer may move and still count as a tap
const HOLD = 500; // ms: a long press on a light opens its own controls

export const planCss = `
.fp{margin-bottom:16px;container-type:inline-size}
.fp-main{display:grid;grid-template-columns:minmax(0,1fr);align-items:start}
@container (min-width: 880px){
  .fp-main{grid-template-columns:minmax(0,1fr) 380px}
  .fp-main > .fp-side{border-left:1px solid var(--divider-color,rgba(127,127,127,.2));margin-top:8px}
  .fp-side > .fp-row:first-of-type{border-top:0}
  .fp-wrap{padding-bottom:12px}
}
.fp-card > .hpk-card-body{padding:0}
.fp-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:12px 12px 0}
.fp-chips{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;flex:1;min-width:0;padding:2px}
.fp-chips::-webkit-scrollbar{display:none}
.fp-chip{font:inherit;font-size:13px;font-weight:500;flex:none;display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:0 12px;
  border-radius:16px;cursor:pointer;border:1px solid var(--divider-color,rgba(127,127,127,.3));background:none;color:var(--primary-text-color)}
.fp-chip svg{width:16px;height:16px;fill:currentColor}
.fp-chip[aria-pressed="true"]{background:var(--primary-color);border-color:var(--primary-color);color:var(--text-primary-color,#fff)}
.fp-chip:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
.fp-floors .fp-chip{font-size:14px}
.fp-wrap{padding:8px 12px 0}
.fp-view{position:relative;overflow:hidden;margin:0 auto;border-radius:12px;touch-action:none;user-select:none;-webkit-user-select:none;
  background:var(--secondary-background-color,#1f1f1f);max-width:100%;cursor:crosshair}
.fp-stage{position:absolute;transition:left .25s ease,top .25s ease,width .25s ease,height .25s ease}
.fp-image{position:absolute;inset:0;width:100%;height:100%;object-fit:fill;pointer-events:none;opacity:.9}
.fp-roombox{position:absolute;border:1.5px solid var(--divider-color,rgba(127,127,127,.35));border-radius:8px;
  background:var(--card-background-color,rgba(0,0,0,.1))}
.fp-roomname{position:absolute;top:6px;left:8px;right:8px;font-size:12px;font-weight:500;color:var(--secondary-text-color);
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap;pointer-events:none}
.fp-glow{position:absolute;width:120px;height:120px;margin:-60px 0 0 -60px;border-radius:50%;pointer-events:none;opacity:0;
  transition:opacity .3s,background .3s}
.fp-dot{position:absolute;width:36px;height:36px;margin:-18px 0 0 -18px;border-radius:50%;display:grid;place-items:center;cursor:pointer;
  background:var(--card-background-color,#2b2b2b);color:var(--secondary-text-color);border:1px solid var(--divider-color,rgba(127,127,127,.4));
  box-shadow:0 1px 3px rgba(0,0,0,.3);transition:transform .12s,box-shadow .12s,background .3s}
.fp-dot svg{width:20px;height:20px;fill:currentColor;pointer-events:none}
.fp-dot.on{color:rgba(0,0,0,.65);border-color:transparent}
.fp-dot.off-line{opacity:.45}
.fp-dot[aria-pressed="true"]{box-shadow:0 0 0 3px var(--card-background-color,#000),0 0 0 6px var(--primary-color);transform:scale(1.08)}
.fp-dot:focus-visible{outline:2px solid var(--primary-color);outline-offset:4px}
.fp-dot .fp-name{position:absolute;top:40px;left:50%;transform:translateX(-50%);font-size:11px;font-weight:500;white-space:nowrap;
  max-width:110px;overflow:hidden;text-overflow:ellipsis;color:var(--primary-text-color);pointer-events:none;
  padding:0 4px;border-radius:4px;background:var(--card-background-color,rgba(0,0,0,.4))}
.fp-arrange .fp-dot{cursor:grab}
.fp-arrange .fp-view{cursor:default;outline:2px dashed var(--primary-color);outline-offset:-2px}
.fp-box{position:absolute;border:1.5px solid var(--primary-color);border-radius:4px;pointer-events:none;
  background:rgba(var(--rgb-primary-color,3,169,244),.15)}
.fp-hint{font-size:12px;color:var(--secondary-text-color);padding:6px 2px 0;min-height:20px}
.fp-controls{display:grid;grid-template-columns:132px minmax(0,1fr);gap:12px 16px;align-items:center;padding:12px}
.fp-controls > .fp-line{grid-column:1 / -1}
.fp-controls[aria-disabled="true"] > :not(.fp-sel){opacity:.4;pointer-events:none}
.fp-wheel{position:relative;width:132px;height:132px}
.fp-wheel > *{width:132px;height:132px;max-width:none}
.fp-line{display:flex;align-items:center;gap:8px;min-width:0}
.fp-line > .fp-slider{flex:1;min-width:0}
.fp-slider ha-control-slider{display:block;height:40px;--control-slider-thickness:40px;--control-slider-border-radius:12px}
.fp-power{flex:none;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;cursor:pointer;
  border:1px solid var(--divider-color,rgba(127,127,127,.3));background:none;color:var(--secondary-text-color)}
.fp-power svg{width:22px;height:22px;fill:currentColor}
.fp-power[aria-pressed="true"]{background:var(--primary-color);border-color:var(--primary-color);color:var(--text-primary-color,#fff)}
.fp-power:focus-visible,.fp-pick:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
.fp-value{flex:none;width:48px;text-align:right;font-size:12px;color:var(--secondary-text-color);font-variant-numeric:tabular-nums}
.fp-picks{display:flex;flex-wrap:wrap;gap:10px;align-content:center}
.fp-pick{width:28px;height:28px;border-radius:50%;padding:0;cursor:pointer;border:2px solid var(--card-background-color,#fff);
  box-shadow:0 0 0 1px var(--divider-color,rgba(127,127,127,.5))}
.fp-sel{grid-column:1 / -1;display:flex;align-items:center;gap:4px;min-height:40px;font-size:14px}
.fp-sel .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fp-sel .t b{font-weight:500}
.fp-row{padding:4px 12px 12px;border-top:1px solid var(--divider-color,rgba(127,127,127,.2))}
.fp-row h3{margin:10px 0 8px}
.fp-row .chips{display:flex;flex-wrap:wrap;gap:8px}
.fp-row .hint{font-size:13px;color:var(--secondary-text-color)}
.fp-arrangebar{display:flex;flex-direction:column;gap:12px;padding:12px;border-top:1px solid var(--divider-color,rgba(127,127,127,.2))}
.fp-arrangebar .btns{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end}
.fp-arrangebar ha-picture-upload{display:block}
@media (max-width: 600px){
  .fp-head{padding:8px 8px 0}
  .fp-wrap{padding:6px 8px 0}
  .fp-controls{grid-template-columns:104px minmax(0,1fr);gap:10px 12px;padding:10px 8px}
  .fp-wheel,.fp-wheel > *{width:104px;height:104px}
  .fp-dot{width:32px;height:32px;margin:-16px 0 0 -16px}
  .fp-dot svg{width:18px;height:18px}
  .fp-dot .fp-name{top:35px}
  .fp-row{padding:2px 8px 10px}
  .fp-arrangebar{padding:12px 8px}
}`;

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const round2 = x => Math.round(x * 100) / 100;
const hex = c => '#' + c.map(x => Math.round(x).toString(16).padStart(2, '0')).join('');
const avg = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

function chip(label, pressed, onclick, path) {
  return el('button', {class: 'fp-chip', type: 'button', 'aria-pressed': pressed ? 'true' : 'false', onclick},
    path ? mdi(path) : null, label);
}

// Rooms in a grid, as boxes in percent of the plan: [x, y, w, h]. Returns the boxes and the
// plan's width / height ratio.
function roomGrid(count) {
  const cols = count <= 1 ? 1 : count <= 4 ? 2 : count <= 9 ? 3 : 4;
  const rows = Math.max(1, Math.ceil(count / cols));
  const gap = 1.2;
  const boxes = Array.from({length: count}, (_, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const span = i === count - 1 ? cols - c : 1; // the last room fills the rest of its row
    return [c * 100 / cols + gap, r * 100 / rows + gap * 1.5, span * 100 / cols - 2 * gap, 100 / rows - 3 * gap];
  });
  return {boxes, aspect: clamp((cols * 1.5) / rows, 1, 2.4)};
}

// Lights spread evenly inside a room box, under its name.
function spread(box, count, aspect) {
  const [x, y, w, h] = box;
  const top = Math.min(22, 18 * 100 / (h * 4));
  const inner = h * (1 - top / 100);
  const cols = Math.max(1, Math.ceil(Math.sqrt(count * (w * aspect) / inner)));
  const rows = Math.max(1, Math.ceil(count / cols));
  return Array.from({length: count}, (_, i) => [
    round2(x + w * ((i % cols) + 0.5) / cols),
    round2(y + h * top / 100 + inner * (Math.floor(i / cols) + 0.5) / rows)]);
}

export class FloorPlan {
  constructor(host) {
    this.host = host; // the panel: data, ws(), act(), toast(), moreInfo(), load(), askUser()
    this.key = null; // the floor plan shown
    this.room = null; // the room zoomed into, or null for the whole floor
    this.selected = new Set();
    this.arranging = false;
    this.draft = null; // {image, positions} while arranging
    this.aspects = {}; // picture url → width / height, once it has loaded
    this.node = el('div', {class: 'fp'});
    this._dots = new Map(); // entity_id → {dot, glow}
    this._busyUntil = 0;
  }

  get data() { return this.host.data; }
  get hass() { return this.host._hass; }

  // ---- what is on each floor ----------------------------------------------------------------
  // [{key, name, rooms: [{id, name, lights: [light]}]}], floors in level order, empty ones left out.
  plans() {
    const {areas, floors, lights} = this.data;
    const lightsIn = id => lights.filter(l => l.area_id === id);
    const room = a => ({id: a.id, name: a.name, lights: lightsIn(a.id)});
    const loose = lights.filter(l => !l.area_id || !areas.some(a => a.id === l.area_id));
    const looseRoom = loose.length ? [{id: NO_ROOM, name: 'No room', lights: loose}] : [];
    const out = [];
    if (floors.length) {
      for (const f of floors.slice().sort((a, b) => (a.level ?? 0) - (b.level ?? 0))) {
        out.push({key: f.id, name: f.name, rooms: areas.filter(a => a.floor_id === f.id).map(room)});
      }
      const rest = areas.filter(a => !a.floor_id || !floors.some(f => f.id === a.floor_id)).map(room);
      out.push({key: 'other', name: 'Other rooms', rooms: [...rest, ...looseRoom]});
    } else {
      out.push({key: 'house', name: 'Home', rooms: [...areas.map(room), ...looseRoom]});
    }
    for (const p of out) p.rooms = p.rooms.filter(r => r.lights.length);
    return out.filter(p => p.rooms.length);
  }

  saved(key) { return this.data.layout?.plans?.[key] || {image: null, positions: {}}; }

  // The plan as drawn: picture, ratio, room boxes, and where each light sits.
  geometry(plan) {
    const stored = this.arranging && this.draft ? this.draft : this.saved(plan.key);
    const grid = roomGrid(plan.rooms.length);
    const image = stored.image || null;
    const aspect = image ? (this.aspects[image] || 1.6) : grid.aspect;
    const at = new Map();
    const rooms = plan.rooms.map((r, i) => {
      const auto = spread(grid.boxes[i], r.lights.length, aspect);
      r.lights.forEach((l, j) => at.set(l.entity_id, stored.positions?.[l.entity_id] || auto[j]));
      return {...r, box: grid.boxes[i]};
    });
    // A room's view: its box, or with a picture the area around its lights.
    for (const r of rooms) {
      if (!image) { r.view = r.box; continue; }
      const xs = r.lights.map(l => at.get(l.entity_id)[0]);
      const ys = r.lights.map(l => at.get(l.entity_id)[1]);
      const pad = 10;
      let [x0, x1, y0, y1] = [Math.min(...xs) - pad, Math.max(...xs) + pad, Math.min(...ys) - pad, Math.max(...ys) + pad];
      const grow = (lo, hi, min) => { const d = Math.max(0, min - (hi - lo)) / 2; return [lo - d, hi + d]; };
      [x0, x1] = grow(x0, x1, 40);
      [y0, y1] = grow(y0, y1, 40);
      const fit = (lo, hi) => { const s = Math.max(0, -lo) - Math.max(0, hi - 100); return [clamp(lo + s, 0, 100), clamp(hi + s, 0, 100)]; };
      [x0, x1] = fit(x0, x1);
      [y0, y1] = fit(y0, y1);
      r.view = [x0, y0, x1 - x0, y1 - y0];
    }
    return {image, aspect, rooms, at};
  }

  // ---- drawing ------------------------------------------------------------------------------
  // Called on each panel render. Rebuilds only when not in the middle of a drag.
  render() {
    if (this._drag) { this._pending = true; return this.node; }
    this._pending = false;
    const plans = this.plans();
    if (!plans.length) { this.node.replaceChildren(); return this.node; }
    if (!plans.some(p => p.key === this.key)) { this.key = plans[0].key; this.room = null; }
    const plan = plans.find(p => p.key === this.key);
    if (this.room && !plan.rooms.some(r => r.id === this.room)) this.room = null;
    const known = new Set(this.data.lights.map(l => l.entity_id));
    for (const e of [...this.selected]) if (!known.has(e)) this.selected.delete(e);
    this.plan = plan;
    this.geo = this.geometry(plan);

    const head = el('div', {class: 'fp-head'},
      plans.length > 1 ? el('div', {class: 'fp-chips fp-floors', role: 'group', 'aria-label': 'Floor'},
        plans.map(p => chip(p.name, p.key === this.key, () => this.show(p.key, null), P.floor))) : null);
    const rooms = el('div', {class: 'fp-head'}, el('div', {class: 'fp-chips', role: 'group', 'aria-label': 'Room'},
      chip(plans.length > 1 ? 'Whole floor' : 'Everywhere', !this.room, () => this.show(this.key, null)),
      plan.rooms.map(r => chip(r.name, this.room === r.id, () => this.show(this.key, r.id), P.room))),
    this.host.canEdit && !this.arranging
      ? kitIconButton({path: P.arrange, label: 'Arrange lights on the plan', onClick: () => this.startArranging()}) : null);

    this.view = this.drawView();
    this.hint = el('div', {class: 'fp-hint', role: 'status'});
    const side = el('div', {class: 'fp-side'});
    const body = [head, rooms, el('div', {class: 'fp-main'}, el('div', {class: 'fp-wrap'}, this.view, this.hint), side)];
    if (this.arranging) side.append(this.arrangeBar());
    else {
      this.controls = el('div', {class: 'fp-controls', onpointerdown: () => this.touch()});
      this.effectsRow = el('div', {class: 'fp-row'});
      side.append(this.controls, this.effectsRow, this.scenesRow());
      this.drawControls();
      this.drawEffects();
    }
    this.node.replaceChildren(card({class: ['fp-card', this.arranging ? 'fp-arrange' : null]}, body));
    this.paint();
    this.sayHint();
    return this.node;
  }

  // A floor or room view: lights picked outside it are let go, so the controls only ever act
  // on lights you can see.
  show(key, room) {
    this.key = key;
    this.room = room;
    const plan = this.plans().find(p => p.key === key);
    const inView = new Set((plan?.rooms || []).filter(r => !room || r.id === room).flatMap(r => r.lights.map(l => l.entity_id)));
    for (const e of [...this.selected]) if (!inView.has(e)) this.selected.delete(e);
    this.render();
  }

  // The plan, cropped to the room shown: the stage is the whole floor, scaled and moved so the
  // room's box fills the view.
  drawView() {
    const {image, aspect, rooms, at} = this.geo;
    const zoom = this.room ? rooms.find(r => r.id === this.room) : null;
    const [vx, vy, vw, vh] = zoom ? zoom.view : [0, 0, 100, 100];
    const ratio = (vw * aspect) / vh;
    const stage = el('div', {class: 'fp-stage', style: {
      width: `${10000 / vw}%`, height: `${10000 / vh}%`, left: `${-vx * 100 / vw}%`, top: `${-vy * 100 / vh}%`}});
    if (image) {
      const img = el('img', {class: 'fp-image', src: image, alt: '', draggable: 'false'});
      img.addEventListener('load', () => {
        const r = img.naturalWidth / img.naturalHeight;
        if (r && Math.abs((this.aspects[image] || 0) - r) > 0.01) { this.aspects[image] = r; this.render(); }
      });
      stage.append(img);
    } else {
      for (const r of rooms) {
        const [x, y, w, h] = r.box;
        stage.append(el('div', {class: 'fp-roombox', style: {left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`}},
          el('div', {class: 'fp-roomname'}, r.name)));
      }
    }
    this._dots.clear();
    const shown = zoom ? zoom.lights : rooms.flatMap(r => r.lights);
    const glows = [];
    const dots = [];
    for (const l of shown) {
      const [x, y] = at.get(l.entity_id);
      const pos = {left: `${x}%`, top: `${y}%`};
      const glow = el('div', {class: 'fp-glow', style: pos});
      const dot = el('div', {class: 'fp-dot', role: 'button', tabindex: '0', style: pos, title: l.name,
        'aria-label': l.name, dataset: {entity: l.entity_id}}, mdi(P.bulb), zoom ? el('span', {class: 'fp-name'}, l.name) : null);
      dot.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.toggle(l.entity_id); }
      });
      dot.addEventListener('dblclick', () => { if (!this.arranging) this.host.moreInfo(l.entity_id); });
      glows.push(glow);
      dots.push(dot);
      this._dots.set(l.entity_id, {dot, glow});
    }
    stage.append(...glows, ...dots); // glows above the picture or room boxes, lights on top
    const view = el('div', {class: 'fp-view', role: 'group', 'aria-label': `Lights on the plan${zoom ? `: ${zoom.name}` : ''}`,
      style: {aspectRatio: `${ratio}`, width: `min(100%, calc(62vh * ${ratio}))`}}, stage);
    view.addEventListener('pointerdown', e => this.down(e));
    view.addEventListener('pointermove', e => this.move(e));
    view.addEventListener('pointerup', e => this.up(e));
    view.addEventListener('pointercancel', () => this.cancel());
    view.addEventListener('keydown', e => {
      if (e.key === 'Escape') { this.selected.clear(); this.changed(); }
      if (e.key === 'a' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.selectShown(); }
    });
    this.stage = stage;
    return view;
  }

  // Each light's colour and glow, from its state.
  paint() {
    const states = this.hass?.states || {};
    for (const [entityId, {dot, glow}] of this._dots) {
      const s = states[entityId];
      const on = s?.state === 'on';
      const rgb = s?.attributes?.rgb_color || (s?.attributes?.color_temp_kelvin ? kelvin2rgb(s.attributes.color_temp_kelvin) : [255, 200, 120]);
      const level = (s?.attributes?.brightness ?? 255) / 255;
      dot.classList.toggle('on', on);
      dot.classList.toggle('off-line', !s || s.state === 'unavailable');
      dot.style.background = on ? `rgb(${rgb.join(',')})` : '';
      glow.style.background = on ? `radial-gradient(circle, rgba(${rgb.join(',')},.55) 0%, rgba(${rgb.join(',')},0) 70%)` : '';
      glow.style.opacity = on ? String(0.35 + 0.65 * level) : '0';
      dot.setAttribute('aria-pressed', this.selected.has(entityId) ? 'true' : 'false');
      dot.title = `${s?.attributes?.friendly_name || entityId}${on ? ` · ${Math.round(level * 100)}%` : s ? ' · off' : ''}`;
    }
  }

  sayHint() {
    if (!this.hint) return;
    if (this.arranging) this.hint.textContent = 'Drag each light to where it is. Saved when you press Save.';
    else if (!this.selected.size) this.hint.textContent = 'Tap lights to pick them, or drag across several. Long-press a light for its own controls.';
    else this.hint.textContent = '';
  }

  // ---- picking ------------------------------------------------------------------------------
  point(e) {
    const r = this.stage.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100];
  }

  down(e) {
    if (e.button > 0) return;
    const dot = e.target.closest?.('.fp-dot');
    this.view.setPointerCapture(e.pointerId);
    this._drag = {x: e.clientX, y: e.clientY, entity: dot?.dataset.entity || null, moved: false,
      add: e.shiftKey || e.ctrlKey || e.metaKey, before: new Set(this.selected)};
    if (dot && !this.arranging) {
      this._drag.hold = setTimeout(() => {
        const d = this._drag;
        if (!d || d.moved) return;
        this._drag = null;
        this.host.moreInfo(d.entity);
      }, HOLD);
    }
  }

  move(e) {
    const d = this._drag;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < TAP) return;
    if (!d.moved) { d.moved = true; clearTimeout(d.hold); }
    if (this.arranging && d.entity) {
      const [x, y] = this.point(e).map(v => round2(clamp(v, 0, 100)));
      this.draft.positions[d.entity] = [x, y];
      const {dot, glow} = this._dots.get(d.entity);
      for (const n of [dot, glow]) { n.style.left = `${x}%`; n.style.top = `${y}%`; }
      return;
    }
    if (this.arranging) return;
    // A box from where the drag started; lights inside it are picked.
    const vr = this.view.getBoundingClientRect();
    const [x0, x1] = [Math.min(d.x, e.clientX), Math.max(d.x, e.clientX)];
    const [y0, y1] = [Math.min(d.y, e.clientY), Math.max(d.y, e.clientY)];
    if (!d.box) { d.box = el('div', {class: 'fp-box'}); this.view.append(d.box); }
    Object.assign(d.box.style, {left: `${x0 - vr.left}px`, top: `${y0 - vr.top}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px`});
    this.selected = new Set(d.add ? d.before : []);
    for (const [entityId, {dot}] of this._dots) {
      const r = dot.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      if (cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1) this.selected.add(entityId);
    }
    this.paint();
  }

  up() {
    const d = this._drag;
    this._drag = null;
    if (!d) return;
    clearTimeout(d.hold);
    d.box?.remove();
    if (this.arranging) {
      if (d.moved && this._pending) this.render();
      return;
    }
    if (!d.moved) {
      if (d.entity) this.toggle(d.entity);
      else if (!d.add && this.selected.size) { this.selected.clear(); this.changed(); }
      return;
    }
    this.changed();
  }

  cancel() {
    const d = this._drag;
    this._drag = null;
    if (!d) return;
    clearTimeout(d.hold);
    d.box?.remove();
    if (!this.arranging) { this.selected = d.before; this.paint(); }
  }

  // A tap adds or removes one light; the others stay picked.
  toggle(entityId) {
    if (this.selected.has(entityId)) this.selected.delete(entityId);
    else this.selected.add(entityId);
    this.changed();
  }

  shownLights() { return [...this._dots.keys()]; }

  selectShown() { for (const e of this.shownLights()) this.selected.add(e); this.changed(); }

  changed() {
    if (this._pending) { this.render(); return; }
    this.paint();
    this.sayHint();
    this.drawControls();
    this.drawEffects();
  }

  // ---- controls -----------------------------------------------------------------------------
  picked() { return [...this.selected].map(e => this.hass?.states[e]).filter(Boolean); }

  // What the picked lights can do, and their current values.
  summary() {
    const states = this.picked();
    const modes = s => s.attributes.supported_color_modes || [];
    const colour = states.filter(s => modes(s).some(m => ['hs', 'rgb', 'rgbw', 'rgbww', 'xy'].includes(m)));
    const white = states.filter(s => modes(s).includes('color_temp'));
    const dimmable = states.filter(s => modes(s).some(m => m !== 'onoff'));
    const on = states.filter(s => s.state === 'on');
    const bri = avg(on.filter(s => s.attributes.brightness != null).map(s => s.attributes.brightness / 2.55));
    const kelvin = avg(on.filter(s => s.attributes.color_temp_kelvin).map(s => s.attributes.color_temp_kelvin));
    const lo = Math.min(...white.map(s => s.attributes.min_color_temp_kelvin || 2000));
    const hi = Math.max(...white.map(s => s.attributes.max_color_temp_kelvin || 6500));
    const hs = on.find(s => s.attributes.hs_color && s.attributes.color_mode !== 'color_temp')?.attributes.hs_color;
    return {states, colour, white, dimmable, on, bri, kelvin, lo, hi, hs};
  }

  busy() { return Date.now() < this._busyUntil; }

  touch() { this._busyUntil = Date.now() + 1500; }

  async call(service, data, ids) {
    if (!ids.length) return;
    this.touch();
    try {
      await this.hass.callService('light', service, {...data, entity_id: ids});
    } catch (err) {
      this.host.toast(err?.message || 'That didn’t work.');
    }
  }

  // HA's own big slider (as in a light's popup) when there is one; else the kit's.
  bigSlider({value, min, max, label, unit, background, color, mode = 'start', onChange}) {
    if (hasHa('ha-control-slider')) {
      const s = el('ha-control-slider', {class: 'fp-slider-el', 'touch-action': 'none', mode});
      Object.assign(s, {min, max, step: 1, value: Math.round(value), label, unit});
      if (background) s.style.setProperty('--control-slider-background', background);
      if (color) s.style.setProperty('--control-slider-color', color);
      s.addEventListener('slider-moved', e => { e.stopPropagation(); this.touch(); });
      s.addEventListener('value-changed', e => { e.stopPropagation(); if (e.detail?.value != null) onChange(e.detail.value); });
      return el('div', {class: 'fp-slider'}, s);
    }
    return el('div', {class: 'fp-slider'}, kitSlider({value, min, max, label, unit, onChange}));
  }

  drawControls() {
    if (!this.controls) return;
    const n = this.selected.size;
    const sum = this.summary();
    const ids = sum.states.map(s => s.entity_id);
    const names = sum.states.map(s => s.attributes.friendly_name || s.entity_id);
    this.controls.setAttribute('aria-disabled', n ? 'false' : 'true');
    const allShown = this.shownLights();
    const selLine = el('div', {class: 'fp-sel'},
      el('span', {class: 't'}, n ? [el('b', {}, n === 1 ? names[0] || '1 light' : `${n} lights`), n > 1 ? ` · ${names.slice(0, 3).join(', ')}${n > 3 ? '…' : ''}` : '']
        : 'No lights picked'),
      allShown.some(e => !this.selected.has(e))
        ? kitIconButton({path: P.all, label: this.room ? 'Pick every light in this room' : 'Pick every light here', onClick: () => this.selectShown()}) : null,
      n ? kitIconButton({path: P.clear, label: 'Clear', onClick: () => { this.selected.clear(); this.changed(); }}) : null);

    const anyOn = sum.on.length > 0;
    const power = el('button', {class: 'fp-power', type: 'button', 'aria-pressed': anyOn ? 'true' : 'false',
      'aria-label': anyOn ? 'Turn off' : 'Turn on', title: anyOn ? 'Turn off' : 'Turn on', disabled: n ? null : true,
      onclick: () => this.call(anyOn ? 'turn_off' : 'turn_on', {}, ids)}, mdi(P.power));
    const bri = Math.round(sum.bri ?? (anyOn ? 100 : 0));
    const briValue = el('span', {class: 'fp-value'}, `${bri}%`);
    const briSlider = this.bigSlider({value: Math.max(1, bri), min: 1, max: 100, label: 'Brightness', unit: '%',
      onChange: v => { briValue.textContent = `${Math.round(v)}%`; this.call('turn_on', {brightness_pct: Math.round(v)}, sum.dimmable.map(s => s.entity_id)); }});
    const rows = [el('div', {class: 'fp-line'}, power, briSlider, briValue)];
    if (sum.white.length || !n) {
      const lo = sum.white.length ? sum.lo : 2000;
      const hi = sum.white.length ? sum.hi : 6500;
      const k = Math.round(clamp(sum.kelvin ?? (lo + hi) / 2, lo, hi));
      const kValue = el('span', {class: 'fp-value'}, `${k}K`);
      const grad = Array.from({length: 7}, (_, i) => hex(kelvin2rgb(lo + (hi - lo) * i / 6))).join(',');
      rows.push(el('div', {class: 'fp-line'}, el('span', {class: 'fp-power', style: 'border:0;cursor:default', 'aria-hidden': 'true'}, mdi(P.white)),
        this.bigSlider({value: k, min: lo, max: hi, label: 'White', unit: 'K', background: `linear-gradient(90deg,${grad})`,
          color: 'transparent', mode: 'cursor', onChange: v => { kValue.textContent = `${Math.round(v)}K`; this.call('turn_on', {color_temp_kelvin: Math.round(v)}, sum.white.map(s => s.entity_id)); }}),
        kValue));
    }
    const colourIds = sum.colour.map(s => s.entity_id);
    const whiteIds = sum.white.map(s => s.entity_id);
    const picks = el('div', {class: 'fp-picks', role: 'group', 'aria-label': 'Quick colours'},
      COLOURS.map(([name, h]) => el('button', {class: 'fp-pick', type: 'button', title: name, 'aria-label': name,
        disabled: colourIds.length ? null : true, style: {background: `hsl(${h} 100% 50%)`, opacity: colourIds.length || !n ? '' : '.35'},
        onclick: () => this.call('turn_on', {hs_color: [h, 100]}, colourIds)})),
      WHITES.map(([name, k]) => el('button', {class: 'fp-pick', type: 'button', title: name, 'aria-label': name,
        disabled: whiteIds.length ? null : true, style: {background: hex(kelvin2rgb(k)), opacity: whiteIds.length || !n ? '' : '.35'},
        onclick: () => this.call('turn_on', {color_temp_kelvin: k}, whiteIds)})));

    // The wheel: a tap or drag sets the colour; a long press opens the big colour popup.
    const wheel = el('div', {class: 'fp-wheel', title: 'Colour (long-press for a bigger wheel)'},
      colorWheel({hs: sum.hs ? [sum.hs[0], sum.hs[1] / 100] : [0, 0], label: 'Colour', disabled: !colourIds.length,
        onChange: hs => this.call('turn_on', {hs_color: [Math.round(hs[0]), Math.round(hs[1] * 100)]}, colourIds)}));
    let hold;
    wheel.addEventListener('pointerdown', e => {
      this.touch();
      const start = [e.clientX, e.clientY];
      clearTimeout(hold);
      hold = setTimeout(() => this.bigColour(sum), HOLD + 150);
      const stop = ev => {
        if (ev.type !== 'pointermove' || Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) > TAP) {
          clearTimeout(hold);
          wheel.removeEventListener('pointermove', stop, true);
        }
      };
      wheel.addEventListener('pointermove', stop, true);
      wheel.addEventListener('pointerup', stop, {capture: true, once: true});
    }, true);
    this.controls.replaceChildren(selLine, wheel, picks, ...rows);
  }

  async bigColour(sum) {
    if (!sum.colour.length && !sum.white.length) return;
    const modes = [...(sum.colour.length ? ['hs'] : []), ...(sum.white.length ? ['color_temp'] : [])];
    const picked = await colorDialog(this.host.shadowRoot, {title: 'Colour', modes, minKelvin: sum.lo, maxKelvin: sum.hi,
      mode: sum.hs || !sum.white.length ? 'hs' : 'color_temp', hs: sum.hs ? [sum.hs[0], sum.hs[1] / 100] : [0, 0], kelvin: sum.kelvin});
    if (!picked) return;
    if (picked.mode === 'color_temp') this.call('turn_on', {color_temp_kelvin: picked.kelvin}, sum.white.map(s => s.entity_id));
    else this.call('turn_on', {hs_color: [Math.round(picked.hs[0]), Math.round(picked.hs[1] * 100)]}, sum.colour.map(s => s.entity_id));
  }

  // State changed: repaint the lights, and the controls unless someone is using them.
  setHass() {
    if (!this.node.isConnected) return;
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => {
      this._raf = null;
      this.paint();
      if (!this._drag && !this.busy() && this.controls) this.drawControls();
    });
  }

  // ---- effects and scenes -------------------------------------------------------------------
  drawEffects() {
    if (!this.effectsRow) return;
    const effects = Object.values(this.data.effects || {}).filter(e => !e.system).sort((a, b) => a.name.localeCompare(b.name));
    const ids = [...this.selected].filter(e => this.data.lights.find(l => l.entity_id === e)?.can_control !== false);
    const runs = (this.data.runs || []).filter(r => r.lights.some(e => this.selected.has(e)));
    const chips = effects.map(effect => {
      const run = runs.find(r => r.sequence_id === effect.id);
      return kitButton(effect.name, {size: 'small', appearance: run ? 'accent' : 'outlined', icon: run ? P.stop : P.play,
        disabled: !ids.length && !run, onClick: () => (run
          ? this.host.act(() => this.host.ws({type: 'stop', entity_ids: run.lights.filter(e => this.selected.has(e))}))
          : this.host.act(() => this.host.ws({type: 'start', sequence_id: effect.id, entity_ids: ids})))});
    });
    this.effectsRow.replaceChildren(el('h3', {}, 'Play an effect on them'),
      chips.length ? el('div', {class: 'chips'}, chips) : el('div', {class: 'hint'}, 'No effects yet. Add one on the Effects tab.'));
  }

  // Scenes in the rooms shown (or on this floor), then those in no room on the whole-floor view.
  scenesRow() {
    const hass = this.hass;
    const roomIds = new Set(this.room ? [this.room] : this.plan.rooms.map(r => r.id));
    const areaOf = id => {
      const entry = hass.entities?.[id];
      return entry?.area_id || (entry?.device_id && hass.devices?.[entry.device_id]?.area_id) || null;
    };
    const known = new Set(this.data.areas.map(a => a.id));
    const scenes = Object.values(hass.states).filter(s => s.entity_id.startsWith('scene.') && s.state !== 'unavailable')
      .map(s => ({s, area: areaOf(s.entity_id)}))
      .filter(({area}) => (area ? roomIds.has(area) || (!this.room && this.key === 'other' && !known.has(area))
        : !this.room))
      .sort((a, b) => (a.s.attributes.friendly_name || '').localeCompare(b.s.attributes.friendly_name || ''));
    const chips = scenes.map(({s}) => kitButton(s.attributes.friendly_name || s.entity_id, {size: 'small', appearance: 'outlined', icon: P.scene,
      onClick: async () => {
        try {
          await hass.callService('scene', 'turn_on', {entity_id: s.entity_id});
        } catch (err) {
          this.host.toast(err?.message || 'That didn’t work.');
        }
      }}));
    return el('div', {class: 'fp-row'}, el('h3', {}, this.room ? 'Scenes in this room' : 'Scenes'),
      chips.length ? el('div', {class: 'chips'}, chips) : el('div', {class: 'hint'}, 'No scenes here.'));
  }

  // ---- arranging (admins) -------------------------------------------------------------------
  startArranging() {
    const stored = this.saved(this.key);
    this.draft = {image: stored.image || null, positions: {...(stored.positions || {})}};
    // Start from where the lights are drawn now, so nothing jumps when a picture is added.
    for (const [e, xy] of this.geometry(this.plan).at) if (!this.draft.positions[e]) this.draft.positions[e] = xy;
    this.arranging = true;
    this.render();
  }

  stopArranging() {
    this.arranging = false;
    this.draft = null;
    this.render();
  }

  arrangeBar() {
    const setImage = url => {
      this.draft.image = url ? url.trim() : null;
      this.render();
    };
    // HA's picture upload stores it with HA's image integration; the plan uses the full size.
    const upload = pictureUpload({value: null, label: 'Upload a floor plan picture', crop: false, hass: this.hass,
      onChange: url => setImage(url ? url.replace(/\/\d+x\d+$/, '/original') : null)});
    const field = textField({value: this.draft.image || '', label: 'Floor plan picture', type: 'url',
      hint: 'Or a link, for example /local/floorplan.png. Leave empty to draw the rooms as boxes.',
      onChange: v => setImage(v)});
    return el('div', {class: 'fp-arrangebar'}, upload, field,
      el('div', {class: 'btns'},
        kitButton('Reset places', {appearance: 'plain', onClick: () => {
          this.draft.positions = {};
          for (const [e, xy] of this.geometry({...this.plan}).at) this.draft.positions[e] = xy;
          this.render();
        }}),
        kitButton('Cancel', {appearance: 'plain', onClick: () => this.stopArranging()}),
        kitButton('Save', {onClick: () => this.saveArrangement()})));
  }

  async saveArrangement() {
    const plans = {...(this.data.layout?.plans || {})};
    // Keep only lights still on this floor.
    const here = new Set(this.plan.rooms.flatMap(r => r.lights.map(l => l.entity_id)));
    const positions = Object.fromEntries(Object.entries(this.draft.positions).filter(([e]) => here.has(e)));
    plans[this.key] = {image: this.draft.image, positions};
    try {
      const layout = await this.host.ws({type: 'save_layout', layout: {plans}});
      this.data.layout = layout;
      this.arranging = false;
      this.draft = null;
      this.host.toast('Saved the floor plan');
      this.render();
    } catch (err) {
      this.host.toast(err?.message || 'Couldn’t save the floor plan.');
    }
  }
}
