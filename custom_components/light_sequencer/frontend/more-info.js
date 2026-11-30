// Light Sequencer: adds a "Sequences" section to Home Assistant's own light popup (more-info).
// Pick where (this light, its room, its floor, the house) to play or stop the sequences that
// cover this light, or pick Effects to play any effect on this light alone. Loaded for every
// user; the server only offers what the user may control.
//
// Defensive by design: it hooks the popup's light element (`more-info-light`) through Lit's
// public `updated` lifecycle and appends one element to its shadow root. If HA renames that
// element, changes how it renders, or the server doesn't answer, it adds nothing and logs once.
// Its buttons are HA's own, through the shared ha-panel-kit.
import {adopt, kitCss, el, button, iconButton} from './ha-panel-kit-0.5.5/index.js';

const TAG = 'more-info-light';
const SECTION = 'light-sequencer-section';
const LEVEL_LABEL = {light: 'This light', room: 'Room', floor: 'Floor', house: 'House', effect: 'Effects'};
const PLAY = 'M8,5.14V19.14L19,12.14L8,5.14Z';
const STOP = 'M18,18H6V6H18V18Z';
let warned = false;

function warn(...args) {
  if (!warned) console.warn('Light Sequencer popup:', ...args);
  warned = true;
}

const CSS = `
:host{display:block;margin-top:24px}
.wrap{border-top:1px solid var(--divider-color,rgba(127,127,127,.2));padding-top:16px}
h3{margin:0 0 12px;font-size:16px;font-weight:500;color:var(--primary-text-color)}
.levels{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}
.row{display:flex;align-items:center;gap:4px;padding:2px 0;min-height:48px}
.name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--primary-text-color)}
.playing{color:var(--primary-color);font-size:12px;margin-left:6px}
.on{color:var(--primary-color)}
.err{color:var(--error-color,#db4437);font-size:13px;margin-top:8px}
.note{color:var(--secondary-text-color);font-size:13px}`;

class LightSequencerSection extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode: 'open'});
    adopt(this.shadowRoot, kitCss);
    this._data = null;
    this._pick = null; // "level|target" chosen in the picker
    this._error = '';
  }

  set hass(hass) { this._hass = hass; }

  set entityId(entityId) {
    if (entityId === this._entityId) return;
    this._entityId = entityId;
    this._data = null;
    this._pick = null;
    this.load();
  }

  connectedCallback() {
    this._subscribe();
  }

  disconnectedCallback() {
    if (this._unsub) this._unsub.then(unsub => unsub()).catch(() => {});
    this._unsub = null;
  }

  _subscribe() {
    const conn = this._hass?.connection;
    if (!conn || this._unsub) return;
    // Refresh when any sequence starts or stops, so the play/stop buttons stay true.
    this._unsub = conn.subscribeMessage(() => this.load(), {type: 'light_sequencer/subscribe'}).catch(() => null);
  }

  async load() {
    const entityId = this._entityId;
    if (!this._hass || !entityId) return;
    try {
      const data = await this._hass.callWS({type: 'light_sequencer/for_light', entity_id: entityId});
      if (entityId !== this._entityId) return;
      this._data = data;
    } catch (err) {
      this._data = null; // Disabled, older server, or no access: show nothing.
    }
    this.render();
  }

  async act(message) {
    this._error = '';
    try {
      await this._hass.callWS(message);
    } catch (err) {
      this._error = err?.message || 'That didn’t work.';
    }
    await this.load();
  }

  render() {
    const levels = this._data?.levels || [];
    this.style.display = levels.length ? '' : 'none';
    const root = this.shadowRoot;
    if (!levels.length) { root.replaceChildren(); return; }
    const key = l => `${l.level}|${l.target}`;
    if (!levels.some(l => key(l) === this._pick)) {
      // Default to the level of whatever plays on this light now, else the light itself.
      const active = this._data.active;
      this._pick = key(levels.find(l => active && l.level === active.level && l.target === active.target) || levels[0]);
    }
    const level = levels.find(l => key(l) === this._pick);
    const canControl = this._data.can_control !== false;
    const isEffect = level.level === 'effect';
    // HA's own buttons, through the shared kit: where to look, then play / stop per sequence.
    const picks = levels.map(l => button(
      ['light', 'house', 'effect'].includes(l.level) ? LEVEL_LABEL[l.level] : `${LEVEL_LABEL[l.level]}: ${l.name}`,
      {appearance: key(l) === this._pick ? 'filled' : 'outlined', size: 'small',
        onClick: () => { this._pick = key(l); this.render(); }}));
    const rows = level.sequences.map(s => {
      const playing = s.running.length > 0;
      return el('div', {class: 'row'},
        el('span', {class: 'name'}, s.name,
          s.here ? el('span', {class: 'playing'}, 'playing here') : playing ? el('span', {class: 'playing'}, 'playing') : null),
        iconButton({path: PLAY, label: `Play ${s.name}`, disabled: !canControl, class: s.here ? 'on' : null, onClick: () => {
          const message = {type: 'light_sequencer/start', sequence_id: s.id};
          if (isEffect) message.entity_ids = [this._entityId]; // On this light only.
          this.act(message);
        }}),
        iconButton({path: STOP, label: `Stop ${s.name}`, disabled: !(playing && canControl), onClick: () =>
          this.act(isEffect ? {type: 'light_sequencer/stop', entity_ids: [this._entityId]}
            : {type: 'light_sequencer/stop', sequence_id: s.id})}));
    });
    root.replaceChildren(el('style', null, CSS), el('div', {class: 'wrap'},
      el('h3', null, 'Sequences'),
      el('div', {class: 'levels', role: 'group', 'aria-label': 'Where'}, picks),
      rows,
      canControl ? null : el('div', {class: 'note'}, 'View only.'),
      this._error ? el('div', {class: 'err', role: 'alert'}, this._error) : null));
  }
}

// HA 2026.x gives more-info-light its services through Lit context rather than a `hass`
// property, so fall back to the app root's `hass` (only callWS and the connection are used).
function hassFor(host) {
  return host.hass || document.querySelector('home-assistant')?.hass;
}

function attach(host) {
  const root = host.shadowRoot;
  const entityId = host.stateObj?.entity_id;
  const hass = hassFor(host);
  if (!root || !hass?.callWS || !entityId || !entityId.startsWith('light.')) return;
  let section = root.querySelector(SECTION);
  if (!section) {
    section = document.createElement(SECTION);
    section.style.display = 'none'; // Until there is something to show.
    root.append(section);
  }
  section.hass = hass;
  section.entityId = entityId;
  if (!section._unsub && section.isConnected) section._subscribe();
}

function install() {
  if (!customElements.get(SECTION)) customElements.define(SECTION, LightSequencerSection);
  customElements.whenDefined(TAG).then(() => {
    const proto = customElements.get(TAG)?.prototype;
    if (!proto || typeof proto.updated !== 'function' && !('updated' in proto)) {
      warn(`${TAG} is not the element this module expects; the Sequences section is off.`);
      return;
    }
    const original = proto.updated;
    proto.updated = function (...args) {
      if (original) original.apply(this, args);
      try { attach(this); } catch (err) { warn(err); }
    };
  }).catch(warn);
}

if (!window.__lightSequencerMoreInfo) {
  window.__lightSequencerMoreInfo = true;
  try { install(); } catch (err) { warn(err); }
}
