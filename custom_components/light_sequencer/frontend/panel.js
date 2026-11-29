// Light Sequencer panel: Play (rooms and their sequences), Sequences (every sequence in one
// list) and Groups, with full-page editors. Editing goes through the admin-only websocket
// commands; other users see and play only what covers their own lights.
const STEP_MODES = [['hs', 'Colour', 'palette'], ['color_temp', 'White', 'thermometer'],
  ['brightness', 'Brightness', 'brightness'], ['off', 'Off', 'power']];
const PRESETS = [['Red', 0, 100], ['Orange', 30, 100], ['Yellow', 55, 100], ['Green', 120, 100], ['Cyan', 180, 100],
  ['Blue', 230, 100], ['Purple', 275, 100], ['Pink', 320, 80]];
const WHITES = [['Candle', 2200], ['Warm', 2700], ['Soft', 3000], ['Neutral', 4000], ['Daylight', 5000], ['Cool', 6500]];
const WHEEL = 'ha-hs-color-picker';
const ICONS = {
  chevron: 'M8.59,16.58L13.17,12L8.59,7.41L10,6L16,12L10,18L8.59,16.58Z',
  left: 'M15.41,16.58L10.83,12L15.41,7.41L14,6L8,12L14,18L15.41,16.58Z',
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
.chooser .modes{margin-top:8px}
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
h3{font-size:12px;font-weight:500;text-transform:uppercase;letter-spacing:.06em;margin:0 0 4px;
  color:var(--secondary-text-color)}
section.group{margin-top:16px;padding:14px 16px 16px;border-radius:12px;border:1px solid var(--divider-color,rgba(127,127,127,.2))}
section.group > .fields{margin-top:12px}
.label-small{font-size:12px;color:var(--secondary-text-color);margin:12px 0 6px}
.flow-strip{display:flex;height:32px;border-radius:8px;overflow:hidden;margin-top:12px;
  border:1px solid var(--divider-color,rgba(127,127,127,.3))}
.flow-strip button{border:0;padding:0;margin:0;min-width:8px;cursor:pointer}
.flow-strip button + button{border-left:1px solid rgba(0,0,0,.35)}
.flow-strip button.on{box-shadow:inset 0 0 0 3px var(--primary-text-color)}
.board{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}
.pt{display:flex;flex-direction:column;width:116px;padding:0;border-radius:12px;overflow:hidden;cursor:pointer;font:inherit;
  text-align:left;color:var(--primary-text-color);background:var(--card-background-color);
  border:1px solid var(--divider-color,rgba(127,127,127,.3))}
.pt[aria-pressed="true"]{border-color:var(--primary-color);box-shadow:0 0 0 2px var(--primary-color)}
.pt:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
.pt-color{height:40px;position:relative}
.pt-num{position:absolute;top:4px;left:6px;font-size:12px;font-weight:600;padding:0 6px;border-radius:8px;
  background:rgba(0,0,0,.5);color:#fff}
.pt-name{font-size:13px;font-weight:500;padding:6px 8px 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pt-time{font-size:11px;color:var(--secondary-text-color);padding:2px 8px 8px}
.pt.add{flex-direction:row;align-items:center;justify-content:center;gap:4px;min-height:84px;color:var(--primary-color);
  border-style:dashed;font-size:14px;font-weight:500}
.quick{display:flex;flex-direction:column;gap:8px}
.quick .label-small{margin:0}
.quick-row{display:flex;flex-wrap:wrap;gap:8px}
.white{font:inherit;font-size:13px;display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:0 12px 0 6px;border-radius:16px;
  cursor:pointer;border:1px solid var(--divider-color,rgba(127,127,127,.3));background:none;color:var(--primary-text-color)}
.white .dot{width:20px;height:20px;border-radius:50%;border:1px solid rgba(0,0,0,.25)}
.white.on{border-color:var(--primary-color);background:rgba(var(--rgb-primary-color,3,169,244),.15)}
.preset.on{box-shadow:0 0 0 2px var(--card-background-color),0 0 0 4px var(--primary-color)}
.now{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:500}
.pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px}
.point{margin-top:16px;padding:8px 12px 16px;border-radius:12px;background:var(--secondary-background-color)}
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
  ['flow', 'Flow', 'mdi:chart-timeline-variant', 'Your own colours, one after another'],
  ['color_loop', 'Colour loop', 'mdi:palette', 'Round the colour wheel or your colours'],
  ['breathe', 'Breathe', 'mdi:sine-wave', 'Brightness rises and falls'],
  ['candle', 'Candle', 'mdi:candle', 'Random flicker, warm or any colour'],
  ['twinkle', 'Twinkle', 'mdi:shimmer', 'Random colours from a palette'],
  ['sunrise', 'Sunrise', 'mdi:weather-sunset-up', 'Slow wake-up or wind-down'],
  ['strobe', 'Strobe', 'mdi:alarm-light-outline', 'Flashes, then puts lights back'],
  ['native', 'Built-in effect', 'mdi:lightbulb-auto-outline', 'The light’s own effects'],
];
const EFFECT_NAME = Object.fromEntries(EFFECTS.map(([value, name]) => [value, name]));
const RED = {mode: 'hs', hs: [0, 100]};
const CANDLE_COLORS = {candle: {mode: 'hs', hs: [29, 92]}, fire: {mode: 'hs', hs: [16, 100]}};
const DAYLIGHT = {mode: 'color_temp', kelvin: 4000};
const EFFECT_DEFAULTS = {
  flow: {},
  color_loop: {period: 30, saturation: 100, brightness: 100, direction: 'forward', source: 'wheel',
    colors: [RED, {mode: 'hs', hs: [120, 100]}, {mode: 'hs', hs: [240, 100]}]},
  breathe: {color: {mode: 'hs', hs: [30, 100]}, low: 10, high: 100, period: 6},
  candle: {tone: 'candle', color: CANDLE_COLORS.candle, brightness: 60, flicker: 40, speed: 1},
  twinkle: {colors: [RED, {mode: 'hs', hs: [230, 100]}, {mode: 'hs', hs: [45, 100]}],
    interval: 4, fade: 1.5, low: 60, high: 100},
  sunrise: {direction: 'sunrise', duration: 1800, brightness: 100, start: RED, end: DAYLIGHT},
  strobe: {color: RED, brightness: 100, flashes: 5, on: 0.5, off: 0.5},
  native: {effect: '', brightness: null, duration: 0},
};
// An effect's settings with every default filled in; older saved sequences lack some.
function withDefaults(effect, params = {}) {
  const p = {...clone(EFFECT_DEFAULTS[effect] || {}), ...clone(params || {})};
  if (effect === 'candle' && !params?.color) p.color = clone(CANDLE_COLORS[p.tone] || CANDLE_COLORS.candle);
  if (effect === 'sunrise' && p.direction === 'sunset') {
    if (!params?.start) p.start = clone(DAYLIGHT);
    if (!params?.end) p.end = clone(RED);
  }
  return p;
}
const COLOR_MODES = STEP_MODES.slice(0, 2);
const DEFAULT_STEPS = [{mode: 'hs', hs: [30, 100], brightness: 100, transition: 1, hold: 1},
  {mode: 'hs', hs: [280, 100], brightness: 100, transition: 1, hold: 1}];
const FADE_IN = 'rgb(60,60,60)'; // What a light fades in from, on the strip.
const SUNRISE_CURVE = [[0, 0.01], [0.25, 0.08], [0.5, 0.3], [0.75, 0.65], [1, 1]];
const HUE_NAMES = [[0, 'Red'], [18, 'Red-orange'], [32, 'Orange'], [48, 'Amber'], [58, 'Yellow'], [90, 'Lime'],
  [120, 'Green'], [160, 'Teal'], [185, 'Cyan'], [210, 'Sky blue'], [235, 'Blue'], [260, 'Indigo'], [280, 'Purple'],
  [305, 'Magenta'], [335, 'Pink'], [360, 'Red']];

function haIcon(name) {
  const node = document.createElement('ha-icon');
  node.icon = name;
  return node;
}

const r2 = x => Math.round(x * 100) / 100;
const round1 = x => Math.round(x * 10) / 10;
const clamp = (x, low, high) => Math.min(high, Math.max(low, x));

// Roughly how a white of `k` kelvin looks: amber at 2000 K, neutral near 6500 K, bluish above.
function kelvinRgb(k) { // Tanner Helland's fit, as model.kelvin_hs.
  const t = clamp(k, 1000, 40000) / 100;
  const red = t <= 66 ? 255 : 329.7 * (t - 60) ** -0.1332;
  const green = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * (t - 60) ** -0.0755;
  const blue = t >= 66 ? 255 : (t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04);
  return [red, green, blue].map(c => clamp(c, 0, 255));
}

// The colour a step or colour setting shows; `dim` darkens it by its brightness.
function stepRgb(step, dim = true) {
  if (!step || step.mode === 'off') return [28, 28, 28];
  let rgb = [240, 214, 170];
  if (step.mode === 'hs') rgb = hsToRgb(step.hs || [0, 0]);
  else if (step.mode === 'color_temp') rgb = kelvinRgb(step.kelvin || 3000);
  else if (step.mode === 'rgb') rgb = step.rgb;
  else if (step.mode === 'effect') rgb = [170, 120, 255];
  const b = dim ? 0.2 + 0.8 * ((step.brightness ?? 100) / 100) : 1;
  return rgb.map(c => Math.round(c * b));
}
const css = rgb => `rgb(${rgb.map(Math.round).join(',')})`;
const pureColor = step => css(stepRgb(step, false));
const mixRgb = (a, b, k) => a.map((c, i) => c + (b[i] - c) * clamp(k, 0, 1));

// A short name for a colour setting or step: "Orange", "Warm white", "Off".
function describeColor(c) {
  if (!c) return '';
  if (c.mode === 'off') return 'Off';
  if (c.mode === 'brightness') return `Brightness ${c.brightness ?? 100}%`;
  if (c.mode === 'rgb') return 'Colour';
  if (c.mode === 'color_temp') {
    const white = WHITES.find(([, k]) => Math.abs(k - c.kelvin) <= 50);
    return white ? `${white[0]} white` : `White ${c.kelvin} K`;
  }
  const [h, s] = c.hs || [0, 0];
  if (s < 12) return 'White';
  const name = HUE_NAMES.reduce((best, n) => (Math.abs(n[0] - h) < Math.abs(best[0] - h) ? n : best))[1];
  return s < 55 ? `Pale ${name.toLowerCase()}` : name;
}

// The colour a sunrise or sunset shows `k` (0-1) of the way through, as model.sunrise_color does:
// between a colour and a white it passes through deep amber.
function sunriseRgb(start, end, k) {
  const a = stepRgb(start, false);
  const b = stepRgb(end, false);
  if (start.mode === end.mode) return mixRgb(a, b, k);
  const amber = kelvinRgb(2000);
  const split = start.mode === 'hs' ? 0.6 : 0.4;
  return k < split ? mixRgb(a, amber, k / split) : mixRgb(amber, b, (k - split) / (1 - split));
}

// ---- flow -------------------------------------------------------------------------------------
// A step fades in over `transition`, then holds for `hold`.
function flowTimes(steps) {
  let t = 0;
  return steps.map(s => {
    const arrive = t + (Number(s.transition) || 0);
    const end = arrive + (Number(s.hold) || 0);
    t = end;
    return {arrive, end};
  });
}

function flowSummary(item) {
  const times = flowTimes(item.steps);
  const total = times.length ? times[times.length - 1].end : 0;
  return `${item.steps.length} colour${item.steps.length === 1 ? '' : 's'} · ${seconds(total)}${item.loop ? ' per round, repeating' : ''}`;
}

// ---- preview ---------------------------------------------------------------------------------
// The same effects as the integration plays (model.stream), simplified, for the panel's preview.
// Long ones (sunrise) are sped up, and ones that end start over after a pause.
function* previewStream(item, index) {
  const p = withDefaults(item.effect || 'flow', item.params);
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
      if (p.source === 'colors' && p.colors.length) {
        const colors = p.direction === 'reverse' ? p.colors.slice().reverse() : p.colors;
        for (let i = 0; ; i++) yield step(colors[i % colors.length], p.brightness, p.period / colors.length, 0);
      }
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
        const color = p.color.mode === 'color_temp'
          ? {mode: 'color_temp', kelvin: p.color.kelvin + rand(-1, 1) * (fire ? 300 : 120)}
          : {mode: 'hs', hs: [(p.color.hs[0] + rand(-1, 1) * (fire ? 14 : 5) + 360) % 360, clamp(p.color.hs[1] + rand(-8, fire ? 0 : 7), 0, 100)]};
        yield step(color, p.brightness * (1 - (p.flicker / 100) * Math.random()), s * 0.7, s * 0.3);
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
      const curve = p.direction === 'sunset' ? SUNRISE_CURVE.slice().reverse().map(([t, b]) => [1 - t, b]) : SUNRISE_CURVE;
      const at = k => ({mode: 'rgb', rgb: sunriseRgb(p.start, p.end, k)});
      for (;;) {
        yield step(at(0), curve[0][1] * p.brightness, 0.3, 0.3);
        for (let i = 1; i <= 16; i++) {
          const k = i / 16;
          const j = curve.findIndex(([t]) => t >= k);
          const [ta, ba] = curve[Math.max(0, j - 1)];
          const [tb, bb] = curve[j];
          yield step(at(k), (ba + (bb - ba) * ((k - ta) / Math.max(0.001, tb - ta))) * p.brightness, 0.5, 0);
        }
        if (p.direction === 'sunset') yield {mode: 'off', transition: 1, hold: 1.5};
        else yield step(at(1), p.brightness, 0, 1.5);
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
  const p = withDefaults(item.effect, item.params);
  switch (item.effect) {
    case 'color_loop': return `Colour loop${p.source === 'colors' ? ` · ${p.colors.length} colours` : ''} · ${seconds(p.period)} per round`;
    case 'breathe': return `Breathe · ${describeColor(p.color)} · ${seconds(p.period)} per breath`;
    case 'candle': return `${p.tone === 'fire' ? 'Fire' : 'Candle'} · ${describeColor(p.color)} · flicker ${p.flicker}%`;
    case 'twinkle': return `Twinkle · ${p.colors.length} colours, about every ${seconds(p.interval)}`;
    case 'sunrise': return `${p.direction === 'sunset' ? 'Sunset' : 'Sunrise'} · ${describeColor(p.start)} to ${describeColor(p.end)} · ${seconds(p.duration)}`;
    case 'strobe': return `Strobe · ${describeColor(p.color)} · ${p.flashes} flash${p.flashes === 1 ? '' : 'es'}, then back`;
    case 'native': return `Built-in effect “${p.effect}”${p.duration ? ` · ${seconds(p.duration)}` : ''}`;
    default: return '';
  }
}

// Laid out like Home Assistant's own Settings pages: a toolbar with tabs, cards, a data-table
// style list, a floating action button, dialogs and full-page editors, all using HA's theme.
const MORE_ICONS = {
  back: 'M20,11V13H8L13.5,18.5L12.08,19.92L4.16,12L12.08,4.08L13.5,5.5L8,11H20Z',
  search: 'M9.5,3A6.5,6.5 0 0,1 16,9.5C16,11.11 15.41,12.59 14.44,13.73L14.71,14H15.5L20.5,19L19,20.5L14,15.5V14.71L13.73,14.44C12.59,15.41 11.11,16 9.5,16A6.5,6.5 0 0,1 3,9.5A6.5,6.5 0 0,1 9.5,3M9.5,5C7,5 5,7 5,9.5C5,12 7,14 9.5,14C12,14 14,12 14,9.5C14,7 12,5 9.5,5Z',
  close: 'M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z',
  save: 'M15,9H5V5H15M12,19A3,3 0 0,1 9,16A3,3 0 0,1 12,13A3,3 0 0,1 15,16A3,3 0 0,1 12,19M17,3H5C3.89,3 3,3.9 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V7L17,3Z',
  sequence: 'M3,3H21V5H3V3M3,7H15V9H3V7M3,11H21V13H3V11M3,15H15V17H3V15M3,19H21V21H3V19Z',
  open: 'M8.59,16.58L13.17,12L8.59,7.41L10,6L16,12L10,18L8.59,16.58Z',
};
Object.assign(ICONS, MORE_ICONS);

// The five kinds of sequence, in the words the panel uses.
const KINDS = [
  {collection: 'light_sequences', name: 'Lights', icon: 'light', filter: 'Lights',
    about: 'An effect or your own colours, on one or more lights.'},
  {collection: 'group_sequences', name: 'A light group', icon: 'group', filter: 'Light groups',
    about: 'One light sequence across a group, together or as a chase.'},
  {collection: 'room_sequences', name: 'A room', icon: 'room', filter: 'Rooms',
    about: 'A sequence for each light and light group in a room.'},
  {collection: 'room_group_sequences', name: 'Several rooms or a floor', icon: 'floor', filter: 'Floors and room groups',
    about: 'A room sequence for each room on a floor or in a room group.'},
  {collection: 'house_sequences', name: 'The whole house', icon: 'house', filter: 'House',
    about: 'Sequences for floors, room groups and rooms across the house.'},
];
const KIND = Object.fromEntries(KINDS.map(k => [k.collection, k]));
const SEQUENCE_COLLECTIONS = KINDS.map(k => k.collection);

const SHELL_CSS = `
:host{display:flex;flex-direction:column;height:100%;background:var(--primary-background-color);
  color:var(--primary-text-color);font-family:var(--ha-font-family-body,Roboto,sans-serif);--gap:16px}
header{flex:none;display:block;height:auto;padding:0;font-size:inherit;
  background:var(--app-header-background-color,var(--primary-color));color:var(--app-header-text-color,#fff);
  border-bottom:var(--app-header-border-bottom,none)}
.toolbar{display:flex;align-items:center;gap:4px;height:var(--header-height,56px);padding:0 4px 0 4px}
.toolbar .title{flex:1;min-width:0;margin-left:12px;font-size:var(--ha-font-size-xl,20px);font-weight:400;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.toolbar button.icon{color:inherit}
.toolbar button.icon:hover{background:rgba(127,127,127,.18)}
.tabs{display:flex;gap:0;padding:0 8px;overflow-x:auto}
.tab{font:inherit;font-size:14px;font-weight:500;border:0;background:none;color:inherit;opacity:.75;cursor:pointer;
  padding:0 16px;height:48px;display:inline-flex;align-items:center;gap:8px;border-bottom:2px solid transparent;white-space:nowrap}
.tab[aria-selected="true"]{opacity:1;border-bottom-color:currentColor}
.tab:focus-visible{outline:2px solid currentColor;outline-offset:-4px}
.content{flex:1;min-height:0;overflow:auto;padding:16px 16px 96px}
.wrap{max-width:1040px;margin:0 auto}
.card,ha-card.card{display:block;background:var(--ha-card-background,var(--card-background-color));
  border-radius:var(--ha-card-border-radius,12px);border:var(--ha-card-border-width,1px) solid var(--ha-card-border-color,var(--divider-color));
  box-shadow:var(--ha-card-box-shadow,none);overflow:visible}
.card-head{display:flex;align-items:center;gap:12px;padding:16px 16px 0}
.card-head .icon-bubble{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;flex:none;
  background:rgba(var(--rgb-primary-color,3,169,244),.12);color:var(--primary-color)}
.card-head .t{flex:1;min-width:0}
.card-title{font-size:16px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.card-sub{font-size:13px;color:var(--secondary-text-color);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.card-body{padding:12px 16px 16px}
.live{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:500;color:var(--primary-color)}
.live::before{content:"";width:8px;height:8px;border-radius:50%;background:currentColor}
.rooms{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px}
.floor-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:24px 4px 12px}
.floor-head:first-child{margin-top:4px}
.floor-name{font-size:14px;font-weight:500;color:var(--secondary-text-color);margin-right:8px;display:inline-flex;align-items:center;gap:8px}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{font:inherit;font-size:13px;font-weight:500;display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px 0 8px;
  border-radius:16px;cursor:pointer;border:1px solid var(--divider-color,rgba(127,127,127,.3));background:none;color:var(--primary-text-color)}
.chip svg{width:18px;height:18px;color:var(--secondary-text-color)}
.chip:hover{background:var(--secondary-background-color)}
.chip.on{background:var(--primary-color);border-color:var(--primary-color);color:var(--text-primary-color,#fff)}
.chip.on svg{color:inherit}
.chip:disabled{opacity:.45;cursor:default}
.chip:focus-visible,.row:focus-visible,.lamp-btn:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
.lamps{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:12px;padding-top:10px;border-top:1px solid var(--divider-color,rgba(127,127,127,.2))}
.lamp-btn{font:inherit;font-size:13px;display:inline-flex;align-items:center;gap:6px;border:0;background:none;padding:2px 0;cursor:pointer;
  color:var(--secondary-text-color)}
.lamp-btn:hover{color:var(--primary-text-color)}
.lamp-dot{width:12px;height:12px;border-radius:50%;background:var(--disabled-color,#bdbdbd);flex:none}
.hint{font-size:13px;color:var(--secondary-text-color)}
.search{display:flex;align-items:center;gap:8px;height:48px;padding:0 12px;border-bottom:1px solid var(--divider-color,rgba(127,127,127,.2))}
.search svg{color:var(--secondary-text-color)}
.search input{flex:1;min-width:0;border:0;background:none;font:inherit;font-size:15px;color:var(--primary-text-color);outline:none;height:100%}
.filters{display:flex;gap:8px;padding:10px 12px;overflow-x:auto;border-bottom:1px solid var(--divider-color,rgba(127,127,127,.2))}
.filters .chip{flex:none;padding:0 12px}
.table-head,.row{display:grid;grid-template-columns:40px minmax(0,2fr) minmax(0,1.2fr) 96px 48px;align-items:center;gap:12px;padding:0 8px 0 16px}
.table-head{height:44px;font-size:12px;font-weight:500;color:var(--secondary-text-color);
  border-bottom:1px solid var(--divider-color,rgba(127,127,127,.2))}
.row{min-height:64px;cursor:pointer;border-bottom:1px solid var(--divider-color,rgba(127,127,127,.2))}
.row:last-child{border-bottom:0}
.row:hover{background:var(--secondary-background-color)}
.row .kind{color:var(--secondary-text-color);display:grid;place-items:center}
.row .name{font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.row .sub{font-size:12px;color:var(--secondary-text-color);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.row .where{font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.row .swatches{margin-top:0;max-width:none}
.row-empty{padding:32px 16px;text-align:center;color:var(--secondary-text-color)}
.fab{position:fixed;right:24px;bottom:24px;z-index:3;font:inherit;font-size:14px;font-weight:500;display:inline-flex;align-items:center;gap:8px;
  height:56px;padding:0 20px 0 16px;border:0;border-radius:var(--ha-fab-border-radius,16px);cursor:pointer;
  background:var(--primary-color);color:var(--text-primary-color,#fff);box-shadow:0 3px 5px -1px rgba(0,0,0,.2),0 6px 10px 0 rgba(0,0,0,.14),0 1px 18px 0 rgba(0,0,0,.12)}
.fab svg{width:24px;height:24px}
.fab:focus-visible{outline:2px solid var(--primary-text-color);outline-offset:2px}
.stack{display:flex;flex-direction:column;gap:16px}
.list-row{display:flex;align-items:center;gap:16px;min-height:64px;padding:8px 16px;cursor:pointer;border:0;background:none;
  font:inherit;color:inherit;width:100%;text-align:left;border-top:1px solid var(--divider-color,rgba(127,127,127,.2))}
.list-row:first-of-type{border-top:0}
.list-row:hover{background:var(--secondary-background-color)}
.list-row .t{flex:1;min-width:0}
.list-row svg.go{color:var(--secondary-text-color)}
.section-title{font-size:16px;font-weight:500;padding:16px 16px 8px}
.empty-state{text-align:center;padding:40px 24px}
.empty-state .big{width:64px;height:64px;margin:0 auto 12px;border-radius:50%;display:grid;place-items:center;
  background:rgba(var(--rgb-primary-color,3,169,244),.12);color:var(--primary-color)}
.empty-state .big svg{width:32px;height:32px}
.empty-state h2{margin:0 0 6px;font-size:20px;font-weight:400}
.editor-card{padding:8px 16px 16px;margin-top:16px}
.editor-card:first-child{margin-top:0}
.editor-card > h2:first-child{margin-top:8px}
.id-line{font-size:12px;color:var(--secondary-text-color);margin-top:12px}
.scrim{position:fixed;inset:0;z-index:10;background:var(--mdc-dialog-scrim-color,rgba(0,0,0,.32));display:grid;place-items:center;padding:16px}
.dialog{width:min(560px,100%);max-height:calc(100% - 32px);overflow:auto;border-radius:var(--ha-dialog-border-radius,28px);
  background:var(--ha-dialog-surface-background,var(--mdc-theme-surface,var(--card-background-color)));color:var(--primary-text-color);
  box-shadow:0 11px 15px -7px rgba(0,0,0,.2),0 24px 38px 3px rgba(0,0,0,.14)}
.dialog-head{display:flex;align-items:center;gap:8px;padding:12px 12px 0 24px}
.dialog-head h2{flex:1;margin:12px 0;font-size:22px;font-weight:400}
.dialog-body{padding:0 24px 8px;color:var(--secondary-text-color);font-size:14px;line-height:1.5}
.dialog-list{padding:0 0 8px}
.dialog-list .list-row{padding:8px 24px}
.dialog-list .list-row[disabled]{opacity:.5;cursor:default}
.dialog-actions{display:flex;justify-content:flex-end;gap:8px;padding:8px 16px 16px}
.text-btn{font:inherit;font-size:14px;font-weight:500;border:0;background:none;color:var(--primary-color);padding:0 12px;height:40px;
  border-radius:20px;cursor:pointer}
.text-btn:hover{background:rgba(var(--rgb-primary-color,3,169,244),.08)}
.text-btn.danger{color:var(--error-color,#db4437)}
.error{margin:0 0 12px}
@media (max-width: 700px){
  .content{padding:12px 12px 96px}
  .table-head{display:none}
  .row{grid-template-columns:32px minmax(0,1fr) 48px;padding:8px 4px 8px 12px}
  .row .where,.row .swatch-cell{display:none}
  .rooms{grid-template-columns:1fr}
  .fab{right:16px;bottom:16px}
}`;

function fire(node, type, detail) {
  node.dispatchEvent(new CustomEvent(type, {detail, bubbles: true, composed: true}));
}

class LightSequencerPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode: 'open'});
    this.data = null;
    this.tab = 'play';
    this.editor = null; // {collection, item, isNew, saved}
    this.dialog = null; // {title, body, rows, actions}
    this.search = '';
    this.kindFilter = '';
    this.error = '';
    this._selectors = []; // HA pickers in the open editor; they need fresh `hass`.
    this._wheelWaiters = []; // Colour pickers to upgrade once HA's colour wheel has loaded.
    this._lamps = []; // [entity_id, dot] on the Play tab, recoloured as lights change.
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (this._menu) this._menu.hass = hass;
    this._selectors = this._selectors.filter(node => node.isConnected);
    for (const node of this._selectors) node.hass = hass;
    this.paintLamps();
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
      if (!this.editor && !this.dialog) this.render();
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
    if (this.data && !this.canEdit && this.tab !== 'play') this.tab = 'play';
    this.render();
  }

  toast(message) { fire(this, 'hass-notification', {message}); }

  get canEdit() { return this.data?.can_edit !== false; }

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
  playing(sequenceId) { return this.runsOf(sequenceId).length > 0; }
  allSequences() {
    return SEQUENCE_COLLECTIONS.flatMap(collection => this.list(collection).map(item => ({collection, item})));
  }

  // Where a sequence plays, in a few words.
  where(collection, s) {
    if (collection === 'light_sequences') {
      return s.lights.length ? s.lights.map(e => this.lightName(e)).join(', ') : 'Any light, from its popup';
    }
    if (collection === 'group_sequences') return this.data.light_groups[s.group_id]?.name || 'A light group';
    if (collection === 'room_sequences') return this.area(s.area_id)?.name || 'A room';
    if (collection === 'room_group_sequences') return this.roomGroup(s.room_group)?.name || 'Rooms';
    return 'Whole house';
  }

  summary(collection, s) {
    if (collection === 'light_sequences') {
      return (s.effect || 'flow') === 'flow' ? `Flow · ${flowSummary(s)}` : effectSummary(s);
    }
    if (collection === 'group_sequences') {
      const light = this.data.light_sequences[s.light_sequence]?.name || 'a light sequence';
      return `${light} · ${s.mode === 'stagger' ? `chase, ${seconds(s.offset)} apart` : 'in sync'}`;
    }
    const names = ids => ids.map(id => this.findSequence(id)?.name).filter(Boolean);
    if (collection === 'room_sequences') return names(Object.values(s.assignments)).join(', ') || 'Nothing chosen yet';
    if (collection === 'room_group_sequences') return names(Object.values(s.rooms)).join(', ') || 'Nothing chosen yet';
    return names(Object.values(s.parts)).join(', ') || 'Nothing chosen yet';
  }

  findSequence(id) {
    for (const collection of SEQUENCE_COLLECTIONS) if (this.data[collection]?.[id]) return this.data[collection][id];
    return null;
  }

  // Colours for a sequence's swatch: its own for light sequences, else those it plays.
  colorsOf(collection, s, depth = 0) {
    if (collection === 'light_sequences') return sampleColors(s);
    if (depth > 3) return [];
    const kids = collection === 'group_sequences' ? [['light_sequences', s.light_sequence]]
      : collection === 'room_sequences' ? Object.entries(s.assignments).map(([k, id]) =>
        [k.startsWith('group:') ? 'group_sequences' : 'light_sequences', id])
        : Object.entries(collection === 'room_group_sequences' ? s.rooms : s.parts).map(([k, id]) =>
          [collection === 'room_group_sequences' || k.startsWith('room:') ? 'room_sequences' : 'room_group_sequences', id]);
    return kids.flatMap(([c, id]) => (this.data[c]?.[id] ? this.colorsOf(c, this.data[c][id], depth + 1) : []));
  }

  swatch(collection, s) {
    const colors = this.colorsOf(collection, s).slice(0, 12);
    return el('div', {class: 'swatches', 'aria-hidden': 'true'},
      (colors.length ? colors : [['var(--disabled-color,#bdbdbd)', 1]]).map(([color, weight]) =>
        el('span', {style: `background:${color};flex:${weight}`})));
  }

  // ---- actions ---------------------------------------------------------------------------
  async act(action, done) {
    try {
      await action();
      if (done) this.toast(done);
    } catch (err) {
      this.toast(err?.message || 'That didn’t work.');
    }
    await this.load();
  }

  canPlay(collection, s) {
    if (s.can_play === false) return false;
    return collection !== 'light_sequences' || s.lights.length > 0;
  }

  toggle(collection, s) {
    if (this.playing(s.id)) this.act(() => this.ws({type: 'stop', sequence_id: s.id}));
    else this.act(() => this.ws({type: 'start', sequence_id: s.id}));
  }

  stopAll() { this.act(() => this.ws({type: 'stop'}), 'Stopped every sequence'); }

  moreInfo(entityId) { fire(this, 'hass-more-info', {entityId}); }

  edit(collection, item, isNew = false) {
    item = clone(item);
    if (collection === 'light_sequences') {
      // The editor offers one colour picker; older RGB steps become the same colour as hue/saturation.
      for (const step of item.steps || []) {
        if (step.mode === 'rgb') { step.hs = rgbToHs(step.rgb || [255, 255, 255]); step.mode = 'hs'; delete step.rgb; }
      }
      loadWheel(this._hass).then(() => {
        const waiting = this._wheelWaiters;
        this._wheelWaiters = [];
        waiting.forEach(fill => fill());
      });
    }
    this.editor = {collection, item, isNew, saved: null};
    this.dialog = null;
    this.render();
    // The forms fill in defaults as they draw, so compare against the item as first drawn.
    if (!isNew) this.editor.saved = JSON.stringify(item);
    const content = this.shadowRoot.querySelector('.content');
    if (content) content.scrollTop = 0;
  }

  dirty() {
    return this.editor && (this.editor.isNew || JSON.stringify(this.editor.item) !== this.editor.saved);
  }

  closeEditor(force = false) {
    if (!force && this.dirty()) {
      this.confirm('Leave without saving?', 'Your changes to this item will be lost.', 'Leave', () => this.closeEditor(true));
      return;
    }
    this.editor = null;
    this.dialog = null;
    this.load();
  }

  newItem(collection, target = null) {
    const first = list => list[0] ?? null;
    const blank = {
      light_sequences: () => ({name: '', effect: 'flow', params: {}, loop: false, on_finish: 'keep',
        lights: target ? [target] : [], steps: clone(DEFAULT_STEPS)}),
      group_sequences: () => ({name: '', group_id: target || first(this.list('light_groups'))?.id,
        light_sequence: first(this.list('light_sequences'))?.id, mode: 'sync', offset: 0.5}),
      room_sequences: () => ({name: '', area_id: target || first(this.roomsWithLights())?.id, assignments: {}}),
      room_group_sequences: () => ({name: '', room_group: target || first(this.data.room_group_list)?.id, rooms: {}}),
      house_sequences: () => ({name: '', parts: {}}),
      light_groups: () => ({name: '', area_id: target, lights: []}),
      room_groups: () => ({name: '', areas: []}),
    }[collection]();
    this.edit(collection, blank, true);
  }

  roomsWithLights() {
    return this.data.areas.filter(a => this.lightsIn(a.id).length || this.groupsIn(a.id).length);
  }

  whyNot(collection) {
    if (collection === 'group_sequences') {
      if (!this.list('light_groups').length) return 'Add a light group first, on the Groups tab.';
      if (!this.list('light_sequences').length) return 'Add a Lights sequence first.';
    }
    if (collection === 'room_sequences' && !this.roomsWithLights().length) return 'No room has lights yet.';
    if (collection === 'room_group_sequences' && !this.list('room_sequences').length) return 'Add a room sequence first.';
    if (collection === 'house_sequences' && !this.list('room_sequences').length) return 'Add a room sequence first.';
    return '';
  }

  async save() {
    const {collection, item} = this.editor;
    try {
      const saved = await this.ws({type: 'save', collection, item});
      this.data = await this.ws({type: 'state'});
      this.editor = {collection, item: clone(saved), isNew: false, saved: JSON.stringify(saved)};
      this.toast('Saved');
      this.render();
    } catch (err) {
      this.toast(err?.message || 'Couldn’t save.');
    }
  }

  duplicate() {
    const {collection, item} = this.editor;
    const copy = clone(item);
    delete copy.id;
    copy.name = `${item.name} (copy)`;
    this.edit(collection, copy, true);
  }

  remove() {
    const {collection, item} = this.editor;
    this.confirm(`Delete “${item.name}”?`, 'This can’t be undone.', 'Delete', async () => {
      try {
        await this.ws({type: 'delete', collection, item_id: item.id});
        this.toast(`Deleted “${item.name}”`);
        this.editor = null;
        this.dialog = null;
        await this.load();
      } catch (err) {
        this.dialog = null;
        this.toast(err?.message || 'Couldn’t delete it.');
        this.render();
      }
    }, true);
  }

  // ---- dialogs ---------------------------------------------------------------------------
  confirm(title, body, label, onOk, danger = false) {
    this.dialog = {title, body, actions: [
      el('button', {class: 'text-btn', type: 'button', onclick: () => { this.dialog = null; this.render(); }}, 'Cancel'),
      el('button', {class: `text-btn${danger ? ' danger' : ''}`, type: 'button', onclick: onOk}, label)]};
    this.render();
  }

  addSequenceDialog() {
    this.dialog = {title: 'Add sequence', body: 'What should it light?', rows: KINDS.map(kind => {
      const why = this.whyNot(kind.collection);
      return el('button', {class: 'list-row', type: 'button', disabled: !!why,
        onclick: () => { if (!why) this.newItem(kind.collection); }},
      el('span', {class: 'card-head', style: 'padding:0'}, el('span', {class: 'icon-bubble'}, icon(kind.icon))),
      el('span', {class: 't'}, el('div', {class: 'card-title'}, kind.name), el('div', {class: 'card-sub', style: 'white-space:normal'}, why || kind.about)),
      icon('open'));
    })};
    this.render();
  }

  addGroupDialog() {
    this.dialog = {title: 'Add group', rows: [
      ['light_groups', 'Light group', 'group', 'Lights that play one sequence together, or one after another.'],
      ['room_groups', 'Room group', 'rooms', 'Rooms you want to light together. Floors already work as room groups.'],
    ].map(([collection, name, iconName, about]) => el('button', {class: 'list-row', type: 'button', onclick: () => this.newItem(collection)},
      el('span', {class: 'card-head', style: 'padding:0'}, el('span', {class: 'icon-bubble'}, icon(iconName))),
      el('span', {class: 't'}, el('div', {class: 'card-title'}, name), el('div', {class: 'card-sub', style: 'white-space:normal'}, about)),
      icon('open')))};
    this.render();
  }

  dialogView() {
    const {title, body, rows, actions} = this.dialog;
    const close = () => { this.dialog = null; this.render(); };
    return el('div', {class: 'scrim', onclick: event => { if (event.target === event.currentTarget) close(); }},
      el('div', {class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': title},
        el('div', {class: 'dialog-head'}, el('h2', {}, title), iconButton('close', 'Close', close)),
        body ? el('div', {class: 'dialog-body'}, body) : null,
        rows ? el('div', {class: 'dialog-list'}, rows) : null,
        actions ? el('div', {class: 'dialog-actions'}, actions) : null));
  }

  // ---- toolbar ---------------------------------------------------------------------------
  mainToolbar() {
    const menu = customElements.get('ha-menu-button') ? document.createElement('ha-menu-button') : null;
    if (menu) { menu.hass = this._hass; menu.narrow = this._narrow; }
    this._menu = menu;
    const anyRunning = (this.data?.runs || []).length > 0;
    const tabs = this.data && this.canEdit ? [['play', 'Play'], ['sequences', 'Sequences'], ['groups', 'Groups']] : [];
    return el('header', {},
      el('div', {class: 'toolbar'}, menu, el('div', {class: 'title'}, 'Sequences'),
        anyRunning && this.canEdit ? el('button', {class: 'text-btn', style: 'color:inherit', type: 'button', onclick: () => this.stopAll()},
          'Stop all') : null),
      tabs.length ? el('div', {class: 'tabs', role: 'tablist'}, tabs.map(([id, label]) =>
        el('button', {class: 'tab', role: 'tab', type: 'button', 'aria-selected': String(this.tab === id),
          onclick: () => { this.tab = id; this.render(); }}, label))) : null);
  }

  editorToolbar() {
    const {collection, item, isNew} = this.editor;
    const isSequence = SEQUENCE_COLLECTIONS.includes(collection);
    const playing = !isNew && this.playing(item.id);
    return el('header', {}, el('div', {class: 'toolbar'},
      iconButton('back', 'Back', () => this.closeEditor()),
      el('div', {class: 'title'}, item.name || (isNew ? 'New' : 'Untitled')),
      isSequence && !isNew && this.canPlay(collection, this.data[collection][item.id] || item)
        ? iconButton(playing ? 'stop' : 'play', playing ? 'Stop' : 'Play the saved version', () =>
          this.act(() => this.ws(playing ? {type: 'stop', sequence_id: item.id} : {type: 'start', sequence_id: item.id})))
        : null,
      !isNew ? iconButton('copy', 'Duplicate', () => this.duplicate()) : null,
      !isNew ? iconButton('delete', 'Delete', () => this.remove()) : null));
  }

  // ---- Play tab --------------------------------------------------------------------------
  chip(collection, s) {
    const on = this.playing(s.id);
    const ok = this.canPlay(collection, s);
    return el('button', {class: `chip${on ? ' on' : ''}`, type: 'button', disabled: !ok && !on,
      title: on ? `Stop ${s.name}` : ok ? `Play ${s.name}` : 'You can’t control its lights',
      onclick: () => this.toggle(collection, s)}, icon(on ? 'stop' : 'play'), s.name);
  }

  roomCard(area) {
    const lights = this.lightsIn(area.id);
    const groups = this.groupsIn(area.id);
    const ids = new Set(lights.map(l => l.entity_id));
    const shown = s => !s.system;
    const chips = [
      ...this.list('room_sequences').filter(s => s.area_id === area.id && shown(s)).map(s => this.chip('room_sequences', s)),
      ...this.list('group_sequences').filter(s => groups.some(g => g.id === s.group_id) && shown(s)).map(s => this.chip('group_sequences', s)),
      ...this.list('light_sequences').filter(s => shown(s) && s.lights.some(e => ids.has(e))).map(s => this.chip('light_sequences', s)),
    ];
    const runs = (this.data.runs || []).filter(r => r.lights.some(e => ids.has(e)));
    return el('div', {class: 'card'},
      el('div', {class: 'card-head'}, el('span', {class: 'icon-bubble'}, area.icon ? haIcon(area.icon) : icon('room')),
        el('div', {class: 't'}, el('div', {class: 'card-title'}, area.name),
          el('div', {class: 'card-sub'}, runs.length ? el('span', {class: 'live'}, runs.map(r => r.name).join(', '))
            : `${lights.length} light${lights.length === 1 ? '' : 's'}`))),
      el('div', {class: 'card-body'},
        chips.length ? el('div', {class: 'chips'}, chips)
          : el('div', {class: 'hint'}, this.canEdit ? 'No sequences here yet.' : 'No sequences here.'),
        lights.length ? el('div', {class: 'lamps'}, lights.map(l => {
          const dot = el('span', {class: 'lamp-dot'});
          this._lamps.push([l.entity_id, dot]);
          return el('button', {class: 'lamp-btn', type: 'button', title: `${l.name}: open its controls and sequences`,
            onclick: () => this.moreInfo(l.entity_id)}, dot, l.name);
        })) : null));
  }

  groupCard(name, iconName, collection, filter, sub) {
    const items = this.list(collection).filter(s => !s.system && filter(s));
    if (!items.length) return null;
    return el('div', {class: 'card'},
      el('div', {class: 'card-head'}, el('span', {class: 'icon-bubble'}, icon(iconName)),
        el('div', {class: 't'}, el('div', {class: 'card-title'}, name), el('div', {class: 'card-sub'}, sub))),
      el('div', {class: 'card-body'}, el('div', {class: 'chips'}, items.map(s => this.chip(collection, s)))));
  }

  playView() {
    if (!this.allSequences().some(({item}) => !item.system)) {
      return el('div', {class: 'card empty-state'},
        el('div', {class: 'big'}, icon('sequence')),
        el('h2', {}, this.canEdit ? 'Light up your first sequence' : 'No sequences yet'),
        el('div', {class: 'hint'}, this.canEdit ? 'A sequence plays colours and effects on your lights, from one lamp to the whole house.'
          : 'An admin can add sequences for your lights.'),
        this.canEdit ? el('div', {style: 'margin-top:16px'}, el('button', {class: 'chip on', type: 'button',
          onclick: () => this.addSequenceDialog()}, icon('plus'), 'Add sequence')) : null);
    }
    const blocks = [];
    const top = [
      this.groupCard('Whole house', 'house', 'house_sequences', () => true, 'Every floor and room'),
      ...this.data.room_group_list.filter(g => !g.floor).map(g => this.groupCard(g.name, 'rooms', 'room_group_sequences',
        s => s.room_group === g.id, g.areas.map(a => this.area(a)?.name).filter(Boolean).join(', '))),
    ].filter(Boolean);
    if (top.length) blocks.push(el('div', {class: 'rooms'}, top));
    const floors = this.data.room_group_list.filter(g => g.floor)
      .map(g => ({...g, level: this.data.floors.find(f => `floor:${f.id}` === g.id)?.level ?? 0}))
      .sort((a, b) => a.level - b.level);
    const placed = new Set();
    const roomCards = areas => areas.map(id => this.area(id)).filter(a => a && (this.lightsIn(a.id).length || this.groupsIn(a.id).length))
      .map(a => { placed.add(a.id); return this.roomCard(a); });
    for (const floor of floors) {
      const cards = roomCards(floor.areas);
      const chips = this.list('room_group_sequences').filter(s => s.room_group === floor.id && !s.system)
        .map(s => this.chip('room_group_sequences', s));
      if (!cards.length && !chips.length) continue;
      blocks.push(el('div', {class: 'floor-head'}, el('span', {class: 'floor-name'}, icon('floor'), floor.name), chips));
      if (cards.length) blocks.push(el('div', {class: 'rooms'}, cards));
    }
    const rest = roomCards(this.data.areas.map(a => a.id).filter(id => !placed.has(id)));
    if (rest.length) {
      if (floors.length) blocks.push(el('div', {class: 'floor-head'}, el('span', {class: 'floor-name'}, icon('room'), 'Other rooms')));
      blocks.push(el('div', {class: 'rooms'}, rest));
    }
    const loose = this.data.lights.filter(l => !l.area_id || !this.area(l.area_id));
    if (loose.length) {
      blocks.push(el('div', {class: 'floor-head'}, el('span', {class: 'floor-name'}, icon('light'), 'Lights without a room')));
      blocks.push(el('div', {class: 'rooms'}, this.roomCard({id: null, name: 'No room'})));
    }
    return blocks;
  }

  paintLamps() {
    if (!this._hass) return;
    this._lamps = this._lamps.filter(([, dot]) => dot.isConnected);
    for (const [entityId, dot] of this._lamps) {
      const state = this._hass.states[entityId];
      let color = 'var(--disabled-color,#bdbdbd)';
      if (state?.state === 'on') {
        const rgb = state.attributes.rgb_color || [255, 214, 140];
        const b = 0.35 + 0.65 * ((state.attributes.brightness ?? 255) / 255);
        color = `rgba(${rgb.join(',')},${b.toFixed(2)})`;
      }
      dot.style.background = color;
      dot.style.boxShadow = state?.state === 'on' ? `0 0 0 1px rgba(0,0,0,.15)` : '';
    }
  }

  // ---- Sequences tab ---------------------------------------------------------------------
  sequencesView() {
    const rowsBox = el('div', {});
    const draw = () => {
      const q = this.search.trim().toLowerCase();
      const rows = this.allSequences().filter(({collection, item}) =>
        (!this.kindFilter || collection === this.kindFilter)
        && (!q || `${item.name} ${this.where(collection, item)} ${this.summary(collection, item)}`.toLowerCase().includes(q)));
      rowsBox.replaceChildren(...(rows.length ? rows.map(({collection, item}) => this.sequenceRow(collection, item))
        : [el('div', {class: 'row-empty'}, this.allSequences().length ? 'No sequences match.' : 'No sequences yet. Add one with the button below.')]));
    };
    const input = el('input', {type: 'search', placeholder: 'Search sequences', 'aria-label': 'Search sequences', value: this.search,
      oninput: event => { this.search = event.target.value; draw(); }});
    this._focusSearch = () => input.focus();
    const filterChip = (value, label) => el('button', {class: `chip${this.kindFilter === value ? ' on' : ''}`, type: 'button',
      'aria-pressed': String(this.kindFilter === value), onclick: () => { this.kindFilter = value; this.render(); }}, label);
    draw();
    return el('div', {class: 'card', style: 'overflow:hidden'},
      el('div', {class: 'search'}, icon('search'), input),
      el('div', {class: 'filters'}, filterChip('', 'All'), KINDS.map(k => filterChip(k.collection, k.filter))),
      el('div', {class: 'table-head'}, el('span', {}), el('span', {}, 'Name'), el('span', {}, 'Plays on'), el('span', {}, 'Colours'), el('span', {})),
      rowsBox);
  }

  sequenceRow(collection, s) {
    const on = this.playing(s.id);
    const ok = this.canPlay(collection, s);
    const open = () => this.edit(collection, s);
    return el('div', {class: 'row', role: 'button', tabindex: '0', onclick: open,
      onkeydown: event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); } }},
    el('span', {class: 'kind', title: KIND[collection].name}, icon(KIND[collection].icon)),
    el('div', {style: 'min-width:0'},
      el('div', {class: 'name'}, s.name, s.system ? el('span', {class: 'badge', title: 'Only for actions and automations'}, 'System') : null,
        on ? el('span', {class: 'live', style: 'margin-left:8px'}, 'Playing') : null),
      el('div', {class: 'sub'}, this.summary(collection, s))),
    el('div', {class: 'where'}, this.where(collection, s)),
    el('div', {class: 'swatch-cell'}, this.swatch(collection, s)),
    iconButton(on ? 'stop' : 'play', on ? `Stop ${s.name}` : ok ? `Play ${s.name}`
      : collection === 'light_sequences' && !s.lights.length ? 'Plays from a light’s popup' : 'You can’t control its lights',
    event => { event.stopPropagation(); this.toggle(collection, s); }, {disabled: !ok && !on, on}));
  }

  // ---- Groups tab ------------------------------------------------------------------------
  groupsView() {
    const row = (collection, g, iconName, sub) => el('button', {class: 'list-row', type: 'button', onclick: () => this.edit(collection, g)},
      el('span', {class: 'card-head', style: 'padding:0'}, el('span', {class: 'icon-bubble'}, icon(iconName))),
      el('span', {class: 't'}, el('div', {class: 'card-title'}, g.name), el('div', {class: 'card-sub'}, sub)),
      icon('open'));
    const lightGroups = this.list('light_groups');
    const roomGroups = this.list('room_groups');
    const floors = this.data.room_group_list.filter(g => g.floor);
    return el('div', {class: 'stack'},
      el('div', {class: 'card'}, el('div', {class: 'section-title'}, 'Light groups'),
        lightGroups.length ? lightGroups.map(g => row('light_groups', g, 'group',
          `${this.area(g.area_id)?.name || 'No room'} · ${g.lights.map(e => this.lightName(e)).join(' → ') || 'no lights'}`))
          : el('div', {class: 'hint', style: 'padding:0 16px 16px'}, 'Group lights to play one sequence on all of them, together or as a chase.')),
      el('div', {class: 'card'}, el('div', {class: 'section-title'}, 'Room groups'),
        roomGroups.map(g => row('room_groups', g, 'rooms', g.areas.map(a => this.area(a)?.name || a).join(', ') || 'no rooms')),
        el('div', {class: 'hint', style: 'padding:0 16px 16px'}, floors.length
          ? `Your Home Assistant floors (${floors.map(f => f.name).join(', ')}) work as room groups too.`
          : 'Group rooms to light them together. Home Assistant floors work as room groups too.')));
  }

  // ---- editor ----------------------------------------------------------------------------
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

  // What a group, room or room group sequence plays on; changing it starts its choices afresh.
  targetPicker(collection, item) {
    const pick = (options, key, label, reset) => this.sel({select: {mode: 'dropdown', options}}, item[key] || '',
      v => { if (v && v !== item[key]) { item[key] = v; reset(); this.render(); } }, {label, required: true});
    if (collection === 'light_sequences') {
      return this.lightPicker(item.lights, v => { item.lights = v; }, 'Plays on',
        'Play uses these lights. Leave empty to offer it on every light, from the light’s popup.');
    }
    if (collection === 'group_sequences') {
      return pick(this.list('light_groups').map(g => ({value: g.id, label: g.name})), 'group_id', 'Light group', () => {});
    }
    if (collection === 'room_sequences') {
      return pick(this.roomsWithLights().map(a => ({value: a.id, label: a.name})), 'area_id', 'Room',
        () => { item.assignments = {}; });
    }
    if (collection === 'room_group_sequences') {
      return pick(this.data.room_group_list.map(g => ({value: g.id, label: g.floor ? `${g.name} (floor)` : g.name})),
        'room_group', 'Floor or room group', () => { item.rooms = {}; });
    }
    return null;
  }

  editorView() {
    const {collection, item} = this.editor;
    if (!customElements.get('ha-selector')) {
      return el('div', {class: 'card', style: 'padding:16px'}, 'This Home Assistant version doesn’t offer the form components this editor uses.');
    }
    const isSequence = SEQUENCE_COLLECTIONS.includes(collection);
    const kind = isSequence ? KIND[collection].name : collection === 'light_groups' ? 'Light group' : 'Room group';
    const title = this.shadowRoot.querySelector('.toolbar .title');
    const body = {
      light_sequences: () => this.lightSequenceForm(item),
      group_sequences: () => this.groupSequenceForm(item),
      room_sequences: () => this.roomSequenceForm(item),
      room_group_sequences: () => this.roomGroupSequenceForm(item),
      house_sequences: () => this.houseSequenceForm(item),
      light_groups: () => this.lightGroupForm(item),
      room_groups: () => this.roomGroupForm(item),
    }[collection]();
    const target = isSequence ? this.targetPicker(collection, item) : null;
    return el('form', {class: 'wrap', onsubmit: event => { event.preventDefault(); this.save(); }},
      el('div', {class: 'card editor-card'},
        el('h2', {}, isSequence ? `Sequence for ${kind.toLowerCase()}` : kind),
        el('div', {class: 'fields two'},
          this.sel({text: {}}, item.name, v => {
            item.name = v || '';
            const t = this.shadowRoot.querySelector('.toolbar .title');
            if (t) t.textContent = item.name || 'New';
          }, {label: 'Name', required: true}),
          target),
        isSequence ? el('div', {class: 'fields', style: 'margin-top:12px'}, this.sel({boolean: {}}, !!item.system,
          v => { item.system = !!v; }, {label: 'Only for automations',
            helper: 'Hidden from the Play tab, light popups and select entities. Actions and automations start it by its ID or name.'}))
          : null,
        item.id ? el('div', {class: 'id-line'}, 'ID for actions and automations: ', el('code', {}, item.id)) : null),
      el('div', {class: 'card editor-card'}, body));
  }

  lightPicker(lights, onChange, label, helper) {
    return this.sel({entity: {multiple: true, filter: {domain: 'light'}}}, lights.slice(),
      v => onChange(Array.isArray(v) ? v : []), {label, helper, required: false});
  }

  lightSequenceForm(item) {
    item.effect = item.effect || 'flow';
    item.params = withDefaults(item.effect, item.params);
    const cards = el('div', {class: 'effects', role: 'radiogroup', 'aria-label': 'Effect'}, EFFECTS.map(([value, name, mdi, about]) =>
      el('button', {type: 'button', class: 'effect', role: 'radio', 'aria-checked': String(item.effect === value),
        onclick: () => {
          if (item.effect === value) return;
          item.effect = value;
          item.params = withDefaults(value);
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

  // A titled box of settings.
  section(title, ...children) {
    return el('section', {class: 'group'}, el('h3', {}, title), ...children);
  }

  // ---- flow: your own colours, in order ----------------------------------------------------
  flowEditor(item) {
    if (!item.steps?.length) item.steps = clone(DEFAULT_STEPS);
    const editor = this.editor;
    if (editor.point === undefined || editor.point >= item.steps.length) editor.point = 0;
    const strip = el('div', {class: 'flow-strip', role: 'group', 'aria-label': 'The sequence over time'});
    const board = el('div', {class: 'board'});
    const pointPanel = el('div', {class: 'point'});
    const total = el('span', {class: 'total'});
    const bulk = el('div', {class: 'fields two'});
    const redraw = () => {
      total.textContent = flowSummary(item);
      this.drawStrip(item, strip, select);
      this.drawBoard(item, board, select);
      this.changed();
    };
    const select = i => {
      editor.point = clamp(i, 0, item.steps.length - 1);
      pointPanel.replaceChildren(...this.pointEditor(item, redraw, select));
      bulk.replaceChildren(...this.bulkTiming(item, select));
      redraw();
    };
    select(editor.point);
    return [
      this.section('Colours, in order',
        el('div', {class: 'note'}, 'The light fades into each colour, stays on it, then fades into the next. '
          + 'Pick a colour below to change it.'),
        strip, total, board, pointPanel),
      this.section('Timing',
        el('div', {class: 'note'}, 'Set the same fade and stay for every colour at once.'),
        bulk,
        el('div', {class: 'fields two'},
          this.sel({boolean: {}}, !!item.loop, v => { item.loop = !!v; this.render(); }, {label: 'Repeat until stopped'}),
          item.loop ? null : this.sel({select: {mode: 'dropdown', options: [
            {value: 'keep', label: 'Stay on the last colour'}, {value: 'restore', label: 'Put the lights back'}]}},
          item.on_finish === 'restore' ? 'restore' : 'keep', v => { item.on_finish = v || 'keep'; },
          {label: 'When it ends', required: true}))),
    ];
  }

  // The whole sequence as one bar, each colour as wide as its time; click a part to pick it.
  drawStrip(item, box, select) {
    const steps = item.steps;
    box.replaceChildren(...steps.map((s, i) => {
      const time = (Number(s.transition) || 0) + (Number(s.hold) || 0);
      const before = i ? css(stepRgb(steps[i - 1])) : (item.loop ? css(stepRgb(steps[steps.length - 1])) : FADE_IN);
      const fade = time ? Math.round(((Number(s.transition) || 0) / time) * 100) : 0;
      const color = css(stepRgb(s));
      return el('button', {type: 'button', class: i === this.editor.point ? 'on' : '',
        style: `flex:${Math.max(0.15, time)} 1 0;background:linear-gradient(90deg,${before} 0%,${color} ${fade}%,${color} 100%)`,
        title: `${i + 1}. ${describeColor(s)}`, 'aria-label': `Colour ${i + 1}: ${describeColor(s)}`, onclick: () => select(i)});
    }));
  }

  drawBoard(item, box, select) {
    const steps = item.steps;
    box.replaceChildren(
      ...steps.map((s, i) => el('button', {type: 'button', class: 'pt', 'aria-pressed': String(i === this.editor.point),
        onclick: () => select(i)},
      el('span', {class: 'pt-color', style: `background:${css(stepRgb(s))}`}, el('span', {class: 'pt-num'}, String(i + 1))),
      el('span', {class: 'pt-name'}, describeColor(s)),
      el('span', {class: 'pt-time'}, `fade ${seconds(Number(s.transition) || 0)} · stay ${seconds(Number(s.hold) || 0)}`))),
      steps.length < 100 ? el('button', {type: 'button', class: 'pt add', onclick: () => {
        const last = steps[steps.length - 1];
        // A different colour from the last one, so the new card stands out: the next hue, or another white.
        const next = last.mode === 'color_temp' ? {mode: 'color_temp', kelvin: last.kelvin >= 4000 ? 2700 : 5000}
          : {mode: 'hs', hs: [((last.mode === 'hs' ? last.hs[0] : 0) + 60) % 360, 100]};
        steps.push({...next, brightness: last.brightness || 100, transition: last.transition ?? 1, hold: last.hold ?? 1});
        select(steps.length - 1);
      }}, icon('plus'), 'Add colour') : null);
  }

  pointEditor(item, redraw, select) {
    const i = this.editor.point;
    const steps = item.steps;
    const step = steps[i];
    const move = d => { steps.splice(i + d, 0, ...steps.splice(i, 1)); select(i + d); };
    const head = el('span', {class: 'step-title'}, `Colour ${i + 1} of ${steps.length}`);
    return [
      el('div', {class: 'step-head'}, head, el('span', {class: 'spacer'}),
        iconButton('left', 'Move earlier', () => move(-1), {disabled: i === 0}),
        iconButton('chevron', 'Move later', () => move(1), {disabled: i === steps.length - 1}),
        iconButton('copy', 'Duplicate', () => { steps.splice(i + 1, 0, clone(step)); select(i + 1); }),
        iconButton('delete', 'Remove', () => { steps.splice(i, 1); select(Math.max(0, i - 1)); },
          {disabled: steps.length === 1})),
      this.colorChooser(step, redraw, STEP_MODES),
      el('div', {class: 'timing'},
        this.sel({number: {min: 0, max: 3600, step: 0.1, mode: 'box', unit_of_measurement: 's'}}, step.transition,
          v => { step.transition = Number(v) || 0; redraw(); },
          {label: 'Fade', helper: i || item.loop ? 'Seconds to fade in from the colour before.' : 'Seconds to fade in at the start.'}),
        this.sel({number: {min: 0, max: 86400, step: 0.1, mode: 'box', unit_of_measurement: 's'}}, step.hold,
          v => { step.hold = Number(v) || 0; redraw(); }, {label: 'Stay', helper: 'Seconds to stay on this colour.'})),
    ];
  }

  bulkTiming(item, select) {
    const same = key => (item.steps.every(s => Number(s[key]) === Number(item.steps[0][key])) ? Number(item.steps[0][key]) : null);
    const all = (key, label) => this.sel({number: {min: 0, max: key === 'hold' ? 86400 : 3600, step: 0.1, mode: 'box',
      unit_of_measurement: 's'}}, same(key), v => {
      if (v === null || v === undefined || v === '') return;
      item.steps.forEach(s => { s[key] = Number(v) || 0; });
      select(this.editor.point);
    }, {label, helper: same(key) === null ? 'Differs per colour; type a value to set them all.' : ''});
    return [all('transition', 'Every fade'), all('hold', 'Every stay')];
  }

  // Colour, white, brightness only or off for `target` (a step or a colour setting), with quick
  // picks of both colours and whites. It redraws itself; `refresh` is called after every change.
  colorChooser(target, refresh, modes) {
    const box = el('div', {class: 'chooser'});
    const draw = () => {
      const setMode = value => {
        target.mode = value;
        if (value === 'hs' && !target.hs) target.hs = [30, 100];
        if (value === 'color_temp' && !target.kelvin) target.kelvin = 2700;
        if (value !== 'off' && 'brightness' in target && !target.brightness) target.brightness = 100;
        refresh();
        draw();
      };
      const pick = value => {
        target.mode = value.mode;
        if (value.hs) target.hs = value.hs.slice();
        if (value.kelvin) target.kelvin = value.kelvin;
        if ('brightness' in target && !target.brightness) target.brightness = 100;
        refresh();
        draw();
      };
      const chosen = value => target.mode === value.mode && (value.hs
        ? target.hs && target.hs[0] === value.hs[0] && target.hs[1] === value.hs[1] : target.kelvin === value.kelvin);
      const quick = (name, value, text) => el('button', {type: 'button', class: `${text ? 'white' : 'preset'}${chosen(value) ? ' on' : ''}`,
        title: name, 'aria-label': name, style: text ? '' : `background:${pureColor(value)}`, onclick: () => pick(value)},
      text ? [el('span', {class: 'dot', style: `background:${pureColor(value)}`}), text] : []);
      const tabs = el('div', {class: 'modes', role: 'radiogroup', 'aria-label': 'Colour or white'},
        modes.map(([value, label, iconName]) => el('button', {type: 'button', class: 'mode', role: 'radio',
          'aria-checked': String(target.mode === value), onclick: () => setMode(value)}, icon(iconName), label)));
      const quicks = el('div', {class: 'quick'},
        el('div', {class: 'label-small'}, 'Quick picks'),
        el('div', {class: 'quick-row', role: 'group', 'aria-label': 'Colours'},
          PRESETS.map(([name, h, s]) => quick(name, {mode: 'hs', hs: [h, s]}))),
        el('div', {class: 'quick-row', role: 'group', 'aria-label': 'Whites'},
          WHITES.map(([name, k]) => quick(`${name} white · ${k} K`, {mode: 'color_temp', kelvin: k}, name))));
      const controls = [];
      if (target.mode === 'hs' || target.mode === 'color_temp') controls.push(quicks);
      if (target.mode === 'color_temp') {
        const label = () => `White · ${target.kelvin} K (lower is warmer)`;
        const temp = this.sel({color_temp: {unit: 'kelvin', min: Math.min(2000, target.kelvin), max: Math.max(6500, target.kelvin)}},
          target.kelvin, v => { target.kelvin = Math.round(Number(v) || 2700); temp.label = label(); now.lastChild.textContent = describeColor(target); refresh(); },
          {label: label()});
        controls.push(temp);
      }
      if ('brightness' in target && target.mode !== 'off') {
        controls.push(this.sel({number: {min: 1, max: 100, step: 1, mode: 'slider', unit_of_measurement: '%'}},
          target.brightness ?? 100, v => { target.brightness = Math.round(Number(v) || 1); refresh(); }, {label: 'Brightness'}));
      }
      if (target.mode === 'off') controls.push(el('div', {class: 'note'}, 'The light turns off (fading out over the fade time).'));
      if (target.mode === 'brightness') controls.unshift(el('div', {class: 'note'}, 'Keeps the light’s colour and changes only its brightness.'));
      const swatch = el('span', {class: 'swatch', style: `background:${pureColor(target)}`});
      const now = el('div', {class: 'now'}, swatch, el('span', {}, describeColor(target)));
      const wheel = target.mode === 'hs' ? this.colorPicker(target, () => {
        swatch.style.background = pureColor(target);
        now.lastChild.textContent = describeColor(target);
        box.querySelectorAll('.preset.on').forEach(b => b.classList.remove('on'));
        refresh();
      }) : null;
      box.replaceChildren(
        modes.length > 1 ? tabs : null,
        el('div', {class: `step-body${wheel ? ' with-color' : ''}`}, wheel,
          el('div', {class: 'controls'}, now, ...controls)));
    };
    draw();
    return box;
  }

  // ---- the generated effects --------------------------------------------------------------
  effectSettings(item) {
    const p = item.params;
    const changed = () => this.changed();
    const num = (key, label, min, max, step, unit, mode = 'box', helper = '') => this.sel(
      {number: {min, max, step, mode, unit_of_measurement: unit}}, p[key],
      v => { p[key] = Number(v) || min; changed(); }, {label, helper});
    const pick = (key, label, options, after) => this.sel({select: {mode: 'list', options}}, p[key],
      v => { if (v) { p[key] = v; if (after) after(v); changed(); } }, {label, required: true});
    const colorBox = (target, label) => el('div', {class: 'color-setting'},
      label ? el('div', {class: 'label-small'}, label) : null, this.colorChooser(target, changed, COLOR_MODES));
    const note = text => el('div', {class: 'note'}, text);
    const two = (...children) => el('div', {class: 'fields two'}, ...children);
    const forms = {
      color_loop: () => [
        this.section('Colours',
          pick('source', 'Which colours', [{value: 'wheel', label: 'Every colour: round the colour wheel'},
            {value: 'colors', label: 'My own colours (or whites), in order'}], () => this.render()),
          p.source === 'colors'
            ? this.paletteEditor(p.colors, 2)
            : two(num('saturation', 'Saturation', 0, 100, 1, '%', 'slider', 'Lower gives softer, paler colours.'))),
        this.section('Speed and brightness',
          note('In a group set to “one after another”, each light is a step behind the previous one, so the colours travel along the group.'),
          two(num('period', 'Time per round', 3, 3600, 1, 's'),
            pick('direction', 'Direction', p.source === 'colors'
              ? [{value: 'forward', label: 'In order'}, {value: 'reverse', label: 'Backwards'}]
              : [{value: 'forward', label: 'Red → yellow → green'}, {value: 'reverse', label: 'Red → purple → blue'}]),
            num('brightness', 'Brightness', 1, 100, 1, '%', 'slider')))],
      breathe: () => [
        this.section('Colour', colorBox(p.color)),
        this.section('Speed and brightness',
          two(num('low', 'Lowest brightness', 1, 100, 1, '%', 'slider'), num('high', 'Highest brightness', 1, 100, 1, '%', 'slider'),
            num('period', 'Time per breath', 1, 600, 0.5, 's')))],
      candle: () => [
        this.section('Colour',
          pick('tone', 'Flicker style', [{value: 'candle', label: 'Candle: soft and gentle'},
            {value: 'fire', label: 'Fire: livelier, with flares'}], tone => {
            const other = CANDLE_COLORS[tone === 'fire' ? 'candle' : 'fire'];
            if (JSON.stringify(p.color) === JSON.stringify(other)) { p.color = clone(CANDLE_COLORS[tone]); this.render(); }
          }),
          note('Pick a white for a cosy flicker on white bulbs, or any colour (blue for a TV glow, red for embers).'),
          colorBox(p.color)),
        this.section('Flicker',
          note('Every light flickers on its own, so a room of them looks like real candles.'),
          two(num('brightness', 'Brightness', 1, 100, 1, '%', 'slider'), num('flicker', 'Flicker strength', 0, 100, 1, '%', 'slider'),
            num('speed', 'Time per flicker', 0.4, 10, 0.1, 's')))],
      twinkle: () => [
        this.section('Colours',
          note('Each light changes to another colour from these, at its own random moment.'),
          this.paletteEditor(p.colors, 1)),
        this.section('Timing and brightness',
          two(num('interval', 'Time between changes (about)', 1, 3600, 0.5, 's'), num('fade', 'Fade', 0, 60, 0.1, 's'),
            num('low', 'Lowest brightness', 1, 100, 1, '%', 'slider'), num('high', 'Highest brightness', 1, 100, 1, '%', 'slider')))],
      sunrise: () => [
        this.section('Sunrise or sunset',
          two(pick('direction', 'Direction', [{value: 'sunrise', label: 'Sunrise: dim to bright'},
            {value: 'sunset', label: 'Sunset: bright to dim, then off'}], () => {
            [p.start, p.end] = [p.end, p.start];
            this.render();
          }),
          this.sel({number: {min: 0.5, max: 240, step: 0.5, mode: 'box', unit_of_measurement: 'min'}}, round1(p.duration / 60),
            v => { p.duration = Math.max(10, Math.round((Number(v) || 1) * 60)); changed(); }, {label: 'Duration'}),
          num('brightness', p.direction === 'sunset' ? 'Starting brightness' : 'Final brightness', 1, 100, 1, '%', 'slider'),
          p.direction === 'sunset' ? null : this.sel({select: {mode: 'dropdown', options: [
            {value: 'keep', label: 'Stay on'}, {value: 'restore', label: 'Put the lights back'}]}},
          item.on_finish === 'restore' ? 'restore' : 'keep', v => { item.on_finish = v || 'keep'; },
          {label: 'When it ends', required: true})),
          note('It plays once. Brightness follows a natural curve: slow at first, then faster.')),
        this.section('Colours',
          note('Use two whites for a plain white wake-up light, or a colour and a white. Between a colour and a '
            + 'white it passes through deep amber, like the sky.'),
          el('div', {class: 'pair'}, colorBox(p.start, 'Starts at'), colorBox(p.end, 'Ends at')))],
      strobe: () => [
        this.section('Colour', colorBox(p.color)),
        this.section('Flashes',
          note('Flashes, then puts the lights back as they were. Good for doorbells and alerts: make it a system '
            + 'sequence and start it from an automation. Bulbs take only a few commands a second, so 0.3 s is the fastest.'),
          two(num('flashes', 'Flashes', 1, 100, 1, ''), num('brightness', 'Brightness', 1, 100, 1, '%', 'slider'),
            num('on', 'On time', 0.3, 10, 0.1, 's'), num('off', 'Off time', 0.3, 10, 0.1, 's')))],
      native: () => this.section('Built-in effect', ...this.nativeForm(item)),
    };
    return forms[item.effect]();
  }

  // A list of colours (or whites): pick one to change it, add or remove them.
  paletteEditor(colors, least) {
    const editor = this.editor;
    const box = el('div', {class: 'color-setting'});
    const draw = () => {
      if (editor.swatch === undefined || editor.swatch >= colors.length) editor.swatch = 0;
      const current = colors[editor.swatch];
      const chips = colors.map((c, i) => el('button', {type: 'button', class: `chip-color${i === editor.swatch ? ' on' : ''}`,
        style: `background:${pureColor(c)}`, title: describeColor(c), 'aria-label': `Colour ${i + 1}: ${describeColor(c)}`,
        onclick: () => { editor.swatch = i; draw(); }}));
      box.replaceChildren(
        el('div', {class: 'palette'}, chips,
          colors.length < 12 ? el('button', {type: 'button', class: 'act', onclick: () => {
            colors.push({mode: 'hs', hs: [Math.round(Math.random() * 360), 100]});
            editor.swatch = colors.length - 1;
            draw();
            this.changed();
          }}, icon('plus'), 'Add') : null,
          colors.length > least ? el('button', {type: 'button', class: 'act danger', onclick: () => {
            colors.splice(editor.swatch, 1);
            editor.swatch = 0;
            draw();
            this.changed();
          }}, icon('delete'), 'Remove this one') : null),
        el('div', {class: 'label-small'}, `Colour ${editor.swatch + 1} of ${colors.length}`),
        this.colorChooser(current, () => {
          chips[editor.swatch].style.background = pureColor(current);
          chips[editor.swatch].title = describeColor(current);
          this.changed();
        }, COLOR_MODES));
    };
    draw();
    return box;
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

  // HA's colour wheel (or its RGB picker while the wheel loads) for a step's hue and saturation.
  colorPicker(step, refresh) {
    const box = el('div', {class: 'color'});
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
        picker = wheel;
      } else {
        picker = this.sel({color_rgb: {}}, hsToRgb(step.hs), v => { if (v) { step.hs = rgbToHs(v); refresh(); } },
          {label: 'Color'});
      }
      box.replaceChildren(picker);
    };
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
    const scroll = root.querySelector('.content')?.scrollTop;
    const searching = root.activeElement?.type === 'search';
    root.innerHTML = '';
    this._selectors = [];
    this._wheelWaiters = [];
    this._lamps = [];
    this._strip = null;
    this._onStep = null;
    this._focusSearch = null;
    root.append(el('style', {}, CSS + SHELL_CSS));
    if (!this.data) {
      root.append(this.mainToolbar(), el('div', {class: 'content'}, el('div', {class: 'wrap'},
        this.error ? el('div', {class: 'card', style: 'padding:16px'}, el('div', {class: 'error', role: 'alert'}, this.error))
          : el('div', {class: 'hint', style: 'padding:16px'}, 'Loading…'))));
      return;
    }
    if (this.editor) {
      root.append(this.editorToolbar(), el('div', {class: 'content'}, this.editorView()),
        el('button', {class: 'fab', type: 'button', onclick: () => this.save()}, icon('save'), 'Save'));
    } else {
      const view = {play: () => this.playView(), sequences: () => this.sequencesView(), groups: () => this.groupsView()}[this.tab]();
      root.append(this.mainToolbar(), el('div', {class: 'content'}, el('div', {class: 'wrap'}, view)));
      if (this.canEdit && this.tab !== 'groups') {
        root.append(el('button', {class: 'fab', type: 'button', onclick: () => this.addSequenceDialog()}, icon('plus'), 'Add sequence'));
      }
      if (this.canEdit && this.tab === 'groups') {
        root.append(el('button', {class: 'fab', type: 'button', onclick: () => this.addGroupDialog()}, icon('plus'), 'Add group'));
      }
      this.paintLamps();
    }
    if (this.dialog) root.append(this.dialogView());
    if (scroll) root.querySelector('.content').scrollTop = scroll;
    if (searching && this._focusSearch) this._focusSearch();
  }
}

if (!customElements.get('light-sequencer-panel')) customElements.define('light-sequencer-panel', LightSequencerPanel);
