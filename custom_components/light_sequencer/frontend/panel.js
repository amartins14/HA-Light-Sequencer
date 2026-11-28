// Light Sequencer admin panel: a tree of the house (room groups → rooms → light groups → lights)
// with the sequences of each level, their editors, and play/stop. Plain web component; every
// change goes through the integration's admin-only websocket commands.
const LEVEL = {library: 'Light sequences', light: 'Light', group: 'Light group', room: 'Room',
  room_group: 'Room group', house: 'House'};
const COLLECTION = {library: 'light_sequences', light: 'light_sequences', group: 'group_sequences',
  room: 'room_sequences', room_group: 'room_group_sequences', house: 'house_sequences'};
const STEP_MODES = [['hs', 'Color', 'palette'], ['color_temp', 'White', 'thermometer'],
  ['brightness', 'Brightness', 'brightness'], ['off', 'Off', 'power']];
const PRESETS = [['Red', 0, 100], ['Orange', 30, 100], ['Yellow', 55, 100], ['Green', 120, 100], ['Cyan', 180, 100],
  ['Blue', 230, 100], ['Purple', 275, 100], ['Pink', 320, 80], ['Warm glow', 35, 60], ['White', 0, 0]];
const WHEEL = 'ha-hs-color-picker';
const ICONS = {
  chevron: 'M8.59,16.58L13.17,12L8.59,7.41L10,6L16,12L10,18L8.59,16.58Z',
  down: 'M7.41,8.58L12,13.17L16.59,8.58L18,10L12,16L6,10L7.41,8.58Z',
  play: 'M8,5.14V19.14L19,12.14L8,5.14Z',
  stop: 'M18,18H6V6H18V18Z',
  edit: 'M20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18,2.9 17.35,2.9 16.96,3.29L15.12,5.12L18.87,8.87M3,17.25V21H6.75L17.81,9.93L14.06,6.18L3,17.25Z',
  delete: 'M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z',
  up: 'M7.41,15.41L12,10.83L16.59,15.41L18,14L12,8L6,14L7.41,15.41Z',
  plus: 'M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z',
  house: 'M10,20V14H14V20H19V12H22L12,3L2,12H5V20H10Z',
  floor: 'M16,3H8V5H16V3M16,7H8V9H16V7M3,11V21H21V11H3M19,19H5V13H19V19Z',
  rooms: 'M12,3L2,12H5V20H19V12H22L12,3M12,8.75A2.25,2.25 0 0,1 14.25,11A2.25,2.25 0 0,1 12,13.25A2.25,2.25 0 0,1 9.75,11A2.25,2.25 0 0,1 12,8.75Z',
  room: 'M21,10.12H14.22L16.96,7.3C14.23,4.6 9.81,4.5 7.08,7.2C4.35,9.91 4.35,14.28 7.08,17C9.81,19.7 14.23,19.7 16.96,17C18.32,15.65 19,14.08 19,12.1H21C21,14.08 20.12,16.65 18.36,18.39C14.85,21.87 9.15,21.87 5.64,18.39C2.14,14.92 2.11,9.28 5.62,5.81C9.13,2.34 14.76,2.34 18.27,5.81L21,3V10.12Z',
  group: 'M8,2A5,5 0 0,0 3,7C3,8.86 4,10.5 5.5,11.35V14A1,1 0 0,0 6.5,15H9.5A1,1 0 0,0 10.5,14V11.35C12,10.5 13,8.86 13,7A5,5 0 0,0 8,2M16,4A5,5 0 0,0 14.27,4.31C15.36,5.6 16,7.26 16,9C16,10.69 15.4,12.33 14.31,13.61L15.5,14V16A1,1 0 0,0 16.5,17H19.5A1,1 0 0,0 20.5,16V13.35C22,12.5 23,10.86 23,9A5,5 0 0,0 16,4M6.5,16A1,1 0 0,0 5.5,17V18A1,1 0 0,0 6.5,19H9.5A1,1 0 0,0 10.5,18V17A1,1 0 0,0 9.5,16H6.5Z',
  light: 'M12,2A7,7 0 0,0 5,9C5,11.38 6.19,13.47 8,14.74V17A1,1 0 0,0 9,18H15A1,1 0 0,0 16,17V14.74C17.81,13.47 19,11.38 19,9A7,7 0 0,0 12,2M9,21A1,1 0 0,0 10,22H14A1,1 0 0,0 15,21V20H9V21Z',
  palette: 'M17.5,12A1.5,1.5 0 0,1 16,10.5A1.5,1.5 0 0,1 17.5,9A1.5,1.5 0 0,1 19,10.5A1.5,1.5 0 0,1 17.5,12M14.5,8A1.5,1.5 0 0,1 13,6.5A1.5,1.5 0 0,1 14.5,5A1.5,1.5 0 0,1 16,6.5A1.5,1.5 0 0,1 14.5,8M9.5,8A1.5,1.5 0 0,1 8,6.5A1.5,1.5 0 0,1 9.5,5A1.5,1.5 0 0,1 11,6.5A1.5,1.5 0 0,1 9.5,8M6.5,12A1.5,1.5 0 0,1 5,10.5A1.5,1.5 0 0,1 6.5,9A1.5,1.5 0 0,1 8,10.5A1.5,1.5 0 0,1 6.5,12M12,3A9,9 0 0,0 3,12A9,9 0 0,0 12,21A1.5,1.5 0 0,0 13.5,19.5C13.5,19.11 13.35,18.76 13.11,18.5C12.88,18.23 12.73,17.88 12.73,17.5A1.5,1.5 0 0,1 14.23,16H16A5,5 0 0,0 21,11C21,6.58 16.97,3 12,3Z',
  thermometer: 'M15 13V5A3 3 0 0 0 9 5V13A5 5 0 1 0 15 13M12 4A1 1 0 0 1 13 5V8H11V5A1 1 0 0 1 12 4Z',
  brightness: 'M12,18V6A6,6 0 0,1 18,12A6,6 0 0,1 12,18M20,15.31L23.31,12L20,8.69V4H15.31L12,0.69L8.69,4H4V8.69L0.69,12L4,15.31V20H8.69L12,23.31L15.31,20H20V15.31Z',
  power: 'M16.56,5.44L15.11,6.89C16.84,7.94 18,9.83 18,12A6,6 0 0,1 12,18A6,6 0 0,1 6,12C6,9.83 7.16,7.94 8.88,6.88L7.44,5.44C5.36,6.88 4,9.28 4,12A8,8 0 0,0 12,20A8,8 0 0,0 20,12C20,9.28 18.64,6.88 16.56,5.44M13,3H11V13H13',
  copy: 'M19,21H8V7H19M19,5H8A2,2 0 0,0 6,7V21A2,2 0 0,0 8,23H19A2,2 0 0,0 21,21V7A2,2 0 0,0 19,5M16,1H4A2,2 0 0,0 2,3V17H4V3H16V1Z',
  library: 'M4,6H2V20A2,2 0 0,0 4,22H18V20H4V6M20,2H8A2,2 0 0,0 6,4V16A2,2 0 0,0 8,18H20A2,2 0 0,0 22,16V4A2,2 0 0,0 20,2M20,16H8V4H20V16M10,9H18V11H10V9M10,12H14V14H10V12M10,6H18V8H10V6Z',
};

