// The page frame and small HA pieces: icon, iconButton, menuButton, page. Inside HA's
// frontend they are HA's own elements (ha-icon, ha-icon-button, ha-menu-button,
// ha-top-app-bar-fixed: the same header dashboards use). Elsewhere, plain elements styled
// with HA theme variables.
import { el, mdi } from '../core/el.js';
import { hasHa } from '../core/context.js';
import { v } from '../theme/tokens.js';

export const pageCss = /* css */ `
.hpk-page{display:flex;flex-direction:column;min-height:100%}
.hpk-bar{position:sticky;top:0;z-index:4;display:flex;align-items:center;gap:${v('ha-space-1')};min-height:56px;padding:0 ${v('ha-space-1')};
  background:${v('app-header-background-color')};color:${v('app-header-text-color')};border-bottom:1px solid ${v('divider-color')};box-sizing:border-box}
.hpk-bar-title{flex:1;min-width:0;margin:0 ${v('ha-space-3')};font-size:${v('ha-font-size-xl')};font-weight:${v('ha-font-weight-normal')};overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hpk-bar-actions{display:flex;align-items:center}
.hpk-icon{display:inline-block;width:24px;height:24px;fill:currentColor}
`;

// icon('mdi:lightbulb') -> ha-icon. Outside HA only an icon given as an MDI path can be
// drawn: icon('mdi:lightbulb', {path: LIGHTBULB_PATH}).
export function icon(name, { path, class: cls } = {}) {
  if (hasHa('ha-icon')) return el('ha-icon', { class: cls, icon: name });
  return path ? mdi(path, { class: ['hpk-icon', cls].filter(Boolean).join(' ') }) : el('span', { class: ['hpk-icon', cls] });
}

// iconButton({path, label, onClick, disabled, class}): path is an MDI path; label is the
// accessible name and tooltip.
export function iconButton({ path, label = '', onClick, disabled = false, class: cls } = {}) {
  if (hasHa('ha-icon-button')) {
    const b = el('ha-icon-button', { class: cls, onclick: onClick });
    Object.assign(b, { path, label, disabled });
    return b;
  }
  return el('button', { type: 'button', class: ['hpk-ibtn', cls], 'aria-label': label || null, title: label || null, disabled, onclick: onClick },
    path ? mdi(path) : null);
}

// menuButton(hass, narrow): HA's sidebar button for a panel's header. Null outside HA.
export function menuButton(hass, narrow) {
  if (!hasHa('ha-menu-button')) return null;
  const m = el('ha-menu-button');
  Object.assign(m, { hass, narrow }); // older HA versions read these; newer ones ignore them
  return m;
}

// page({title, hass, narrow, actions, class}, ...content): a panel's whole page, with HA's
// header bar (sidebar button, title, action buttons) and the content scrolling below it.
export function page({ title = '', hass, narrow = false, actions, class: cls } = {}, ...content) {
  if (hasHa('ha-top-app-bar-fixed')) {
    const bar = el('ha-top-app-bar-fixed', { class: cls },
      el('div', { slot: 'navigationIcon' }, menuButton(hass, narrow)),
      el('div', { slot: 'title' }, title),
      actions?.length ? el('div', { slot: 'actionItems' }, actions) : null,
      content);
    bar.narrow = !!narrow;
    return bar;
  }
  return el('div', { class: ['hpk-page', cls] },
    el('header', { class: 'hpk-bar' }, menuButton(hass, narrow), el('h1', { class: 'hpk-bar-title' }, title),
      actions?.length ? el('div', { class: 'hpk-bar-actions' }, actions) : null),
    el('div', null, content));
}
