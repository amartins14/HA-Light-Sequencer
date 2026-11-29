// Light Sequencer: adds a "Sequences" section to Home Assistant's own light popup (more-info).
// Pick where (this light, its room, its floor, the house) to play or stop the sequences that
// cover this light, or pick Effects to play any effect on this light alone. Loaded for every
// user; the server only offers what the user may control.
//
// Defensive by design: it hooks the popup's light element (`more-info-light`) through Lit's
// public `updated` lifecycle and appends one element to its shadow root. If HA renames that
// element, changes how it renders, or the server doesn't answer, it adds nothing and logs once.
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
.chip{font:inherit;font-size:13px;border:1px solid var(--divider-color,rgba(127,127,127,.3));background:none;
  color:var(--primary-text-color);border-radius:16px;padding:6px 12px;cursor:pointer;min-height:32px;max-width:100%;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chip small{color:var(--secondary-text-color);margin-right:4px}
.chip[aria-pressed="true"]{background:var(--primary-color);border-color:var(--primary-color);color:var(--text-primary-color,#fff)}
.chip[aria-pressed="true"] small{color:inherit;opacity:.8}
.row{display:flex;align-items:center;gap:8px;padding:6px 0;min-height:40px}
.name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--primary-text-color)}
.playing{color:var(--primary-color);font-size:12px;margin-left:6px}
.btn{display:inline-grid;place-items:center;width:40px;height:40px;border-radius:50%;border:0;cursor:pointer;
  background:var(--secondary-background-color,rgba(127,127,127,.12));color:var(--primary-text-color)}
.btn.on{background:var(--primary-color);color:var(--text-primary-color,#fff)}
.btn:disabled{opacity:.4;cursor:default}
.btn svg{width:20px;height:20px;fill:currentColor}
.err{color:var(--error-color,#db4437);font-size:13px;margin-top:8px}
.note{color:var(--secondary-text-color);font-size:13px}`;

function icon(path) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"></path></svg>`;
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
}

class LightSequencerSection extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode: 'open'});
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
    if (!levels.length) { this.shadowRoot.innerHTML = ''; return; }
    const key = l => `${l.level}|${l.target}`;
    if (!levels.some(l => key(l) === this._pick)) {
      // Default to the level of whatever plays on this light now, else the light itself.
      const active = this._data.active;
      this._pick = key(levels.find(l => active && l.level === active.level && l.target === active.target) || levels[0]);
    }
    const level = levels.find(l => key(l) === this._pick);
    const canControl = this._data.can_control !== false;
    const chips = levels.map(l => `<button class="chip" data-pick="${escapeHtml(key(l))}" aria-pressed="${key(l) === this._pick}"
      title="${escapeHtml(LEVEL_LABEL[l.level])}: ${escapeHtml(l.name)}"><small>${escapeHtml(LEVEL_LABEL[l.level])}</small>${
      ['light', 'house', 'effect'].includes(l.level) ? '' : escapeHtml(l.name)}</button>`).join('');
    const rows = level.sequences.map(s => {
      const playing = s.running.length > 0;
      return `<div class="row"><span class="name">${escapeHtml(s.name)}${
        s.here ? '<span class="playing">playing here</span>' : playing ? '<span class="playing">playing</span>' : ''}</span>
        <button class="btn${s.here ? ' on' : ''}" data-play="${escapeHtml(s.id)}" aria-label="Play ${escapeHtml(s.name)}" ${
          canControl ? '' : 'disabled'}>${icon(PLAY)}</button>
        <button class="btn" data-stop="${escapeHtml(s.id)}" aria-label="Stop ${escapeHtml(s.name)}" ${
          playing && canControl ? '' : 'disabled'}>${icon(STOP)}</button></div>`;
    }).join('');
    this.shadowRoot.innerHTML = `<style>${CSS}</style><div class="wrap"><h3>Sequences</h3>
      <div class="levels" role="group" aria-label="Level">${chips}</div>${rows}
      ${canControl ? '' : '<div class="note">View only.</div>'}
      ${this._error ? `<div class="err" role="alert">${escapeHtml(this._error)}</div>` : ''}</div>`;
    this.shadowRoot.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
      this._pick = b.dataset.pick; this.render();
    }));
    this.shadowRoot.querySelectorAll('[data-play]').forEach(b => b.addEventListener('click', () => {
      const message = {type: 'light_sequencer/start', sequence_id: b.dataset.play};
      if (level.level === 'effect') message.entity_ids = [this._entityId]; // On this light only.
      this.act(message);
    }));
    this.shadowRoot.querySelectorAll('[data-stop]').forEach(b => b.addEventListener('click', () => {
      this.act(level.level === 'effect' ? {type: 'light_sequencer/stop', entity_ids: [this._entityId]}
        : {type: 'light_sequencer/stop', sequence_id: b.dataset.stop});
    }));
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