const CSS = `
:host{display:block;height:100%;background:var(--primary-background-color);color:var(--primary-text-color);
  font-family:var(--ha-font-family-body,Roboto,sans-serif);--gap:16px}
*{box-sizing:border-box}
header{display:flex;align-items:center;gap:8px;height:56px;padding:0 12px;background:var(--app-header-background-color,var(--primary-color));
  color:var(--app-header-text-color,#fff);font-size:20px}
header .title{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.layout{display:grid;grid-template-columns:minmax(220px,280px) minmax(0,1fr);gap:var(--gap);padding:var(--gap);height:calc(100% - 56px)}
.card{background:var(--card-background-color);border-radius:var(--ha-card-border-radius,12px);
  border:1px solid var(--divider-color,rgba(127,127,127,.2));overflow:auto}
nav.card{padding:8px 0}
.node{display:flex;align-items:center;gap:6px;min-height:40px;padding:0 12px 0 calc(8px + var(--depth,0) * 16px);cursor:pointer;
  border:0;background:none;color:inherit;font:inherit;width:100%;text-align:left}
.node:hover{background:var(--secondary-background-color)}
.node[aria-current="true"]{background:rgba(var(--rgb-primary-color,3,169,244),.15);color:var(--primary-color)}
.node .label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.node .count{font-size:12px;color:var(--secondary-text-color)}
.node .live{width:8px;height:8px;border-radius:50%;background:var(--primary-color)}
.twist{width:24px;height:24px;display:inline-grid;place-items:center;border-radius:50%;flex:none}
.twist.empty{visibility:hidden}
svg{width:20px;height:20px;fill:currentColor;flex:none}
main.card{padding:var(--gap)}
h1{font-size:22px;font-weight:400;margin:0}
h2{font-size:16px;font-weight:500;margin:24px 0 8px}
.kicker{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--secondary-text-color)}
.bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:12px}
.spacer{flex:1}
button.act{font:inherit;font-size:14px;font-weight:500;display:inline-flex;align-items:center;gap:6px;border-radius:8px;
  padding:8px 14px;min-height:40px;cursor:pointer;border:1px solid var(--divider-color,rgba(127,127,127,.3));
  background:none;color:var(--primary-color)}
button.act.primary{background:var(--primary-color);border-color:var(--primary-color);color:var(--text-primary-color,#fff)}
button.act.danger{color:var(--error-color,#db4437)}
button.act:disabled{opacity:.5;cursor:default}
button.icon{display:inline-grid;place-items:center;width:40px;height:40px;border:0;border-radius:50%;background:none;
  color:var(--secondary-text-color);cursor:pointer;flex:none}
button.icon:hover{background:var(--secondary-background-color)}
button.icon.on{background:var(--primary-color);color:var(--text-primary-color,#fff)}
button.icon:disabled{opacity:.35;cursor:default}
.list{border:1px solid var(--divider-color,rgba(127,127,127,.2));border-radius:10px;overflow:hidden}
.item{display:flex;align-items:center;gap:8px;padding:8px 8px 8px 14px;min-height:56px}
.item + .item{border-top:1px solid var(--divider-color,rgba(127,127,127,.2))}
.item .text{flex:1;min-width:0}
.item .name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.item .sub{font-size:13px;color:var(--secondary-text-color);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.playing{color:var(--primary-color);font-size:12px;font-weight:500;margin-left:6px}
.swatches{display:flex;height:6px;border-radius:3px;overflow:hidden;margin-top:6px;max-width:220px}
.swatches span{flex:1}
.empty{color:var(--secondary-text-color);padding:16px 14px;font-size:14px}
code{font-family:var(--ha-font-family-code,monospace);font-size:13px}
.fields{display:grid;gap:16px;margin-top:16px;max-width:720px}
.fields.two{grid-template-columns:repeat(auto-fill,minmax(260px,1fr));max-width:none}
ha-selector{display:block}
.total{font-size:13px;color:var(--secondary-text-color);margin-top:16px}
.strip{display:flex;height:14px;border-radius:7px;overflow:hidden;margin-top:10px;gap:2px}
.strip span{min-width:4px}
.steps{display:flex;flex-direction:column;gap:12px;margin-top:12px}
.step{padding:8px 12px 16px;border-radius:12px;border:1px solid var(--divider-color,rgba(127,127,127,.2));
  background:var(--card-background-color)}
.step-head{display:flex;align-items:center;gap:10px}
.step-title{font-weight:500;white-space:nowrap}
.step-head .spacer{min-width:0}
.swatch{width:24px;height:24px;border-radius:50%;flex:none;border:1px solid var(--divider-color,rgba(127,127,127,.3))}
.modes{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 16px}
.mode{font:inherit;font-size:14px;display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:0 14px;
  border-radius:18px;cursor:pointer;border:1px solid var(--divider-color,rgba(127,127,127,.3));background:none;
  color:var(--primary-text-color)}
.mode svg{width:18px;height:18px}
.mode[aria-checked="true"]{background:var(--primary-color);border-color:var(--primary-color);color:var(--text-primary-color,#fff)}
.step-body{display:grid;gap:16px}
.step-body.with-color{grid-template-columns:auto minmax(0,1fr);align-items:start}
.controls{display:flex;flex-direction:column;gap:16px;min-width:0}
.timing{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.color{display:flex;flex-direction:column;align-items:center;gap:12px;width:220px}
.color ha-hs-color-picker{display:block;width:220px;height:220px}
.color ha-selector{width:100%}
.presets{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}
.preset{width:28px;height:28px;border-radius:50%;cursor:pointer;padding:0;
  border:1px solid var(--divider-color,rgba(127,127,127,.4))}
.preset:focus-visible,.mode:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
.error{color:var(--error-color,#db4437);margin-top:12px;font-size:14px}
.note{color:var(--secondary-text-color);font-size:13px;margin-top:6px;line-height:1.4}
@media (max-width: 800px){
  .layout{grid-template-columns:1fr;height:auto;padding:12px 16px}
  nav.card{max-height:40vh}
}
main.card{container-type:inline-size}
@container (max-width: 560px){
  .step-body.with-color{grid-template-columns:1fr}
  .color{width:100%}
}`;

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'value' || key === 'checked') node[key] = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}

