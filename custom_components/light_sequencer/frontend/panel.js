// Light Sequencer admin panel: a tree of the house (room groups → rooms → light groups → lights)
// with the sequences of each level, their editors, and play/stop. Plain web component; every
// change goes through the integration's admin-only websocket commands.
const LEVEL = {library: 'Light sequences', light: 'Light', group: 'Light group', room: 'Room',
  room_group: 'Room group', house: 'House'};
const COLLECTION = {library: 'light_sequences', light: 'light_sequences', group: 'group_sequences',
  room: 'room_sequences', room_group: 'room_group_sequences', house: 'house_sequences'};
const MODES = [['hs', 'Color (hue/saturation)'], ['rgb', 'Color (RGB)'], ['color_temp', 'White (color temperature)'],
  ['brightness', 'Brightness only'], ['off', 'Off']];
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
  library: 'M4,6H2V20A2,2 0 0,0 4,22H18V20H4V6M20,2H8A2,2 0 0,0 6,4V16A2,2 0 0,0 8,18H20A2,2 0 0,0 22,16V4A2,2 0 0,0 20,2M20,16H8V4H20V16M10,9H18V11H10V9M10,12H14V14H10V12M10,6H18V8H10V6Z',
};

const CSS = `
:host{display:block;height:100%;background:var(--primary-background-color);color:var(--primary-text-color);
  font-family:var(--ha-font-family-body,Roboto,sans-serif);--gap:16px}
*{box-sizing:border-box}
header{display:flex;align-items:center;gap:8px;height:56px;padding:0 12px;background:var(--app-header-background-color,var(--primary-color));
  color:var(--app-header-text-color,#fff);font-size:20px}
header .title{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.layout{display:grid;grid-template-columns:minmax(240px,320px) 1fr;gap:var(--gap);padding:var(--gap);height:calc(100% - 56px)}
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
label.field{display:block;margin:14px 0 0;font-size:13px;color:var(--secondary-text-color)}
input,select{font:inherit;font-size:15px;color:var(--primary-text-color);background:var(--secondary-background-color,#f5f5f5);
  border:1px solid var(--divider-color,rgba(127,127,127,.3));border-radius:8px;padding:8px 10px;min-height:40px}
label.field input,label.field select{display:block;width:100%;margin-top:4px}
input[type=checkbox]{min-height:0;width:18px;height:18px;accent-color:var(--primary-color)}
input[type=color]{padding:2px;width:48px}
.checks{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:4px 16px;margin-top:6px}
.checks label{display:flex;align-items:center;gap:8px;min-height:36px;font-size:14px}
.checks .area{grid-column:1/-1;font-size:12px;color:var(--secondary-text-color);margin-top:8px;text-transform:uppercase;letter-spacing:.05em}
.inline{display:flex;flex-wrap:wrap;align-items:center;gap:16px;margin-top:14px}
.inline label{display:flex;align-items:center;gap:8px;font-size:14px}
.steps{display:flex;flex-direction:column;gap:8px;margin-top:8px}
.step{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px;padding:10px;border-radius:10px;
  border:1px solid var(--divider-color,rgba(127,127,127,.2))}
.step .num{align-self:center;width:24px;text-align:center;color:var(--secondary-text-color);font-size:13px}
.step label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--secondary-text-color)}
.step input[type=number]{width:84px}
.step input[type=range]{width:140px;padding:0;min-height:40px;background:none;border:0}
.step .chip{width:28px;height:28px;border-radius:50%;align-self:center;border:1px solid var(--divider-color)}
.step .tools{margin-left:auto;display:flex}
.assign{display:grid;grid-template-columns:minmax(120px,1fr) minmax(160px,2fr);gap:8px 16px;align-items:center;margin-top:8px}
.assign .who{display:flex;align-items:center;gap:8px;min-width:0;font-size:14px}
.assign .who span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.error{color:var(--error-color,#db4437);margin-top:12px;font-size:14px}
.note{color:var(--secondary-text-color);font-size:13px;margin-top:6px;line-height:1.4}
@media (max-width: 800px){
  .layout{grid-template-columns:1fr;height:auto;padding:12px 16px}
  nav.card{max-height:40vh}
  .assign{grid-template-columns:1fr}
  .assign .who{margin-top:6px}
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
  return el('button', {class: `icon${extra.on ? ' on' : ''}`, title: label, 'aria-label': label, onclick,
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

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgbToHex = rgb => `#${rgb.map(c => Number(c).toString(16).padStart(2, '0')).join('')}`;

class LightSequencerPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode: 'open'});
    this.data = null;
    this.node = {type: 'house', id: 'house'};
    this.editor = null; // {collection, item, isNew}
    this.error = '';
    this.collapsed = new Set();
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (this._menu) { this._menu.hass = hass; }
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
    this.editor = {collection, item: clone(item), isNew};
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
  editorView() {
    const {collection, item, isNew} = this.editor;
    const titles = {light_sequences: 'light sequence', group_sequences: 'group sequence', room_sequences: 'room sequence',
      room_group_sequences: 'room group sequence', house_sequences: 'house sequence', light_groups: 'light group',
      room_groups: 'room group'};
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
      el('h1', {}, item.name || (isNew ? 'Untitled' : '')),
      item.id ? el('div', {class: 'note'}, `ID for actions and automations: ${item.id}`) : null,
      el('label', {class: 'field'}, 'Name',
        el('input', {value: item.name, required: true, maxlength: 80, autocomplete: 'off',
          oninput: e => { item.name = e.target.value; }})),
      body,
      this.error ? el('div', {class: 'error', role: 'alert'}, this.error) : null,
      el('div', {class: 'bar', style: 'margin-top:24px'},
        el('button', {class: 'act primary', type: 'submit'}, 'Save'),
        el('button', {class: 'act', type: 'button', onclick: () => { this.editor = null; this.error = ''; this.render(); }}, 'Cancel')));
  }

  lightChecks(selected, onchange) {
    const byArea = new Map();
    for (const light of this.data.lights) {
      const key = this.area(light.area_id) ? light.area_id : '';
      if (!byArea.has(key)) byArea.set(key, []);
      byArea.get(key).push(light);
    }
    const order = [...this.data.areas.map(a => a.id).filter(id => byArea.has(id)), ...(byArea.has('') ? [''] : [])];
    return el('div', {class: 'checks'}, order.map(areaId => [
      el('div', {class: 'area'}, areaId ? this.area(areaId).name : 'No room'),
      byArea.get(areaId).map(light => el('label', {},
        el('input', {type: 'checkbox', checked: selected.includes(light.entity_id),
          onchange: e => onchange(light.entity_id, e.target.checked)}), light.name)),
    ]));
  }

  toggle(list, value, on) {
    const index = list.indexOf(value);
    if (on && index < 0) list.push(value);
    if (!on && index >= 0) list.splice(index, 1);
  }

  lightSequenceForm(item) {
    const steps = el('div', {class: 'steps'}, item.steps.map((step, i) => this.stepRow(item, step, i)));
    return [
      el('div', {class: 'inline'},
        el('label', {}, el('input', {type: 'checkbox', checked: item.loop, onchange: e => { item.loop = e.target.checked; }}), 'Loop until stopped'),
        el('label', {}, 'When it ends',
          el('select', {onchange: e => { item.on_finish = e.target.value; }},
            el('option', {value: 'keep', selected: item.on_finish !== 'restore'}, 'keep the last step'),
            el('option', {value: 'restore', selected: item.on_finish === 'restore'}, 'restore the lights')))),
      el('h2', {}, 'Steps'),
      el('div', {class: 'note'}, 'Each step fades in over its transition, then holds. Stopping a sequence always restores the lights.'),
      steps,
      el('div', {class: 'bar'}, el('button', {class: 'act', type: 'button', onclick: () => {
        item.steps.push(clone(item.steps[item.steps.length - 1] || {mode: 'hs', hs: [0, 100], brightness: 100, transition: 1, hold: 1}));
        this.render();
      }}, icon('plus'), 'Add step')),
      el('h2', {}, 'Paired lights'),
      el('div', {class: 'note'}, 'Where this sequence is offered and what Play uses here. Leave all unticked to offer it on every light.'),
      this.lightChecks(item.lights, (entityId, on) => this.toggle(item.lights, entityId, on)),
    ];
  }

  stepRow(item, step, i) {
    const chip = el('span', {class: 'chip', style: `background:${stepColor(step)}`});
    const refresh = () => { chip.style.background = stepColor(step); };
    const number = (label, key, min, max, stepSize = 0.1, parse = Number) => el('label', {}, label,
      el('input', {type: 'number', min, max, step: stepSize, value: step[key] ?? '', required: true,
        oninput: e => { step[key] = parse(e.target.value); refresh(); }}));
    const fields = [];
    if (step.mode === 'hs') {
      step.hs = step.hs || [0, 100];
      fields.push(el('label', {}, 'Hue', el('input', {type: 'range', min: 0, max: 360, value: step.hs[0],
        oninput: e => { step.hs[0] = Number(e.target.value); refresh(); }})));
      fields.push(el('label', {}, 'Saturation %', el('input', {type: 'number', min: 0, max: 100, value: step.hs[1],
        oninput: e => { step.hs[1] = Number(e.target.value); refresh(); }})));
    } else if (step.mode === 'rgb') {
      step.rgb = step.rgb || [255, 160, 60];
      fields.push(el('label', {}, 'Color', el('input', {type: 'color', value: rgbToHex(step.rgb),
        oninput: e => { step.rgb = hexToRgb(e.target.value); refresh(); }})));
    } else if (step.mode === 'color_temp') {
      step.kelvin = step.kelvin || 3000;
      fields.push(number('Kelvin', 'kelvin', 1000, 10000, 50, v => parseInt(v, 10)));
    }
    if (step.mode !== 'off') {
      step.brightness = step.brightness ?? 100;
      fields.push(number('Brightness %', 'brightness', 1, 100, 1, v => parseInt(v, 10)));
    }
    const move = delta => {
      const [moved] = item.steps.splice(i, 1);
      item.steps.splice(i + delta, 0, moved);
      this.render();
    };
    return el('div', {class: 'step'},
      el('span', {class: 'num'}, i + 1), chip,
      el('label', {}, 'Mode', el('select', {onchange: e => { step.mode = e.target.value; this.render(); }},
        MODES.map(([value, label]) => el('option', {value, selected: step.mode === value}, label)))),
      fields,
      number('Transition s', 'transition', 0, 3600),
      number('Hold s', 'hold', 0, 86400),
      el('span', {class: 'tools'},
        iconButton('up', 'Move up', () => move(-1), {disabled: i === 0}),
        iconButton('down', 'Move down', () => move(1), {disabled: i === item.steps.length - 1}),
        iconButton('delete', 'Remove step', () => { item.steps.splice(i, 1); this.render(); }, {disabled: item.steps.length === 1})));
  }

  groupSequenceForm(item) {
    const offset = el('label', {class: 'field', style: item.mode === 'stagger' ? '' : 'display:none'},
      'Offset between lights (seconds)',
      el('input', {type: 'number', min: 0, max: 3600, step: 0.05, value: item.offset,
        oninput: e => { item.offset = Number(e.target.value); }}));
    const group = this.data.light_groups[item.group_id];
    return [
      el('label', {class: 'field'}, 'Light sequence',
        el('select', {required: true, onchange: e => { item.light_sequence = e.target.value; }},
          this.list('light_sequences').map(s => el('option', {value: s.id, selected: s.id === item.light_sequence}, s.name)))),
      el('label', {class: 'field'}, 'Members play',
        el('select', {onchange: e => { item.mode = e.target.value; offset.style.display = item.mode === 'stagger' ? '' : 'none'; }},
          el('option', {value: 'sync', selected: item.mode !== 'stagger'}, 'in sync'),
          el('option', {value: 'stagger', selected: item.mode === 'stagger'}, 'staggered (chase)'))),
      offset,
      group ? el('div', {class: 'note'}, `Order: ${group.lights.map(e => this.lightName(e)).join(' → ')}`) : null,
    ];
  }

  pick(options, value, onchange) {
    return el('select', {onchange: e => onchange(e.target.value || null)},
      el('option', {value: '', selected: !value}, '— nothing —'),
      options.map(s => el('option', {value: s.id, selected: s.id === value}, s.name)));
  }

  roomSequenceForm(item) {
    const rows = [];
    for (const group of this.groupsIn(item.area_id)) {
      const key = `group:${group.id}`;
      rows.push(el('div', {class: 'who'}, icon('group'), el('span', {}, group.name)),
        this.pick(this.list('group_sequences').filter(s => s.group_id === group.id), item.assignments[key],
          v => { if (v) item.assignments[key] = v; else delete item.assignments[key]; }));
    }
    for (const light of this.lightsIn(item.area_id)) {
      const key = `light:${light.entity_id}`;
      rows.push(el('div', {class: 'who'}, icon('light'), el('span', {}, light.name)),
        this.pick(this.lightSequencesFor(light.entity_id), item.assignments[key],
          v => { if (v) item.assignments[key] = v; else delete item.assignments[key]; }));
    }
    return [
      el('h2', {}, `In ${this.area(item.area_id)?.name || 'this room'}`),
      el('div', {class: 'note'}, 'A light’s own choice wins over its group’s.'),
      rows.length ? el('div', {class: 'assign'}, rows) : el('div', {class: 'empty'}, 'This room has no lights.'),
    ];
  }

  roomPicks(areas, rooms) {
    const rows = areas.map(areaId => this.area(areaId)).filter(Boolean).flatMap(area => [
      el('div', {class: 'who'}, icon('room'), el('span', {}, area.name)),
      this.pick(this.list('room_sequences').filter(s => s.area_id === area.id), rooms[area.id],
        v => { if (v) rooms[area.id] = v; else delete rooms[area.id]; }),
    ]);
    return rows.length ? el('div', {class: 'assign'}, rows) : el('div', {class: 'empty'}, 'No rooms.');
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
      groups.length ? el('div', {class: 'assign'}, groups.flatMap(g => [
        el('div', {class: 'who'}, icon(g.floor ? 'floor' : 'rooms'), el('span', {}, g.name)),
        this.pick(this.list('room_group_sequences').filter(s => s.room_group === g.id), parts[`room_group:${g.id}`],
          v => { if (v) parts[`room_group:${g.id}`] = v; else delete parts[`room_group:${g.id}`]; }),
      ])) : el('div', {class: 'note'}, 'No room group has a sequence yet.'),
      el('h2', {}, 'Rooms'),
      el('div', {class: 'note'}, 'A room’s own choice wins over its room group’s.'),
      roomRows,
    ];
  }

  lightGroupForm(item) {
    return [
      el('label', {class: 'field'}, 'Shown in room',
        el('select', {onchange: e => { item.area_id = e.target.value || null; }},
          el('option', {value: '', selected: !item.area_id}, 'No room'),
          this.data.areas.map(a => el('option', {value: a.id, selected: a.id === item.area_id}, a.name)))),
      el('div', {class: 'note'}, 'Room sequences can use groups shown in their room. Members can be anywhere; the order you tick them is the chase order.'),
      el('h2', {}, 'Members'),
      this.lightChecks(item.lights, (entityId, on) => this.toggle(item.lights, entityId, on)),
    ];
  }

  roomGroupForm(item) {
    return [
      el('h2', {}, 'Rooms'),
      el('div', {class: 'note'}, 'Floors from Home Assistant are already offered as room groups.'),
      el('div', {class: 'checks'}, this.data.areas.map(area => el('label', {},
        el('input', {type: 'checkbox', checked: item.areas.includes(area.id),
          onchange: e => this.toggle(item.areas, area.id, e.target.checked)}), area.name))),
    ];
  }

  // ---- render ----------------------------------------------------------------------------
  render() {
    const root = this.shadowRoot;
    const scroll = root.querySelector('main')?.scrollTop;
    const treeScroll = root.querySelector('nav')?.scrollTop;
    root.innerHTML = '';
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
