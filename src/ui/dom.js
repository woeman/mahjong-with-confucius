// Small DOM helpers shared by all screens.
import { tileSVG } from './tiles-svg.js';
import { ALL_KINDS } from '../engine/tiles.js';

// Convenience: let el.append()/replaceChildren() skip null/false children (so `cond ? node : null`
// can be passed directly) instead of printing "null".
if (typeof Element !== 'undefined' && !Element.prototype.__mjAppend) {
  for (const name of ['append', 'replaceChildren', 'prepend']) {
    const orig = Element.prototype[name];
    Element.prototype[name] = function (...kids) { return orig.apply(this, kids.filter((k) => k != null && k !== false)); };
  }
  Element.prototype.__mjAppend = true;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** h('div.card#x', { onclick, dataset, html, text, ...attrs }, ...children) */
export function h(tag, props = {}, ...kids) {
  const m = tag.match(/^([a-z0-9-]+)?((?:[.#][\w-]+)*)$/i);
  const el = document.createElement(m[1] || 'div');
  for (const part of (m[2] || '').match(/[.#][\w-]+/g) || []) {
    if (part[0] === '.') el.classList.add(part.slice(1)); else el.id = part.slice(1);
  }
  if (props == null || typeof props !== 'object' || props instanceof Node || Array.isArray(props)) { kids.unshift(props); props = {}; }
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'html') el.innerHTML = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'class') el.className += ' ' + v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

const KIND_SET = new Set(ALL_KINDS);
/** Lesson/event text markup: **bold**, [[m5]] inline tile, \n line breaks. Returns safe HTML. */
export function richText(str, { tileSize = 26 } = {}) {
  let s = esc(str);
  s = s.replace(/\n/g, '<br>'); // before inserting tiles: the SVG markup itself contains newlines
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\[\[([a-zA-Z0-9]+)\]\]/g, (all, k) => (KIND_SET.has(k)
    ? `<span class="tile tile-inline" data-kind="${k}">${tileSVG(k, { size: tileSize, depth: 'flat' })}</span>` : all));
  return s;
}

/** Brief, non-blocking toast message. */
export function toast(msg, { ms = 2600, tone = '' } = {}) {
  let host = $('#toasts');
  if (!host) { host = h('div#toasts', { 'aria-live': 'polite' }); document.body.append(host); }
  const t = h('div.toast', { class: tone }, msg);
  host.append(t);
  setTimeout(() => t.classList.add('out'), ms);
  setTimeout(() => t.remove(), ms + 400);
}

/** Modal dialog. Returns { el, close }. content: Node | string(html) */
export function modal(content, { title, wide = false, onClose, closeLabel = 'Close', actions, persistent = false } = {}) {
  const back = h('div.modal-back', { role: 'presentation' });
  const box = h('div.modal', { role: 'dialog', 'aria-modal': 'true', class: wide ? 'wide' : '' });
  const close = () => { back.classList.remove('in'); back.classList.add('out'); setTimeout(() => back.remove(), 200); document.removeEventListener('keydown', onKey); onClose && onClose(); };
  const onKey = (e) => { if (e.key === 'Escape' && !persistent) close(); };
  if (title) box.append(h('h2.modal-title', { html: title }));
  const body = h('div.modal-body');
  if (typeof content === 'string') body.innerHTML = content; else if (content) body.append(content);
  box.append(body);
  const foot = h('div.modal-actions');
  for (const a of actions || []) foot.append(h('button.btn', { class: a.primary ? 'btn-primary' : '', type: 'button', onclick: () => { if (a.onClick?.() !== false) close(); } }, a.label));
  if (closeLabel) foot.append(h('button.btn.btn-quiet', { type: 'button', onclick: close }, closeLabel));
  box.append(foot);
  back.append(box);
  back.addEventListener('click', (e) => { if (e.target === back && !persistent) close(); });
  document.addEventListener('keydown', onKey);
  document.body.append(back);
  requestAnimationFrame(() => back.classList.add('in'));
  return { el: box, body, close };
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