function iconButton(name, label, onclick, extra = {}) {
  return el('button', {type: 'button', class: `icon${extra.on ? ' on' : ''}`, title: label, 'aria-label': label, onclick,
    disabled: extra.disabled}, icon(name));
}

const clone = value => JSON.parse(JSON.stringify(value));
const byName = (a, b) => a.name.localeCompare(b.name);
const seconds = s => (s >= 60 ? `${Math.round(s / 6) / 10} min` : `${Math.round(s * 10) / 10} s`);

// A rough on-screen colour for a step, for the swatch strip.
function stepColor(step) {
  if (step.mode === 'off') return '#222';
  const b = (step.brightness ?? 100) / 100;
  if (step.mode === 'hs') return `hsl(${step.hs[0]} ${step.hs[1]}% ${25 + 25 * b}%)`;
  if (step.mode === 'rgb') return `rgb(${step.rgb.map(c => Math.round(c * (0.4 + 0.6 * b))).join(',')})`;
  if (step.mode === 'color_temp') {
    const t = Math.min(1, Math.max(0, (step.kelvin - 2000) / 4500));
    return `rgb(${255 - 30 * t},${180 + 60 * t},${110 + 145 * t})`;
  }
  return `hsl(45 20% ${20 + 60 * b}%)`;
}

// Hue 0-360 and saturation 0-100 at full value, to and from RGB 0-255.
function hsToRgb([h, s]) {
  const sat = s / 100;
  const f = n => { const k = (n + h / 60) % 6; return Math.round(255 * (1 - sat * Math.max(0, Math.min(k, 4 - k, 1)))); };
  return [f(5), f(3), f(1)];
}

function rgbToHs([r, g, b]) {
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  let h = 0;
  if (delta) {
    if (max === r) h = ((g - b) / delta) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
    h = (h * 60 + 360) % 360;
  }
  return [Math.round(h), max ? Math.round((delta / max) * 100) : 0];
}

// The colour wheel ships with HA's light popup rather than its core bundle. Rendering a hidden
// popup body for a light once makes HA load it, without opening anything.
let wheelLoading = null;
function loadWheel(hass) {
  if (customElements.get(WHEEL)) return Promise.resolve(true);
  if (wheelLoading) return wheelLoading;
  if (!customElements.get('more-info-content')) return Promise.resolve(false);
  const stateObj = Object.values(hass.states).find(s => s.entity_id.startsWith('light.')) || {
    entity_id: 'light.light_sequencer', state: 'on', context: {}, last_changed: '', last_updated: '',
    attributes: {supported_color_modes: ['hs'], color_mode: 'hs', hs_color: [0, 100], brightness: 255}};
  const holder = el('div', {style: 'display:none', 'aria-hidden': 'true'});
  const content = document.createElement('more-info-content');
  content.hass = hass;
  content.stateObj = stateObj;
  holder.append(content);
  document.body.append(holder);
  wheelLoading = Promise.race([customElements.whenDefined(WHEEL), new Promise(r => setTimeout(r, 8000))])
    .then(() => !!customElements.get(WHEEL))
    .finally(() => holder.remove());
  return wheelLoading;
}

class LightSequencerPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode: 'open'});
    this.data = null;
    this.node = {type: 'house', id: 'house'};
    this.editor = null; // {collection, item, isNew}
    this.error = '';
    this.collapsed = new Set();
    this._selectors = []; // HA pickers in the open editor; they need fresh `hass`.
    this._wheelWaiters = []; // Colour pickers to upgrade once HA's colour wheel has loaded.
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (this._menu) { this._menu.hass = hass; }
    for (const node of this._selectors) node.hass = hass;
    if (first) this.load().then(() => this.subscribe());
  }

  set narrow(narrow) {
    this._narrow = narrow;
    if (this._menu) this._menu.narrow = narrow;
  }

  disconnectedCallback() {
    if (this._unsub) this._unsub.then(unsub => unsub && unsub()).catch(() => {});
    this._unsub = null;
  }

  connectedCallback() {
    if (this._hass && !this._unsub && this.data) this.subscribe();
  }

  subscribe() {
    if (this._unsub) return;
    this._unsub = this._hass.connection.subscribeMessage(event => {
      if (!this.data) return;
      this.data.runs = event.runs;
      if (!this.editor) this.render();
    }, {type: 'light_sequencer/subscribe'}).catch(() => null);
  }

  async ws(message) {
    return this._hass.callWS({...message, type: `light_sequencer/${message.type}`});
  }

  async load() {
    try {
      this.data = await this.ws({type: 'state'});
      this.error = '';
    } catch (err) {
      this.error = err?.message || 'Couldn’t load sequences.';
    }
    this.render();
  }

  // ---- data helpers ----------------------------------------------------------------------
  list(collection) { return Object.values(this.data[collection] || {}).sort(byName); }
  light(entityId) { return this.data.lights.find(l => l.entity_id === entityId); }
  lightName(entityId) { return this.light(entityId)?.name || entityId; }
  area(areaId) { return this.data.areas.find(a => a.id === areaId); }
  roomGroup(key) { return this.data.room_group_list.find(g => g.id === key); }
  lightsIn(areaId) { return this.data.lights.filter(l => l.area_id === areaId); }
  groupsIn(areaId) { return this.list('light_groups').filter(g => g.area_id === areaId); }
  lightSequencesFor(entityId) {
    return this.list('light_sequences').filter(s => !s.lights.length || s.lights.includes(entityId));
  }
  runsOf(sequenceId) { return (this.data.runs || []).filter(r => r.sequence_id === sequenceId); }
  nodeHasRun(type, id) {
    return (this.data.runs || []).some(r => (type === 'light' ? r.lights.includes(id) : r.level === type && r.target === id));
  }

  sequencesOf(node) {
    const {type, id} = node;
    if (type === 'library') return this.list('light_sequences');
    if (type === 'light') return this.lightSequencesFor(id);
    if (type === 'group') return this.list('group_sequences').filter(s => s.group_id === id);
    if (type === 'room') return this.list('room_sequences').filter(s => s.area_id === id);
    if (type === 'room_group') return this.list('room_group_sequences').filter(s => s.room_group === id);
    return this.list('house_sequences');
  }

  nodeName(node) {
    if (node.type === 'library') return 'Light sequences';
    if (node.type === 'house') return 'House';
    if (node.type === 'light') return this.lightName(node.id);
    if (node.type === 'group') return this.data.light_groups[node.id]?.name || 'Light group';
    if (node.type === 'room') return this.area(node.id)?.name || node.id;
    return this.roomGroup(node.id)?.name || node.id;
  }

  summary(collection, s) {
    if (collection === 'light_sequences') {
      const total = s.steps.reduce((sum, step) => sum + step.transition + step.hold, 0);
      const paired = s.lights.length ? `paired with ${s.lights.map(e => this.lightName(e)).join(', ')}` : 'any light';
      return `${s.steps.length} step${s.steps.length === 1 ? '' : 's'} · ${seconds(total)}${s.loop ? ' · loops' : ''} · ${paired}`;
    }
    if (collection === 'group_sequences') {
      const light = this.data.light_sequences[s.light_sequence]?.name || '?';
      return `${light} · ${s.mode === 'stagger' ? `staggered ${seconds(s.offset)}` : 'in sync'}`;
    }
    if (collection === 'room_sequences') return `${Object.keys(s.assignments).length} light(s) or group(s)`;
    if (collection === 'room_group_sequences') return Object.keys(s.rooms).map(a => this.area(a)?.name || a).join(', ');
    return Object.keys(s.parts).map(key => {
      const [kind, ...rest] = key.split(':');
      const target = rest.join(':');
      return kind === 'room' ? this.area(target)?.name || target : this.roomGroup(target)?.name || target;
    }).join(', ');
  }

  // ---- actions ---------------------------------------------------------------------------
  async run(action) {
    this.error = '';
    try {
      await action();
    } catch (err) {
      this.error = err?.message || 'That didn’t work.';
    }
    await this.load();
  }

  play(collection, sequence) {
    const message = {type: 'start', sequence_id: sequence.id};
    if (collection === 'light_sequences' && this.node.type === 'light') message.entity_ids = [this.node.id];
    this.run(() => this.ws(message));
  }

  stop(sequence) { this.run(() => this.ws({type: 'stop', sequence_id: sequence.id})); }

  remove(collection, item) {
    if (!confirm(`Delete “${item.name}”?`)) return;
    this.run(async () => {
      await this.ws({type: 'delete', collection, item_id: item.id});
      if (collection === 'light_groups' || collection === 'room_groups') this.node = {type: 'house', id: 'house'};
    });
  }

  edit(collection, item, isNew = false) {
    item = clone(item);
    if (collection === 'light_sequences') {
      // The editor offers one colour picker; older RGB steps become the same colour as hue/saturation.
      for (const step of item.steps) {
        if (step.mode === 'rgb') { step.hs = rgbToHs(step.rgb || [255, 255, 255]); step.mode = 'hs'; delete step.rgb; }
      }
      loadWheel(this._hass).then(() => {
        const waiting = this._wheelWaiters;
        this._wheelWaiters = [];
        waiting.forEach(fill => fill());
      });
    }
    this.editor = {collection, item, isNew};
    this.error = '';
    this.render();
  }

  newItem(collection) {
    const {type, id} = this.node;
    const blank = {
      light_sequences: {name: '', loop: false, on_finish: 'keep', lights: type === 'light' ? [id] : [],
        steps: [{mode: 'hs', hs: [30, 100], brightness: 100, transition: 1, hold: 1}]},
      group_sequences: {name: '', group_id: id, light_sequence: this.list('light_sequences')[0]?.id, mode: 'sync', offset: 0.5},
      room_sequences: {name: '', area_id: id, assignments: {}},
      room_group_sequences: {name: '', room_group: id, rooms: {}},
      house_sequences: {name: '', parts: {}},
      light_groups: {name: '', area_id: type === 'room' ? id : null, lights: []},
      room_groups: {name: '', areas: []},
    }[collection];
    this.edit(collection, blank, true);
  }

  async save() {
    const {collection, item} = this.editor;
    this.error = '';
    try {
      const saved = await this.ws({type: 'save', collection, item});
      this.editor = null;
      if (collection === 'light_groups') this.node = {type: 'group', id: saved.id};
      if (collection === 'room_groups') this.node = {type: 'room_group', id: saved.id};
      await this.load();
    } catch (err) {
      this.error = err?.message || 'Couldn’t save.';
      this.render();
    }
  }

  select(node) {
    this.node = node;
    this.editor = null;
    this.error = '';
    this.render();
  }

  // ---- tree ------------------------------------------------------------------------------
  treeNode(node, depth, iconName, children = [], count = 0) {
    const key = `${node.type}:${node.id}:${depth}`;
    const open = !this.collapsed.has(key);
    const current = this.node.type === node.type && this.node.id === node.id;
    const twist = el('span', {class: `twist${children.length ? '' : ' empty'}`, onclick: event => {
      event.stopPropagation();
      if (open) this.collapsed.add(key); else this.collapsed.delete(key);
      this.render();
    }}, icon(open ? 'down' : 'chevron'));
    return [
      el('button', {class: 'node', style: `--depth:${depth}`, 'aria-current': current ? 'true' : 'false',
        'aria-expanded': children.length ? String(open) : null, onclick: () => this.select(node)},
      twist, icon(iconName), el('span', {class: 'label'}, this.nodeName(node)),
      this.nodeHasRun(node.type, node.id) ? el('span', {class: 'live', title: 'Playing'}) : null,
      count ? el('span', {class: 'count'}, count) : null),
      open ? children : [],
    ];
  }

  roomTree(area, depth) {
    const groups = this.groupsIn(area.id).map(g => this.treeNode({type: 'group', id: g.id}, depth + 1, 'group',
      g.lights.map(e => this.lightNode(e, depth + 2)), this.sequencesOf({type: 'group', id: g.id}).length));
    const lights = this.lightsIn(area.id).map(l => this.lightNode(l.entity_id, depth + 1));
    return this.treeNode({type: 'room', id: area.id}, depth, 'room', [groups, lights],
      this.sequencesOf({type: 'room', id: area.id}).length);
  }

  lightNode(entityId, depth) {
    const paired = this.list('light_sequences').filter(s => s.lights.includes(entityId)).length;
    return this.treeNode({type: 'light', id: entityId}, depth, 'light', [], paired);
  }

  tree() {
    const groups = this.data.room_group_list.slice().sort((a, b) => Number(a.floor) - Number(b.floor) || byName(a, b));
    const grouped = new Set(groups.flatMap(g => g.areas));
    const loose = this.data.areas.filter(a => !grouped.has(a.id));
    const noRoom = this.data.lights.filter(l => !l.area_id || !this.area(l.area_id));
    const unplaced = this.list('light_groups').filter(g => !g.area_id || !this.area(g.area_id));
    const houseChildren = [
      groups.map(g => this.treeNode({type: 'room_group', id: g.id}, 1, g.floor ? 'floor' : 'rooms',
        g.areas.map(a => this.area(a)).filter(Boolean).map(a => this.roomTree(a, 2)),
        this.sequencesOf({type: 'room_group', id: g.id}).length)),
      loose.map(a => this.roomTree(a, 1)),
      unplaced.map(g => this.treeNode({type: 'group', id: g.id}, 1, 'group', g.lights.map(e => this.lightNode(e, 2)),
        this.sequencesOf({type: 'group', id: g.id}).length)),
      noRoom.map(l => this.lightNode(l.entity_id, 1)),
    ];
    return el('nav', {class: 'card', 'aria-label': 'House'},
      this.treeNode({type: 'library', id: 'library'}, 0, 'library', [], this.list('light_sequences').length),
      this.treeNode({type: 'house', id: 'house'}, 0, 'house', houseChildren, this.list('house_sequences').length));
  }

  // ---- detail ----------------------------------------------------------------------------
  detail() {
    if (this.editor) return el('main', {class: 'card'}, this.editorView());
    const node = this.node;
    const collection = COLLECTION[node.type];
    const sequences = this.sequencesOf(node);
    const tools = [];
    if (node.type === 'house') tools.push(el('button', {class: 'act', onclick: () => this.newItem('room_groups')}, icon('plus'), 'New room group'));
    if (node.type === 'room') tools.push(el('button', {class: 'act', onclick: () => this.newItem('light_groups')}, icon('plus'), 'New light group'));
    if (node.type === 'group' && this.data.light_groups[node.id]) {
      const group = this.data.light_groups[node.id];
      tools.push(el('button', {class: 'act', onclick: () => this.edit('light_groups', group)}, icon('edit'), 'Edit group'),
        el('button', {class: 'act danger', onclick: () => this.remove('light_groups', group)}, icon('delete'), 'Delete group'));
    }
    if (node.type === 'room_group') {
      const group = this.data.room_groups[node.id];
      if (group) {
        tools.push(el('button', {class: 'act', onclick: () => this.edit('room_groups', group)}, icon('edit'), 'Edit room group'),
          el('button', {class: 'act danger', onclick: () => this.remove('room_groups', group)}, icon('delete'), 'Delete room group'));
      }
    }
    const canCreate = this.canCreate(node);
    const intro = {
      library: 'Steps of colour, brightness and timing. Pair one with lights, or leave it unpaired to offer it on every light.',
      light: 'Light sequences that can play on this light: those paired with it, and unpaired ones.',
      group: 'Play one light sequence on every light in the group, together or one after another.',
      room: 'Choose a sequence for each light and light group in this room.',
      room_group: this.roomGroup(node.id)?.floor ? 'This floor from Home Assistant, as a ready-made room group: choose a sequence per room.'
        : 'Choose a sequence for each room in the group.',
      house: 'Choose a sequence for room groups and rooms across the house.',
    }[node.type];
    const rows = sequences.map(s => this.sequenceRow(collection, s));
    return el('main', {class: 'card'},
      el('div', {class: 'kicker'}, LEVEL[node.type]),
      el('h1', {}, this.nodeName(node)),
      el('div', {class: 'note'}, intro),
      tools.length ? el('div', {class: 'bar'}, tools) : null,
      el('div', {class: 'bar'}, el('h2', {style: 'margin:12px 0 0'}, 'Sequences'), el('span', {class: 'spacer'}),
        el('button', {class: 'act primary', disabled: !canCreate.ok, title: canCreate.why || null,
          onclick: () => this.newItem(collection)}, icon('plus'), 'New sequence')),
      canCreate.ok ? null : el('div', {class: 'note'}, canCreate.why),
      el('div', {class: 'list', style: 'margin-top:12px'},
        rows.length ? rows : el('div', {class: 'empty'}, 'No sequences here yet.')),
      this.error ? el('div', {class: 'error', role: 'alert'}, this.error) : null);
  }

  canCreate(node) {
    if (node.type === 'group' && !this.list('light_sequences').length) return {ok: false, why: 'Create a light sequence first.'};
    if (node.type === 'room' && !this.groupsIn(node.id).length && !this.lightsIn(node.id).length) {
      return {ok: false, why: 'This room has no lights.'};
    }
    if (node.type === 'room_group' && !(this.roomGroup(node.id)?.areas || []).some(a => this.list('room_sequences').some(s => s.area_id === a))) {
      return {ok: false, why: 'Create a sequence for one of its rooms first.'};
    }
    if (node.type === 'house' && !this.list('room_sequences').length) return {ok: false, why: 'Create a room sequence first.'};
    return {ok: true};
  }

  sequenceRow(collection, s) {
    const playing = this.runsOf(s.id).length > 0;
    const playable = collection !== 'light_sequences' || this.node.type === 'light' || s.lights.length > 0;
    return el('div', {class: 'item'},
      el('div', {class: 'text'},
        el('div', {class: 'name'}, s.name, playing ? el('span', {class: 'playing'}, 'playing') : null),
        el('div', {class: 'sub'}, this.summary(collection, s)),
        collection === 'light_sequences' ? el('div', {class: 'swatches'}, s.steps.map(step =>
          el('span', {style: `background:${stepColor(step)};flex:${Math.max(0.2, step.transition + step.hold)}`}))) : null),
      iconButton('play', playable ? `Play ${s.name}` : 'Pair it with lights, or play it from a light', () => this.play(collection, s),
        {disabled: !playable, on: playing}),
      iconButton('stop', `Stop ${s.name}`, () => this.stop(s), {disabled: !playing}),
      iconButton('edit', `Edit ${s.name}`, () => this.edit(collection, s)),
      iconButton('delete', `Delete ${s.name}`, () => this.remove(collection, s)));
  }

  // ---- editors ---------------------------------------------------------------------------
  // The forms use Home Assistant's own `ha-selector` (the same pickers as automations and
  // blueprints) and, for colour, the wheel from HA's light popup.
  sel(selector, value, onChange, options = {}) {
    const node = document.createElement('ha-selector');
    node.hass = this._hass;
    node.selector = selector;
    node.value = value;
    node.required = !!options.required;
    if (options.label) node.label = options.label;
    if (options.helper) node.helper = options.helper;
    if (options.class) node.className = options.class;
    node.addEventListener('value-changed', event => {
      event.stopPropagation();
      node.value = event.detail.value;
      onChange(event.detail.value);
    });
    this._selectors.push(node);
    return node;
  }

  choose(options, value, onChange, label) {
    return this.sel({select: {mode: 'dropdown', options: [{value: '', label: 'Nothing'},
      ...options.map(o => ({value: o.id, label: o.name}))]}}, value || '', v => onChange(v || null), {label});
  }

  editorView() {
    const {collection, item, isNew} = this.editor;
    const titles = {light_sequences: 'light sequence', group_sequences: 'group sequence', room_sequences: 'room sequence',
      room_group_sequences: 'room group sequence', house_sequences: 'house sequence', light_groups: 'light group',
      room_groups: 'room group'};
    if (!customElements.get('ha-selector')) {
      return el('div', {class: 'error'}, 'This Home Assistant version doesn’t offer the form components this editor uses.');
    }
    const heading = el('h1', {}, item.name || (isNew ? 'Untitled' : ''));
    const body = {
      light_sequences: () => this.lightSequenceForm(item),
      group_sequences: () => this.groupSequenceForm(item),
      room_sequences: () => this.roomSequenceForm(item),
      room_group_sequences: () => this.roomGroupSequenceForm(item),
      house_sequences: () => this.houseSequenceForm(item),
      light_groups: () => this.lightGroupForm(item),
      room_groups: () => this.roomGroupForm(item),
    }[collection]();
    return el('form', {onsubmit: event => { event.preventDefault(); this.save(); }},
      el('div', {class: 'kicker'}, `${isNew ? 'New' : 'Edit'} ${titles[collection]}`),
      heading,
      item.id ? el('div', {class: 'note'}, 'ID for actions and automations: ', el('code', {}, item.id)) : null,
      el('div', {class: 'fields'},
        this.sel({text: {}}, item.name, v => { item.name = v || ''; heading.textContent = item.name || 'Untitled'; },
          {label: 'Name', required: true})),
      body,
      this.error ? el('div', {class: 'error', role: 'alert'}, this.error) : null,
      el('div', {class: 'bar', style: 'margin-top:24px'},
        el('button', {class: 'act primary', type: 'submit'}, 'Save'),
        el('button', {class: 'act', type: 'button', onclick: () => { this.editor = null; this.error = ''; this.render(); }}, 'Cancel')));
  }

  lightPicker(lights, onChange, label, helper) {
    return this.sel({entity: {multiple: true, filter: {domain: 'light'}}}, lights.slice(),
      v => onChange(Array.isArray(v) ? v : []), {label, helper, required: false});
  }

  lightSequenceForm(item) {
    this._strip = el('div', {class: 'strip', 'aria-hidden': 'true'});
    this.refreshStrip(item);
    const total = el('span', {class: 'total'});
    const update = () => { this.refreshStrip(item); total.textContent = this.stepsSummary(item); };
    this._onStep = update;
    update();
    return [
      el('div', {class: 'fields two'},
        this.sel({boolean: {}}, !!item.loop, v => { item.loop = !!v; this.render(); }, {label: 'Loop until stopped'}),
        item.loop ? null : this.sel({select: {mode: 'dropdown', options: [
          {value: 'keep', label: 'Keep the last step'}, {value: 'restore', label: 'Restore the lights'}]}},
        item.on_finish === 'restore' ? 'restore' : 'keep', v => { item.on_finish = v || 'keep'; },
        {label: 'When it ends', required: true})),
      el('div', {class: 'bar'}, el('h2', {style: 'margin:16px 0 0'}, 'Steps'), el('span', {class: 'spacer'}), total),
      this._strip,
      el('div', {class: 'note'}, 'Each step fades in, then holds. Stopping a sequence always puts the lights back.'),
      el('div', {class: 'steps'}, item.steps.map((step, i) => this.stepCard(item, step, i))),
      el('div', {class: 'bar'}, el('button', {class: 'act', type: 'button', onclick: () => {
        item.steps.push(clone(item.steps[item.steps.length - 1] || {mode: 'hs', hs: [30, 100], brightness: 100, transition: 1, hold: 1}));
        this.render();
      }}, icon('plus'), 'Add step')),
      el('h2', {}, 'Paired lights'),
      this.lightPicker(item.lights, v => { item.lights = v; }, 'Lights',
        'Where this sequence is offered and what Play uses. Leave empty to offer it on every light.'),
    ];
  }

  stepsSummary(item) {
    const total = item.steps.reduce((sum, s) => sum + (Number(s.transition) || 0) + (Number(s.hold) || 0), 0);
    return `${item.steps.length} step${item.steps.length === 1 ? '' : 's'} · ${seconds(total)}${item.loop ? ', then repeats' : ''}`;
  }

  refreshStrip(item) {
    if (!this._strip) return;
    this._strip.replaceChildren(...item.steps.map(step => el('span', {
      style: `background:${stepColor(step)};flex:${Math.max(0.15, (Number(step.transition) || 0) + (Number(step.hold) || 0))}`})));
  }

  stepCard(item, step, i) {
    const swatch = el('span', {class: 'swatch', style: `background:${stepColor(step)}`});
    const refresh = () => { swatch.style.background = stepColor(step); if (this._onStep) this._onStep(); };
    const setMode = mode => {
      step.mode = mode;
      if (mode === 'hs' && !step.hs) step.hs = [30, 100];
      if (mode === 'color_temp' && !step.kelvin) step.kelvin = 3000;
      if (mode !== 'off' && !step.brightness) step.brightness = 100;
      this.render();
    };
    const move = delta => {
      const [moved] = item.steps.splice(i, 1);
      item.steps.splice(i + delta, 0, moved);
      this.render();
    };
    const modes = el('div', {class: 'modes', role: 'radiogroup', 'aria-label': `Step ${i + 1} type`},
      STEP_MODES.map(([value, label, iconName]) => el('button', {type: 'button', class: 'mode', role: 'radio',
        'aria-checked': String(step.mode === value), onclick: () => setMode(value)}, icon(iconName), label)));
    const controls = [];
    if (step.mode === 'color_temp') {
      const label = () => `Color temperature · ${step.kelvin} K`;
      const temp = this.sel({color_temp: {unit: 'kelvin', min: Math.min(2000, step.kelvin), max: Math.max(6500, step.kelvin)}},
        step.kelvin, v => { step.kelvin = Math.round(Number(v) || 3000); temp.label = label(); refresh(); }, {label: label()});
      controls.push(temp);
    }
    if (step.mode !== 'off') {
      controls.push(this.sel({number: {min: 1, max: 100, step: 1, mode: 'slider', unit_of_measurement: '%'}},
        step.brightness ?? 100, v => { step.brightness = Math.round(Number(v) || 1); refresh(); }, {label: 'Brightness'}));
    }
    controls.push(el('div', {class: 'timing'},
      this.sel({number: {min: 0, max: 3600, step: 0.1, mode: 'box', unit_of_measurement: 's'}}, step.transition,
        v => { step.transition = Number(v) || 0; refresh(); }, {label: 'Fade in'}),
      this.sel({number: {min: 0, max: 86400, step: 0.1, mode: 'box', unit_of_measurement: 's'}}, step.hold,
        v => { step.hold = Number(v) || 0; refresh(); }, {label: 'Hold'})));
    return el('section', {class: 'step', 'aria-label': `Step ${i + 1}`},
      el('div', {class: 'step-head'},
        swatch, el('span', {class: 'step-title'}, `Step ${i + 1}`), el('span', {class: 'spacer'}),
        iconButton('up', 'Move up', () => move(-1), {disabled: i === 0}),
        iconButton('down', 'Move down', () => move(1), {disabled: i === item.steps.length - 1}),
        iconButton('copy', 'Duplicate step', () => { item.steps.splice(i + 1, 0, clone(step)); this.render(); }),
        iconButton('delete', 'Remove step', () => { item.steps.splice(i, 1); this.render(); }, {disabled: item.steps.length === 1})),
      modes,
      el('div', {class: `step-body${step.mode === 'hs' ? ' with-color' : ''}`},
        step.mode === 'hs' ? this.colorPicker(step, refresh) : null,
        el('div', {class: 'controls'}, controls)));
  }

  // HA's colour wheel (`ha-hs-color-picker`, from the light popup). Falls back to HA's RGB colour
  // selector if this Home Assistant version doesn't have it.
  colorPicker(step, refresh) {
    const box = el('div', {class: 'color'});
    let setValue = () => {};
    const fill = () => {
      let picker;
      if (customElements.get(WHEEL)) {
        const wheel = document.createElement(WHEEL);
        wheel.value = [step.hs[0], step.hs[1] / 100];
        wheel.renderSize = 440;
        wheel.addEventListener('value-changed', event => {
          event.stopPropagation();
          const [h, s] = event.detail.value;
          step.hs = [Math.round(h), Math.round(s * 100)];
          refresh();
        });
        setValue = hs => { wheel.value = [hs[0], hs[1] / 100]; };
        picker = wheel;
      } else {
        const rgb = this.sel({color_rgb: {}}, hsToRgb(step.hs), v => { if (v) { step.hs = rgbToHs(v); refresh(); } },
          {label: 'Color'});
        setValue = hs => { rgb.value = hsToRgb(hs); };
        picker = rgb;
      }
      box.querySelector('.picker')?.replaceWith(picker);
      picker.classList.add('picker');
    };
    box.append(el('div', {class: 'picker'}),
      el('div', {class: 'presets', role: 'group', 'aria-label': 'Quick colours'}, PRESETS.map(([name, h, s]) =>
        el('button', {type: 'button', class: 'preset', title: name, 'aria-label': name,
          style: `background:hsl(${h} ${s}% ${100 - s / 2}%)`,
          onclick: () => { step.hs = [h, s]; setValue(step.hs); refresh(); }}))));
    fill();
    if (!customElements.get(WHEEL)) this._wheelWaiters.push(fill);
    return box;
  }

  groupSequenceForm(item) {
    const group = this.data.light_groups[item.group_id];
    return [
      el('div', {class: 'fields'},
        this.sel({select: {mode: 'dropdown', options: this.list('light_sequences').map(s => ({value: s.id, label: s.name}))}},
          item.light_sequence, v => { item.light_sequence = v; }, {label: 'Light sequence', required: true}),
        this.sel({select: {mode: 'list', options: [{value: 'sync', label: 'All together, in sync'},
          {value: 'stagger', label: 'One after another (chase)'}]}}, item.mode === 'stagger' ? 'stagger' : 'sync',
        v => { item.mode = v || 'sync'; this.render(); }, {label: 'Members play', required: true}),
        item.mode === 'stagger' ? this.sel({number: {min: 0, max: 3600, step: 0.05, mode: 'box', unit_of_measurement: 's'}},
          item.offset, v => { item.offset = Number(v) || 0; }, {label: 'Delay between lights'}) : null),
      group ? el('div', {class: 'note'}, `Order: ${group.lights.map(e => this.lightName(e)).join(' → ')}`) : null,
    ];
  }

  roomSequenceForm(item) {
    const set = (key, v) => { if (v) item.assignments[key] = v; else delete item.assignments[key]; };
    const picks = [
      ...this.groupsIn(item.area_id).map(group => this.choose(this.list('group_sequences').filter(s => s.group_id === group.id),
        item.assignments[`group:${group.id}`], v => set(`group:${group.id}`, v), `${group.name} (light group)`)),
      ...this.lightsIn(item.area_id).map(light => this.choose(this.lightSequencesFor(light.entity_id),
        item.assignments[`light:${light.entity_id}`], v => set(`light:${light.entity_id}`, v), light.name)),
    ];
    return [
      el('h2', {}, `In ${this.area(item.area_id)?.name || 'this room'}`),
      el('div', {class: 'note'}, 'A light’s own choice wins over its group’s.'),
      picks.length ? el('div', {class: 'fields two'}, picks) : el('div', {class: 'empty'}, 'This room has no lights.'),
    ];
  }

  roomPicks(areas, rooms) {
    const picks = areas.map(areaId => this.area(areaId)).filter(Boolean).map(area => this.choose(
      this.list('room_sequences').filter(s => s.area_id === area.id), rooms[area.id],
      v => { if (v) rooms[area.id] = v; else delete rooms[area.id]; }, area.name));
    return picks.length ? el('div', {class: 'fields two'}, picks) : el('div', {class: 'empty'}, 'No rooms.');
  }

  roomGroupSequenceForm(item) {
    const group = this.roomGroup(item.room_group);
    return [el('h2', {}, `Rooms in ${group?.name || 'this group'}`), this.roomPicks(group?.areas || [], item.rooms)];
  }

  houseSequenceForm(item) {
    const groups = this.data.room_group_list.filter(g => this.list('room_group_sequences').some(s => s.room_group === g.id));
    const parts = item.parts;
    const rooms = {};
    for (const [key, value] of Object.entries(parts)) if (key.startsWith('room:')) rooms[key.slice(5)] = value;
    const roomRows = this.roomPicks(this.data.areas.map(a => a.id), new Proxy(rooms, {
      set: (target, area, value) => { target[area] = value; parts[`room:${area}`] = value; return true; },
      deleteProperty: (target, area) => { delete target[area]; delete parts[`room:${area}`]; return true; },
    }));
    return [
      el('h2', {}, 'Room groups'),
      groups.length ? el('div', {class: 'fields two'}, groups.map(g => this.choose(
        this.list('room_group_sequences').filter(s => s.room_group === g.id), parts[`room_group:${g.id}`],
        v => { if (v) parts[`room_group:${g.id}`] = v; else delete parts[`room_group:${g.id}`]; }, g.name)))
        : el('div', {class: 'note'}, 'No room group has a sequence yet.'),
      el('h2', {}, 'Rooms'),
      el('div', {class: 'note'}, 'A room’s own choice wins over its room group’s.'),
      roomRows,
    ];
  }

  lightGroupForm(item) {
    return [
      el('h2', {}, 'Shown in room'),
      el('div', {class: 'fields', style: 'margin-top:0'},
        this.sel({area: {}}, item.area_id || null, v => { item.area_id = v || null; },
          {label: 'Shown in room', helper: 'Room sequences can use the groups shown in their room.', required: false}),
        this.lightPicker(item.lights, v => { item.lights = v; }, 'Members',
          'Members can be in any room. Their order is the chase order.')),
    ];
  }

  roomGroupForm(item) {
    return [
      el('div', {class: 'fields'},
        this.sel({area: {multiple: true}}, item.areas.slice(), v => { item.areas = Array.isArray(v) ? v : []; },
          {label: 'Rooms', helper: 'Floors from Home Assistant are already offered as room groups.', required: false})),
    ];
  }

  // ---- render ----------------------------------------------------------------------------
  render() {
    const root = this.shadowRoot;
    const scroll = root.querySelector('main')?.scrollTop;
    const treeScroll = root.querySelector('nav')?.scrollTop;
    root.innerHTML = '';
    this._selectors = [];
    this._wheelWaiters = [];
    this._strip = null;
    this._onStep = null;
    const menu = customElements.get('ha-menu-button') ? document.createElement('ha-menu-button') : null;
    if (menu) { menu.hass = this._hass; menu.narrow = this._narrow; }
    this._menu = menu;
    root.append(el('style', {}, CSS), el('header', {}, menu, el('span', {class: 'title'}, 'Sequences')));
    if (!this.data) {
      root.append(el('div', {class: 'layout'}, el('main', {class: 'card'},
        this.error ? el('div', {class: 'error'}, this.error) : el('div', {class: 'empty'}, 'Loading…'))));
      return;
    }
    if (this.node.type === 'group' && !this.data.light_groups[this.node.id]) this.node = {type: 'house', id: 'house'};
    if (this.node.type === 'room_group' && !this.roomGroup(this.node.id)) this.node = {type: 'house', id: 'house'};
    root.append(el('div', {class: 'layout'}, this.tree(), this.detail()));
    if (scroll) root.querySelector('main').scrollTop = scroll;
    if (treeScroll) root.querySelector('nav').scrollTop = treeScroll;
  }
}

if (!customElements.get('light-sequencer-panel')) customElements.define('light-sequencer-panel', LightSequencerPanel);
