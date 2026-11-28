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
.effects{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-top:8px}
.effect{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;padding:10px 12px;border-radius:12px;
  border:1px solid var(--divider-color,rgba(127,127,127,.3));background:none;color:var(--primary-text-color);cursor:pointer;font:inherit}
.effect ha-icon{--mdc-icon-size:22px;color:var(--secondary-text-color);margin-bottom:4px}
.effect-name{font-weight:500;font-size:14px}
.effect-about{font-size:12px;color:var(--secondary-text-color);line-height:1.3}
.effect[aria-checked="true"]{border-color:var(--primary-color);background:rgba(var(--rgb-primary-color,3,169,244),.12)}
.effect[aria-checked="true"] ha-icon{color:var(--primary-color)}
.effect:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
.preview-row{display:flex;align-items:center;gap:12px;margin-top:16px}
.preview-label{font-size:13px;color:var(--secondary-text-color)}
.preview{display:flex;flex-wrap:wrap;gap:10px}
.lamp{width:26px;height:26px;border-radius:50%;background:#1c1c1c;border:1px solid var(--divider-color,rgba(127,127,127,.3))}
.timeline{margin-top:4px;user-select:none;-webkit-user-select:none}
.tl-label{font-size:12px;color:var(--secondary-text-color);margin:12px 0 4px}
.tl-bar{position:relative;height:48px;border-radius:10px;cursor:copy;touch-action:none;
  border:1px solid var(--divider-color,rgba(127,127,127,.3));background-color:var(--secondary-background-color)}
.tl-point{position:absolute;top:50%;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;padding:0;cursor:grab;
  touch-action:none;border:2px solid var(--card-background-color,#fff);box-shadow:0 0 0 1px rgba(0,0,0,.4)}
.tl-point.on{width:30px;height:30px;margin:-15px 0 0 -15px;border-color:var(--primary-text-color)}
.tl-point:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
.tl-hold{position:absolute;bottom:-8px;width:10px;height:16px;margin-left:-5px;border-radius:4px;cursor:ew-resize;
  touch-action:none;background:var(--primary-text-color);opacity:.55}
.tl-hold:hover{opacity:.9}
.tl-lane{position:relative;height:64px;border-radius:10px;border:1px solid var(--divider-color,rgba(127,127,127,.3));
  background:var(--secondary-background-color)}
.tl-lane svg{position:absolute;inset:0;width:100%;height:100%}
.tl-line{fill:none;stroke:var(--primary-color);stroke-width:2;vector-effect:non-scaling-stroke}
.tl-dot{position:absolute;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;cursor:ns-resize;touch-action:none;
  background:var(--primary-color);border:2px solid var(--card-background-color,#fff)}
.tl-dot.on{width:18px;height:18px;margin:-9px 0 0 -9px}
.tl-ticks{position:relative;height:20px;margin-top:4px;font-size:11px;color:var(--secondary-text-color)}
.tl-ticks span{position:absolute;transform:translateX(-50%);white-space:nowrap}
.tl-ticks span:first-child{transform:none}
.tl-ticks span:last-child:not(:first-child){transform:translateX(-100%)}
.point{margin-top:12px;padding:8px 12px 16px;border-radius:12px;border:1px solid var(--divider-color,rgba(127,127,127,.2))}
.point .timing{margin-top:16px}
.color-setting{margin-top:16px}
.palette{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:12px}
.chip-color{width:32px;height:32px;border-radius:50%;padding:0;cursor:pointer;border:2px solid var(--card-background-color,#fff);
  box-shadow:0 0 0 1px rgba(0,0,0,.4)}
.chip-color.on{box-shadow:0 0 0 2px var(--primary-color)}
.badge{font-size:11px;font-weight:500;padding:2px 8px;border-radius:10px;margin-left:8px;vertical-align:1px;
  background:var(--secondary-background-color);color:var(--secondary-text-color)}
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
  .step-head{gap:4px}
  .step-head button.icon{width:36px;height:36px}
  .step-title{overflow:hidden;text-overflow:ellipsis}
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


// ---- effects ---------------------------------------------------------------------------------
// [value, name, icon, what it does]. Defaults match the integration's (model.clean_params).
const EFFECTS = [
  ['flow', 'Flow', 'mdi:chart-timeline-variant', 'Your own colours over time'],
  ['color_loop', 'Colour loop', 'mdi:palette', 'Round the colour wheel'],
  ['breathe', 'Breathe', 'mdi:sine-wave', 'Brightness rises and falls'],
  ['candle', 'Candle', 'mdi:candle', 'Warm, random flicker'],
  ['twinkle', 'Twinkle', 'mdi:shimmer', 'Random colours from a palette'],
  ['sunrise', 'Sunrise', 'mdi:weather-sunset-up', 'Slow wake-up or wind-down'],
  ['strobe', 'Strobe', 'mdi:alarm-light-outline', 'Flashes, then puts lights back'],
  ['native', 'Built-in effect', 'mdi:lightbulb-auto-outline', 'The light’s own effects'],
];
const EFFECT_NAME = Object.fromEntries(EFFECTS.map(([value, name]) => [value, name]));
const EFFECT_DEFAULTS = {
  flow: {},
  color_loop: {period: 30, saturation: 100, brightness: 100, direction: 'forward'},
  breathe: {color: {mode: 'hs', hs: [30, 100]}, low: 10, high: 100, period: 6},
  candle: {tone: 'candle', brightness: 60, flicker: 40, speed: 1},
  twinkle: {colors: [{mode: 'hs', hs: [0, 100]}, {mode: 'hs', hs: [230, 100]}, {mode: 'hs', hs: [45, 100]}],
    interval: 4, fade: 1.5, low: 60, high: 100},
  sunrise: {direction: 'sunrise', duration: 1800, brightness: 100},
  strobe: {color: {mode: 'hs', hs: [0, 100]}, brightness: 100, flashes: 5, on: 0.5, off: 0.5},
  native: {effect: '', brightness: null, duration: 0},
};
const COLOR_MODES = STEP_MODES.slice(0, 2);
const DEFAULT_STEPS = [{mode: 'hs', hs: [30, 100], brightness: 100, transition: 1, hold: 1},
  {mode: 'hs', hs: [280, 100], brightness: 100, transition: 1, hold: 1}];
const FADE_IN = 'rgb(60,60,60)'; // What a light fades in from, on the timeline.
const SUNRISE_PATH = [[0, {mode: 'hs', hs: [0, 100]}, 0.01], [0.25, {mode: 'hs', hs: [12, 100]}, 0.08],
  [0.5, {mode: 'hs', hs: [28, 90]}, 0.3], [0.75, {mode: 'color_temp', kelvin: 2700}, 0.65],
  [1, {mode: 'color_temp', kelvin: 4000}, 1]];

function haIcon(name) {
  const node = document.createElement('ha-icon');
  node.icon = name;
  return node;
}

const r2 = x => Math.round(x * 100) / 100;
const round1 = x => Math.round(x * 10) / 10;
const clamp = (x, low, high) => Math.min(high, Math.max(low, x));

// Roughly how a white of `k` kelvin looks: amber at 2000 K, neutral near 6500 K, bluish above.
function kelvinRgb(k) {
  if (k <= 6500) {
    const t = clamp((k - 1800) / 4700, 0, 1);
    return [255, 150 + 105 * t, 70 + 185 * t];
  }
  const u = clamp((k - 6500) / 3500, 0, 1);
  return [255 - 50 * u, 255 - 25 * u, 255];
}

// The colour a step or colour setting shows; `dim` darkens it by its brightness.
function stepRgb(step, dim = true) {
  if (!step || step.mode === 'off') return [28, 28, 28];
  let rgb = [240, 214, 170];
  if (step.mode === 'hs') rgb = hsToRgb(step.hs || [0, 0]);
  else if (step.mode === 'color_temp') rgb = kelvinRgb(step.kelvin || 3000);
  else if (step.mode === 'effect') rgb = [170, 120, 255];
  const b = dim ? 0.2 + 0.8 * ((step.brightness ?? 100) / 100) : 1;
  return rgb.map(c => Math.round(c * b));
}
const css = rgb => `rgb(${rgb.map(Math.round).join(',')})`;
const pureColor = step => css(stepRgb(step, false));

// ---- flow timeline -------------------------------------------------------------------------
// A step fades in over `transition`, then holds. On the timeline it is a point reached at
// `arrive`, held until `end`; the next step's fade starts there.
function flowTimes(steps) {
  let t = 0;
  return steps.map(s => {
    const arrive = t + (Number(s.transition) || 0);
    const end = arrive + (Number(s.hold) || 0);
    t = end;
    return {arrive, end};
  });
}

function setTimes(steps, times) {
  let previous = 0;
  steps.forEach((s, i) => {
    s.transition = r2(Math.max(0, times[i].arrive - previous));
    s.hold = r2(Math.max(0, times[i].end - times[i].arrive));
    previous = times[i].end;
  });
}

function movePoint(steps, i, t) {
  const times = flowTimes(steps);
  const start = i ? times[i - 1].end : 0;
  const point = times[i];
  const hold = point.end - point.arrive; // The point carries its hold with it.
  const next = i < times.length - 1 ? times[i + 1].arrive : Infinity;
  point.arrive = clamp(t, start, next - hold);
  point.end = point.arrive + hold;
  setTimes(steps, times);
}

function moveHoldEnd(steps, i, t) {
  const times = flowTimes(steps);
  const next = i < times.length - 1 ? times[i + 1].arrive : 86400;
  times[i].end = clamp(t, times[i].arrive, next);
  setTimes(steps, times);
}

// Adds a point at `t` seconds, splitting the fade or hold there; returns its index.
function addPoint(steps, t) {
  const times = flowTimes(steps);
  const total = times.length ? times[times.length - 1].end : 0;
  if (t >= total) {
    steps.push({...clone(steps[steps.length - 1]), transition: r2(Math.max(0.1, t - total)), hold: 0});
    return steps.length - 1;
  }
  for (let i = 0; i < steps.length; i++) {
    const {arrive, end} = times[i];
    if (t < arrive) {
      const start = i ? times[i - 1].end : 0;
      const point = {...clone(steps[i]), transition: r2(t - start), hold: 0};
      if (i && steps[i - 1].brightness && steps[i].brightness) {
        const k = (t - start) / Math.max(0.01, arrive - start);
        point.brightness = Math.round(steps[i - 1].brightness + (steps[i].brightness - steps[i - 1].brightness) * k);
      }
      steps[i].transition = r2(arrive - t);
      steps.splice(i, 0, point);
      return i;
    }
    if (t <= end) {
      const point = {...clone(steps[i]), transition: 0, hold: r2(end - t)};
      steps[i].hold = r2(t - arrive);
      steps.splice(i + 1, 0, point);
      return i + 1;
    }
  }
  return steps.length - 1;
}

function niceStep(span) {
  return [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600, 7200].find(s => span / s <= 8) || 14400;
}

function flowSummary(item) {
  const times = flowTimes(item.steps);
  const total = times.length ? times[times.length - 1].end : 0;
  return `${item.steps.length} point${item.steps.length === 1 ? '' : 's'} · ${seconds(total)}${item.loop ? ', then repeats' : ''}`;
}

// ---- preview ---------------------------------------------------------------------------------
// The same effects as the integration plays (model.stream), simplified, for the panel's preview.
// Long ones (sunrise) are sped up, and ones that end start over after a pause.
function* previewStream(item, index) {
  const p = {...EFFECT_DEFAULTS[item.effect || 'flow'], ...(item.params || {})};
  const step = (color, brightness, transition, hold) => ({...color, brightness, transition, hold});
  const rand = (low, high) => low + Math.random() * (high - low);
  switch (item.effect || 'flow') {
    case 'flow': {
      const steps = item.steps || [];
      if (!steps.length) return;
      for (;;) {
        yield* steps;
        if (!item.loop) yield {...steps[steps.length - 1], transition: 0, hold: 1.5};
      }
    }
    case 'color_loop': {
      const rounds = clamp(Math.floor(p.period), 6, 36);
      for (let hue = 0; ; hue += (p.direction === 'reverse' ? -1 : 1) * 360 / rounds) {
        yield step({mode: 'hs', hs: [((hue % 360) + 360) % 360, p.saturation]}, p.brightness, p.period / rounds, 0);
      }
    }
    case 'breathe':
      for (;;) {
        yield step(p.color, p.high, p.period / 2, 0);
        yield step(p.color, p.low, p.period / 2, 0);
      }
    case 'candle':
      for (;;) {
        const s = Math.max(0.3, p.speed * rand(0.5, 1.5));
        const fire = p.tone === 'fire';
        yield step({mode: 'hs', hs: [fire ? rand(2, 30) : rand(24, 34), fire ? 100 : rand(85, 100)]},
          p.brightness * (1 - (p.flicker / 100) * Math.random()), s * 0.7, s * 0.3);
      }
    case 'twinkle': {
      let last = -1;
      yield {mode: 'off', transition: 0, hold: Math.random() * p.interval};
      for (;;) {
        const choices = p.colors.map((_, i) => i).filter(i => i !== last);
        last = choices.length ? choices[Math.floor(Math.random() * choices.length)] : 0;
        const s = Math.max(0.3, p.interval * rand(0.5, 1.5));
        yield step(p.colors[last], rand(p.low, p.high), Math.min(p.fade, s), Math.max(0, s - p.fade));
      }
    }
    case 'sunrise': {
      const path = p.direction === 'sunset' ? SUNRISE_PATH.slice().reverse().map(([t, c, b]) => [1 - t, c, b]) : SUNRISE_PATH;
      for (;;) {
        yield step(path[0][1], path[0][2] * p.brightness, 0.3, 0.3);
        for (let i = 1; i < path.length; i++) yield step(path[i][1], path[i][2] * p.brightness, (path[i][0] - path[i - 1][0]) * 8, 0);
        if (p.direction === 'sunset') yield {mode: 'off', transition: 1, hold: 1.5};
        else yield step(path[path.length - 1][1], p.brightness, 0, 1.5);
      }
    }
    case 'strobe':
      for (;;) {
        for (let i = 0; i < p.flashes; i++) {
          yield step(p.color, p.brightness, 0, p.on);
          yield {mode: 'off', transition: 0, hold: p.off};
        }
        yield {mode: 'brightness', brightness: 40, transition: 0.3, hold: 1.5}; // "Put back."
      }
    default:
      return;
  }
}

class PreviewPlayer {
  constructor(steps) {
    this.steps = steps;
    this.from = this.to = [28, 28, 28];
    this.start = this.fade = 0;
    this.until = null;
  }

  color(now) {
    if (this.until === null) this.until = now;
    for (let guard = 0; now >= this.until && guard < 100; guard++) {
      const {value, done} = this.steps.next();
      if (done) { this.until = Infinity; break; }
      this.from = this.to;
      this.to = stepRgb(value);
      this.start = this.until;
      this.fade = Math.max(0, Number(value.transition) || 0);
      this.until = this.start + this.fade + Math.max(0, Number(value.hold) || 0);
      if (this.until === this.start) this.until += 0.05;
    }
    const k = this.fade ? clamp((now - this.start) / this.fade, 0, 1) : 1;
    return css(this.from.map((c, i) => c + (this.to[i] - c) * k));
  }
}

// A few colours for the sequence list's swatch strip.
function sampleColors(item) {
  if ((item.effect || 'flow') === 'flow') {
    return (item.steps || []).map(s => [css(stepRgb(s)), Math.max(0.2, (Number(s.transition) || 0) + (Number(s.hold) || 0))]);
  }
  if (item.effect === 'native') return [['rgb(170,120,255)', 1], ['rgb(80,200,255)', 1], ['rgb(255,150,60)', 1]];
  const steps = previewStream(item, 0);
  const out = [];
  for (let i = 0; i < 12; i++) {
    const {value, done} = steps.next();
    if (done) break;
    if (value.mode !== 'off' || item.effect === 'strobe') out.push([css(stepRgb(value)), 1]);
  }
  return out;
}

function effectSummary(item) {
  const p = {...EFFECT_DEFAULTS[item.effect], ...(item.params || {})};
  switch (item.effect) {
    case 'color_loop': return `Colour loop · ${seconds(p.period)} per round`;
    case 'breathe': return `Breathe · ${seconds(p.period)} per breath`;
    case 'candle': return `${p.tone === 'fire' ? 'Fire' : 'Candle'} · flicker ${p.flicker}%`;
    case 'twinkle': return `Twinkle · ${p.colors.length} colours, about every ${seconds(p.interval)}`;
    case 'sunrise': return `${p.direction === 'sunset' ? 'Sunset' : 'Sunrise'} · ${seconds(p.duration)}`;
    case 'strobe': return `Strobe · ${p.flashes} flash${p.flashes === 1 ? '' : 'es'}, then back`;
    case 'native': return `Built-in effect “${p.effect}”${p.duration ? ` · ${seconds(p.duration)}` : ''}`;
    default: return '';
  }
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
    this._selectors = this._selectors.filter(node => node.isConnected);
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
      const paired = s.lights.length ? `paired with ${s.lights.map(e => this.lightName(e)).join(', ')}` : 'any light';
      const what = (s.effect || 'flow') === 'flow' ? `Flow · ${flowSummary(s)}` : effectSummary(s);
      return `${what} · ${paired}`;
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
      light_sequences: {name: '', effect: 'flow', params: {}, loop: false, on_finish: 'keep',
        lights: type === 'light' ? [id] : [], steps: clone(DEFAULT_STEPS)},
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
        el('div', {class: 'name'}, s.name, s.system ? el('span', {class: 'badge', title: 'Only for actions and automations'}, 'System') : null,
          playing ? el('span', {class: 'playing'}, 'playing') : null),
        el('div', {class: 'sub'}, this.summary(collection, s)),
        collection === 'light_sequences' ? el('div', {class: 'swatches'}, sampleColors(s).map(([color, weight]) =>
          el('span', {style: `background:${color};flex:${weight}`}))) : null),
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
          {label: 'Name', required: true}),
        Object.values(COLLECTION).includes(collection) ? this.sel({boolean: {}}, !!item.system,
          v => { item.system = !!v; }, {label: 'System sequence',
            helper: 'Only for actions and automations (by its ID or name): not offered in light popups or as a select entity.'})
          : null),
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
    item.effect = item.effect || 'flow';
    item.params = {...EFFECT_DEFAULTS[item.effect], ...(item.params || {})};
    const cards = el('div', {class: 'effects', role: 'radiogroup', 'aria-label': 'Effect'}, EFFECTS.map(([value, name, mdi, about]) =>
      el('button', {type: 'button', class: 'effect', role: 'radio', 'aria-checked': String(item.effect === value),
        onclick: () => {
          if (item.effect === value) return;
          item.effect = value;
          item.params = clone(EFFECT_DEFAULTS[value] || {});
          if (value === 'flow' && !item.steps?.length) item.steps = clone(DEFAULT_STEPS);
          this.render();
        }},
      haIcon(mdi), el('span', {class: 'effect-name'}, name), el('span', {class: 'effect-about'}, about))));
    const body = item.effect === 'flow' ? this.flowEditor(item) : this.effectSettings(item);
    return [
      el('h2', {}, 'Effect'),
      cards,
      item.effect === 'native' ? null : this.preview(item),
      body,
      el('h2', {}, 'Paired lights'),
      this.lightPicker(item.lights, v => { item.lights = v; }, 'Lights',
        'Where this sequence is offered and what Play uses. Leave empty to offer it on every light.'),
    ];
  }

  // A row of lamps that plays the sequence in the panel, so you see it before saving.
  preview(item) {
    const lamps = Array.from({length: 6}, () => el('span', {class: 'lamp'}));
    const box = el('div', {class: 'preview', 'aria-hidden': 'true'}, lamps);
    const players = lamps.map(() => null);
    let last = 0;
    const tick = now => {
      if (!box.isConnected) return;
      if (now - last > 40) {
        last = now;
        lamps.forEach((lamp, i) => {
          if (!players[i]) players[i] = new PreviewPlayer(previewStream(item, i));
          lamp.style.background = players[i].color(now / 1000);
        });
      }
      requestAnimationFrame(tick);
    };
    this._restartPreview = () => players.fill(null);
    requestAnimationFrame(tick);
    return el('div', {class: 'preview-row'}, el('span', {class: 'preview-label'}, 'Preview'), box);
  }

  changed() { if (this._restartPreview) this._restartPreview(); }

  // ---- flow: colour points on a timeline ----------------------------------------------------
  flowEditor(item) {
    if (!item.steps?.length) item.steps = clone(DEFAULT_STEPS);
    const editor = this.editor;
    if (editor.point === undefined || editor.point >= item.steps.length) editor.point = 0;
    const timeline = el('div', {class: 'timeline'});
    const pointPanel = el('div', {class: 'point'});
    const total = el('span', {class: 'total'});
    const redraw = () => {
      total.textContent = flowSummary(item);
      this.drawTimeline(item, timeline, redraw, redrawPoint);
      this.changed();
    };
    const redrawPoint = () => { pointPanel.replaceChildren(...this.pointEditor(item, redraw, redrawPoint)); redraw(); };
    redrawPoint();
    return [
      el('div', {class: 'bar'}, el('h2', {style: 'margin:16px 0 0'}, 'Timeline'), el('span', {class: 'spacer'}), total),
      el('div', {class: 'note'}, 'Click the bar to add a point. Drag a point to change when it’s reached, and drag the '
        + 'small handle after it to hold the colour. The light fades from one point to the next.'),
      timeline,
      pointPanel,
      el('div', {class: 'fields two'},
        this.sel({boolean: {}}, !!item.loop, v => { item.loop = !!v; this.render(); }, {label: 'Loop until stopped'}),
        item.loop ? null : this.sel({select: {mode: 'dropdown', options: [
          {value: 'keep', label: 'Keep the last colour'}, {value: 'restore', label: 'Put the lights back'}]}},
        item.on_finish === 'restore' ? 'restore' : 'keep', v => { item.on_finish = v || 'keep'; },
        {label: 'When it ends', required: true})),
    ];
  }

  drawTimeline(item, box, redraw, redrawPoint) {
    const editor = this.editor;
    const times = flowTimes(item.steps);
    const end = times.length ? times[times.length - 1].end : 0;
    // The scale stays put while dragging, so the point stays under the pointer.
    const span = editor.dragSpan || Math.max(4, end * 1.15, end + 2);
    const pct = t => `${(t / span) * 100}%`;
    const steps = item.steps;
    // The colour bar: each point's colour at its arrival, held to its end, fading to the next.
    const stops = [`${FADE_IN} 0%`];
    times.forEach(({arrive, end: e}, i) => {
      const c = pureColor(steps[i]);
      stops.push(`${c} ${pct(arrive)}`, `${c} ${pct(e)}`);
    });
    stops.push(`transparent ${pct(end)}`, 'transparent 100%');
    const bar = el('div', {class: 'tl-bar', style: `background:linear-gradient(90deg,${stops.join(',')})`,
      title: 'Click to add a point'});
    const timeAt = clientX => {
      // Measure the bar on screen now: dragging redraws it, which replaces this one.
      const r = (box.querySelector('.tl-bar') || bar).getBoundingClientRect();
      if (!r.width) return 0;
      return Math.max(0, Math.round(((clientX - r.left) / r.width) * span * 10) / 10);
    };
    bar.addEventListener('pointerdown', event => {
      if (event.target !== bar) return;
      editor.point = addPoint(steps, timeAt(event.clientX));
      redrawPoint();
    });
    const drag = (handle, onMove) => handle.addEventListener('pointerdown', event => {
      event.stopPropagation();
      event.preventDefault();
      editor.dragSpan = span;
      const move = e => { onMove(timeAt(e.clientX)); redraw(); };
      const up = () => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
        editor.dragSpan = null;
        redrawPoint();
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
    });
    times.forEach(({arrive, end: e}, i) => {
      const point = el('button', {type: 'button', class: `tl-point${i === editor.point ? ' on' : ''}`,
        style: `left:${pct(arrive)};background:${pureColor(steps[i])}`,
        'aria-label': `Point ${i + 1} at ${round1(arrive)} seconds`, title: `${round1(arrive)} s`,
        onclick: () => { editor.point = i; redrawPoint(); },
        onkeydown: event => {
          const delta = {ArrowLeft: -0.1, ArrowRight: 0.1}[event.key];
          if (delta) { event.preventDefault(); movePoint(steps, i, arrive + delta); redraw(); }
          if ((event.key === 'Delete' || event.key === 'Backspace') && steps.length > 1) {
            steps.splice(i, 1); editor.point = Math.max(0, i - 1); redrawPoint();
          }
        }});
      drag(point, t => { editor.point = i; movePoint(steps, i, t); });
      const holdEnd = el('span', {class: 'tl-hold', style: `left:${pct(e)}`, title: `Hold until ${round1(e)} s`});
      drag(holdEnd, t => moveHoldEnd(steps, i, t));
      bar.append(point, holdEnd);
    });
    // Brightness lane: one line through every point; drag a dot up or down.
    const lane = el('div', {class: 'tl-lane'});
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 1000 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    const level = s => (s.mode === 'off' ? 0 : s.brightness ?? 100);
    const xy = [[0, 100 - level(steps[0])]];
    times.forEach(({arrive, end: e}, i) => xy.push([(arrive / span) * 1000, 100 - level(steps[i])],
      [(e / span) * 1000, 100 - level(steps[i])]));
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    line.setAttribute('points', xy.map(p => p.join(',')).join(' '));
    line.setAttribute('class', 'tl-line');
    svg.append(line);
    lane.append(svg);
    times.forEach(({arrive}, i) => {
      if (steps[i].mode === 'off') return;
      const dot = el('span', {class: `tl-dot${i === editor.point ? ' on' : ''}`,
        style: `left:${pct(arrive)};top:${100 - level(steps[i])}%`, title: `Brightness ${level(steps[i])}%`});
      dot.addEventListener('pointerdown', event => {
        event.preventDefault();
        editor.point = i;
        const r = lane.getBoundingClientRect();
        const move = e => {
          steps[i].brightness = Math.max(1, Math.min(100, Math.round(100 - ((e.clientY - r.top) / r.height) * 100)));
          redraw();
        };
        const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); redrawPoint(); };
        addEventListener('pointermove', move);
        addEventListener('pointerup', up);
      });
      lane.append(dot);
    });
    const ticks = el('div', {class: 'tl-ticks'});
    const every = niceStep(span);
    for (let t = 0; t <= span + 1e-9; t += every) ticks.append(el('span', {style: `left:${pct(t)}`}, seconds(t)));
    box.replaceChildren(el('div', {class: 'tl-label'}, 'Colour'), bar, el('div', {class: 'tl-label'}, 'Brightness'), lane, ticks);
  }

  pointEditor(item, redraw, redrawPoint) {
    const editor = this.editor;
    const i = editor.point;
    const step = item.steps[i];
    const times = flowTimes(item.steps);
    const swatch = el('span', {class: 'swatch', style: `background:${pureColor(step)}`});
    const refresh = () => { swatch.style.background = pureColor(step); redraw(); };
    return [
      el('div', {class: 'step-head'}, swatch,
        el('span', {class: 'step-title'}, `Point ${i + 1} · ${round1(times[i].arrive)} s`), el('span', {class: 'spacer'}),
        iconButton('up', 'Previous point', () => { editor.point = i - 1; redrawPoint(); }, {disabled: i === 0}),
        iconButton('down', 'Next point', () => { editor.point = i + 1; redrawPoint(); }, {disabled: i === item.steps.length - 1}),
        iconButton('copy', 'Duplicate point', () => {
          item.steps.splice(i + 1, 0, {...clone(step), transition: 1}); editor.point = i + 1; redrawPoint();
        }),
        iconButton('delete', 'Remove point', () => {
          item.steps.splice(i, 1); editor.point = Math.max(0, i - 1); redrawPoint();
        }, {disabled: item.steps.length === 1})),
      this.colorChooser(step, refresh, () => redrawPoint(), STEP_MODES),
      el('div', {class: 'timing'},
        this.sel({number: {min: 0, max: 3600, step: 0.1, mode: 'box', unit_of_measurement: 's'}}, step.transition,
          v => { step.transition = Number(v) || 0; redraw(); }, {label: 'Fade in'}),
        this.sel({number: {min: 0, max: 86400, step: 0.1, mode: 'box', unit_of_measurement: 's'}}, step.hold,
          v => { step.hold = Number(v) || 0; redraw(); }, {label: 'Hold'})),
    ];
  }

  // Colour, white, brightness-only or off for `target` (a step or a colour setting).
  colorChooser(target, refresh, rerender, modes) {
    const chips = el('div', {class: 'modes', role: 'radiogroup', 'aria-label': 'Colour type'},
      modes.map(([value, label, iconName]) => el('button', {type: 'button', class: 'mode', role: 'radio',
        'aria-checked': String(target.mode === value), onclick: () => {
          target.mode = value;
          if (value === 'hs' && !target.hs) target.hs = [30, 100];
          if (value === 'color_temp' && !target.kelvin) target.kelvin = 3000;
          if (value !== 'off' && 'brightness' in target && !target.brightness) target.brightness = 100;
          refresh();
          rerender();
        }}, icon(iconName), label)));
    const controls = [];
    if (target.mode === 'color_temp') {
      const label = () => `Color temperature · ${target.kelvin} K`;
      const temp = this.sel({color_temp: {unit: 'kelvin', min: Math.min(2000, target.kelvin), max: Math.max(6500, target.kelvin)}},
        target.kelvin, v => { target.kelvin = Math.round(Number(v) || 3000); temp.label = label(); refresh(); }, {label: label()});
      controls.push(temp);
    }
    if ('brightness' in target && target.mode !== 'off') {
      controls.push(this.sel({number: {min: 1, max: 100, step: 1, mode: 'slider', unit_of_measurement: '%'}},
        target.brightness ?? 100, v => { target.brightness = Math.round(Number(v) || 1); refresh(); }, {label: 'Brightness'}));
    }
    return el('div', {},
      modes.length > 1 ? chips : null,
      el('div', {class: `step-body${target.mode === 'hs' ? ' with-color' : ''}`},
        target.mode === 'hs' ? this.colorPicker(target, refresh) : null,
        controls.length ? el('div', {class: 'controls'}, controls) : null));
  }

  // ---- the generated effects --------------------------------------------------------------
  effectSettings(item) {
    const p = item.params;
    const changed = () => this.changed();
    const num = (key, label, min, max, step, unit, mode = 'box') => this.sel(
      {number: {min, max, step, mode, unit_of_measurement: unit}}, p[key],
      v => { p[key] = Number(v) || min; changed(); }, {label});
    const pick = (key, label, options) => this.sel({select: {mode: 'list', options}}, p[key],
      v => { if (v) { p[key] = v; changed(); } }, {label, required: true});
    const colorBox = (key, label) => el('div', {class: 'color-setting'}, el('div', {class: 'tl-label'}, label),
      this.colorChooser(p[key], changed, () => this.render(), COLOR_MODES));
    const note = text => el('div', {class: 'note'}, text);
    const forms = {
      color_loop: () => [
        note('Goes round the colour wheel. In a group set to “one after another”, each light is a step behind '
          + 'the previous one, so the colours travel along the group.'),
        el('div', {class: 'fields two'}, num('period', 'Time per round', 3, 3600, 1, 's'),
          pick('direction', 'Direction', [{value: 'forward', label: 'Red → yellow → green'},
            {value: 'reverse', label: 'Red → purple → blue'}])),
        el('div', {class: 'fields two'}, num('saturation', 'Saturation', 0, 100, 1, '%', 'slider'),
          num('brightness', 'Brightness', 1, 100, 1, '%', 'slider'))],
      breathe: () => [
        note('Brightness rises and falls, slowly, on one colour.'),
        colorBox('color', 'Colour'),
        el('div', {class: 'fields two'}, num('low', 'Lowest brightness', 1, 100, 1, '%', 'slider'),
          num('high', 'Highest brightness', 1, 100, 1, '%', 'slider'), num('period', 'Time per breath', 1, 600, 0.5, 's'))],
      candle: () => [
        note('Warm, random flicker. Every light flickers on its own, so a room of them looks like real candles.'),
        el('div', {class: 'fields two'}, pick('tone', 'Tone', [{value: 'candle', label: 'Candle: soft and warm'},
          {value: 'fire', label: 'Fire: deeper orange, livelier'}]),
        num('brightness', 'Brightness', 1, 100, 1, '%', 'slider'), num('flicker', 'Flicker strength', 0, 100, 1, '%', 'slider'),
        num('speed', 'Time per flicker', 0.4, 10, 0.1, 's'))],
      twinkle: () => [
        note('Every few seconds each light changes to another colour from the palette, at its own random moment.'),
        this.paletteEditor(p),
        el('div', {class: 'fields two'}, num('interval', 'Time between changes (about)', 1, 3600, 0.5, 's'),
          num('fade', 'Fade', 0, 60, 0.1, 's'), num('low', 'Lowest brightness', 1, 100, 1, '%', 'slider'),
          num('high', 'Highest brightness', 1, 100, 1, '%', 'slider'))],
      sunrise: () => [
        note('One long, smooth change: deep red to bright, cool white (sunrise), or back down and then off (sunset). '
          + 'It plays once.'),
        el('div', {class: 'fields two'}, pick('direction', 'Direction', [{value: 'sunrise', label: 'Sunrise: wake up'},
          {value: 'sunset', label: 'Sunset: wind down, then off'}]),
        this.sel({number: {min: 1, max: 240, step: 1, mode: 'box', unit_of_measurement: 'min'}}, Math.round(p.duration / 60),
          v => { p.duration = Math.max(10, (Number(v) || 1) * 60); changed(); }, {label: 'Duration'}),
        num('brightness', p.direction === 'sunset' ? 'Starting brightness' : 'Final brightness', 1, 100, 1, '%', 'slider'),
        p.direction === 'sunset' ? null : this.sel({select: {mode: 'dropdown', options: [
          {value: 'keep', label: 'Stay on'}, {value: 'restore', label: 'Put the lights back'}]}},
        item.on_finish === 'restore' ? 'restore' : 'keep', v => { item.on_finish = v || 'keep'; },
        {label: 'When it ends', required: true}))],
      strobe: () => [
        note('Flashes a colour a few times, then puts the lights back as they were. Good for doorbells and alerts '
          + '(make it a system sequence and start it from an automation). Smart bulbs can take only a few commands '
          + 'a second, so it can’t go faster than 0.3 s on or off.'),
        colorBox('color', 'Colour'),
        el('div', {class: 'fields two'}, num('flashes', 'Flashes', 1, 100, 1, ''), num('brightness', 'Brightness', 1, 100, 1, '%', 'slider'),
          num('on', 'On time', 0.3, 10, 0.1, 's'), num('off', 'Off time', 0.3, 10, 0.1, 's'))],
      native: () => this.nativeForm(item),
    };
    return forms[item.effect]();
  }

  paletteEditor(p) {
    const editor = this.editor;
    if (editor.swatch === undefined || editor.swatch >= p.colors.length) editor.swatch = 0;
    const current = p.colors[editor.swatch];
    return el('div', {class: 'color-setting'},
      el('div', {class: 'tl-label'}, 'Palette'),
      el('div', {class: 'palette'},
        p.colors.map((c, i) => el('button', {type: 'button', class: `chip-color${i === editor.swatch ? ' on' : ''}`,
          style: `background:${pureColor(c)}`, 'aria-label': `Colour ${i + 1}`, onclick: () => { editor.swatch = i; this.render(); }})),
        p.colors.length < 12 ? el('button', {type: 'button', class: 'act', onclick: () => {
          p.colors.push({mode: 'hs', hs: [Math.round(Math.random() * 360), 100]}); editor.swatch = p.colors.length - 1; this.render();
        }}, icon('plus'), 'Add colour') : null,
        p.colors.length > 1 ? iconButton('delete', 'Remove this colour', () => {
          p.colors.splice(editor.swatch, 1); editor.swatch = 0; this.render();
        }) : null),
      this.colorChooser(current, () => { this.shadowRoot.querySelector('.chip-color.on').style.background = pureColor(current); this.changed(); },
        () => this.render(), COLOR_MODES));
  }

  nativeForm(item) {
    const p = item.params;
    const lights = item.lights.length ? item.lights : Object.keys(this._hass.states).filter(e => e.startsWith('light.'));
    const effects = [...new Set(lights.flatMap(e => this._hass.states[e]?.attributes?.effect_list || []))]
      .filter(e => e && e !== 'None' && e !== 'off').sort((a, b) => a.localeCompare(b));
    return [
      el('div', {class: 'note'}, 'Starts an effect built into the lights themselves (Hue, WLED, LIFX, Govee and others). '
        + 'These are often the smoothest, because the light plays them on its own.'
        + (item.lights.length ? ' The list shows the effects of the paired lights.' : ' Pair lights below to list only their effects.')),
      el('div', {class: 'fields two'},
        effects.length
          ? this.sel({select: {mode: 'dropdown', custom_value: true, options: effects}}, p.effect || '',
            v => { p.effect = v || ''; }, {label: 'Effect', required: true})
          : this.sel({text: {}}, p.effect || '', v => { p.effect = v || ''; },
            {label: 'Effect name', helper: 'None of these lights lists any effects; type the name exactly.', required: true}),
        this.sel({number: {min: 0, max: 100, step: 1, mode: 'slider', unit_of_measurement: '%'}}, p.brightness || 0,
          v => { p.brightness = Number(v) || null; }, {label: 'Brightness', helper: '0 leaves it as it is.'}),
        this.sel({number: {min: 0, max: 86400, step: 1, mode: 'box', unit_of_measurement: 's'}}, p.duration || 0,
          v => { p.duration = Number(v) || 0; }, {label: 'Duration', helper: '0 plays it until stopped.'}),
        p.duration ? this.sel({select: {mode: 'dropdown', options: [{value: 'keep', label: 'Leave the effect on'},
          {value: 'restore', label: 'Put the lights back'}]}}, item.on_finish === 'restore' ? 'restore' : 'keep',
        v => { item.on_finish = v || 'keep'; }, {label: 'When it ends', required: true}) : null),
    ];
  }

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
