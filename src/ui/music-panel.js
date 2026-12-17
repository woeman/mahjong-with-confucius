// The floating music button (♪) and its panel: what's playing, previous/play/next, every track, music and
// garden-sound volumes, and the garden's time of day and weather. Available on every screen.
import { h } from './dom.js';
import * as audio from './garden-audio.js';
import * as garden from './garden.js';

const TIMES = [['cycle', 'Slow day'], ['real', 'My clock'], ['dawn', 'Dawn'], ['day', 'Day'], ['golden', 'Golden'], ['dusk', 'Dusk'], ['night', 'Night']];
const SEASONS = [['auto', 'By the calendar'], ['spring', 'Spring 春'], ['summer', 'Summer 夏'], ['autumn', 'Autumn 秋'], ['winter', 'Winter 冬']];
const WEATHERS = [['auto', 'Changing'], ['clear', 'Clear'], ['cloudy', 'Cloudy'], ['mist', 'Mist'], ['rain', 'Rain'], ['snow', 'Snow']];

const ICON_NOTE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M9 18.5a2.5 2.5 0 1 1-2.5-2.5c.36 0 .7.07 1 .2V5.6l11-2.4v12.3a2.5 2.5 0 1 1-2.5-2.5c.36 0 .7.07 1 .2V7.3L9 8.9z"/></svg>';
const ICON_OFF = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M9 18.5a2.5 2.5 0 1 1-2.5-2.5c.36 0 .7.07 1 .2V5.6l11-2.4v12.3a2.5 2.5 0 1 1-2.5-2.5c.36 0 .7.07 1 .2V7.3L9 8.9z" opacity=".45"/><path d="M4 4l16 16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

let store = null, fab = null, panel = null, open = false;

export function mount(theStore) {
  store = theStore;
  fab = h('button.music-fab', { type: 'button', 'aria-label': 'Music and garden', 'aria-expanded': 'false', onclick: (e) => { e.stopPropagation(); toggle(); } });
  panel = h('div.music-panel', { role: 'dialog', 'aria-label': 'Music and garden', hidden: true, onclick: (e) => e.stopPropagation() });
  document.body.append(fab, panel);
  document.addEventListener('click', () => { if (open) toggle(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) toggle(false); });
  document.addEventListener('music:toggle', () => toggle());
  window.addEventListener('hashchange', () => { if (open) toggle(false); });
  audio.bindAtmosphere(garden.readings);
  audio.music.on(() => { paintFab(); if (open) paint(); });
  // sound needs one tap or key press first (browser rule); start then, as the settings say
  const kick = () => {
    const s = store.load().settings;
    if (!s.musicOn && !s.ambOn) return;
    if (audio.start()) { window.removeEventListener('pointerdown', kick, true); window.removeEventListener('keydown', kick, true); applyAudio(s); }
  };
  window.addEventListener('pointerdown', kick, true); window.addEventListener('keydown', kick, true);
  audio.music.loadFiles().then(() => { if (open) paint(); });
  paintFab();
}

/** Push settings into the sound engine (called by applySettings on every change). */
export function applyAudio(s) {
  audio.setVolumes({ music: s.musicVol ?? 0.45, amb: s.ambOn === false ? 0 : (s.ambVol ?? 0.5) });
  const want = s.musicOn ? (s.musicTrack || 'gen-zheng') : null;
  if (!want) { if (audio.music.want || audio.music.current) audio.music.stop(); }
  else if (audio.music.want !== want || (!audio.music.current && audio.isStarted())) audio.music.play(want);
  paintFab();
}

function toggle(force) {
  open = force ?? !open;
  panel.hidden = !open; fab.setAttribute('aria-expanded', String(open));
  if (open) { audio.start(); paint(); }
}
function paintFab() {
  if (!fab) return;
  const on = store?.load().settings.musicOn;
  const icon = on ? ICON_NOTE : ICON_OFF;
  if (fab.dataset.icon !== String(!!on)) { fab.innerHTML = icon; fab.dataset.icon = String(!!on); } // replacing it mid-tap would swallow the tap
  fab.classList.toggle('playing', !!audio.music.current);
}

function set(k, v) { store.setSetting(k, v); }

function paint() {
  const s = store.load().settings;
  const tracks = audio.music.all();
  const cur = tracks.find((t) => t.id === (audio.music.current || s.musicTrack)) || tracks[0];
  const seg = (key, opts, onPick) => h('div.seg.mp-seg', { role: 'group' }, opts.map(([v, label]) =>
    h('button', { type: 'button', 'aria-pressed': String(s[key] === v), onclick: () => { set(key, v); onPick?.(v); paint(); } }, label)));
  const slider = (key, label, def) => h('label.mp-slider', {}, h('span', label),
    h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s[key] ?? def, oninput: (e) => { set(key, Number(e.target.value)); } }));
  const playing = !!audio.music.current;
  panel.replaceChildren(
    h('div.mp-head', {}, h('h2', { html: '<span class="zh">園樂</span> Music &amp; garden' }), h('button.mp-close', { type: 'button', 'aria-label': 'Close', onclick: () => toggle(false) }, '×')),
    h('div.mp-now', {},
      h('div.mp-title', {}, cur ? h('b', {}, cur.title) : null, cur?.zh ? h('span.zh', {}, ' ' + cur.zh) : null),
      h('div.mp-sub', {}, cur ? `${cap(cur.instrument)}${cur.kind === 'gen' ? ' · played live by the garden' : ''}` : ''),
      h('div.mp-ctrl', {},
        h('button.mp-btn', { type: 'button', 'aria-label': 'Previous', onclick: () => { audio.start(); audio.music.next(-1); set('musicTrack', audio.music.want); set('musicOn', true); } }, '⏮'),
        h('button.mp-btn.mp-play', { type: 'button', 'aria-label': playing ? 'Pause music' : 'Play music', onclick: () => { audio.start(); set('musicOn', !playing); } }, playing ? '❚❚' : '▶'),
        h('button.mp-btn', { type: 'button', 'aria-label': 'Next', onclick: () => { audio.start(); audio.music.next(1); set('musicTrack', audio.music.want); set('musicOn', true); } }, '⏭'))),
    h('ul.mp-list', {}, tracks.map((t) => h('li', {},
      h('button', { type: 'button', class: t.id === audio.music.current ? 'on' : '', disabled: !t.available,
        title: t.available ? '' : 'Not added yet: see assets/music/tracks.json',
        onclick: () => { audio.start(); set('musicOn', true); set('musicTrack', t.id); } },
        h('span.mp-t', {}, t.title), h('span.mp-i', {}, t.available ? cap(t.instrument) : 'not added yet'))))),
    slider('musicVol', 'Music', 0.45),
    h('label.switch.mp-row', {}, h('span', 'Garden sounds'), (() => { const i = h('input', { type: 'checkbox' }); i.checked = s.ambOn !== false; i.onchange = () => { audio.start(); set('ambOn', i.checked); }; return i; })()),
    slider('ambVol', 'Garden sounds volume', 0.5),
    h('div.mp-label', {}, 'Time in the garden'),
    seg('gardenTime', TIMES),
    h('div.mp-label', {}, 'Season'),
    seg('gardenSeason', SEASONS),
    h('div.mp-label', {}, 'Weather'),
    seg('gardenWeather', WEATHERS),
    h('a.btn.mp-relax', { href: '#/garden', onclick: () => toggle(false) }, 'Sit in the garden 靜坐'),
  );
}
const cap = (x = '') => x.charAt(0).toUpperCase() + x.slice(1);
