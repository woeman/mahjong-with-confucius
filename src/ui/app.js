// App entry: hash router, top bar, settings → UI wiring. Each screen module exports
// render(main, params, ctx) and may return a cleanup function.
import { createStore } from '../profile/store.js';
import { setTileDefaults } from './tiles-svg.js';
import { setBigTiles } from './play-table.js';
import { setSound, sound } from './sound.js';
import { h, $ } from './dom.js';
import { applyArt } from './art.js';
import * as garden from './garden.js';
import { inkMountainsSVG, cranesSVG } from './decor.js';
import * as musicPanel from './music-panel.js';
import { setVoiceEnabled, stopSpeaking } from './voice.js';

export const store = createStore();

const ROUTES = {
  '': () => import('./screens/home.js'),
  learn: () => import('./screens/learn.js'),
  play: () => import('./screens/play.js'),
  family: () => import('./screens/family.js'),
  scoring: () => import('./screens/scoring.js'),
  profile: () => import('./screens/profile.js'),
  settings: () => import('./screens/settings.js'),
  tiles: () => import('./screens/gallery.js'),
  garden: () => import('./screens/relax.js'),
  drills: () => import('./screens/drills.js'),
  progress: () => import('./screens/progress.js'),
};

export function applySettings(s = store.load().settings) {
  setTileDefaults({ labels: !!s.tileLabels, back: s.tileBack || 'jade' });
  setBigTiles(s.bigTiles);
  setSound(s.sound);
  setVoiceEnabled(s.voice !== false);
  const root = document.documentElement;
  const dark = s.theme === 'dark' || (s.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  root.classList.toggle('dark', dark);
  root.classList.toggle('large-text', !!s.largeText);
  root.dataset.anim = s.animSpeed || 'normal';
  garden.apply(s.garden || 'auto');
  garden.atmosphere(s.gardenTime || 'cycle', s.gardenWeather || 'auto', s.gardenSeason || 'auto');
  musicPanel.applyAudio(s);
}

let cleanup = null;
let renderToken = 0;

export function navigate(hash) { if (location.hash === hash) route(); else location.hash = hash; }

function topbar({ title, zh, back = '#/', actions = [] }) {
  const bar = h('header.topbar', {},
    back ? h('a.tb-btn', { href: back, 'aria-label': 'Back', html: '<span aria-hidden="true">‹</span> Back' }) : h('span.tb-spacer'),
    h('h1', { html: `${zh ? `<span class="zh">${zh}</span>` : ''}${title}` }),
    actions.length ? h('div.btn-row', {}, actions) : h('a.tb-btn', { href: '#/', 'aria-label': 'Home', html: '<span class="seal" style="width:28px;height:28px;font-size:13px">雀</span>' }));
  return bar;
}

async function route() {
  const token = ++renderToken;
  const parts = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  const name = ROUTES[parts[0]] ? parts[0] : '';
  const app = $('#app');
  stopSpeaking();
  if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
  let mod;
  try { mod = await ROUTES[name](); } catch (e) {
    console.error(e); app.replaceChildren(h('main.screen', {}, h('h2', 'Something went wrong loading this screen.'), h('pre', String(e.stack || e)))); return;
  }
  if (token !== renderToken) return;
  const main = h('main.screen', { id: 'main' });
  const ctx = {
    store, navigate, applySettings, sound,
    setBar(opts) { const old = $('.topbar', app); const bar = topbar(opts); if (old) old.replaceWith(bar); else app.prepend(bar); },
    hideBar() { $('.topbar', app)?.remove(); },
  };
  app.replaceChildren(main);
  document.body.dataset.screen = name === 'family' ? 'play' : name || 'home'; // the family table shares the play screen's look
  // the garden's camera follows the screen; the play and learn screens refine it (cast, poses)
  garden.mode(name === 'learn' ? 'learn' : name === 'garden' ? 'relax' : 'home', { tutor: 'confucius', cast: ['laozi', 'zhuangzi', 'buddha'] });
  window.scrollTo(0, 0);
  try { cleanup = (await mod.render(main, parts.slice(1), ctx)) || null; } catch (e) {
    console.error(e); main.append(h('div.card', {}, h('h2', 'Sorry — this screen hit an error.'), h('pre.small', String(e.stack || e))));
  }
  // a painted ink landscape closes the quieter screens
  if (['scoring', 'profile', 'settings', 'tiles', 'learn', 'progress'].includes(name) && token === renderToken && !main.classList.contains('lesson')) {
    main.append(h('div.page-ink', { 'aria-hidden': 'true', html: inkMountainsSVG({ height: 110 }) + `<div class="page-ink-cranes">${cranesSVG({ width: 150 })}</div>` }));
  }
}

export function start() {
  musicPanel.mount(store);
  applySettings();
  store.subscribe((p) => applySettings(p.settings));
  applyArt(document.body, 'bg-silk');
  window.addEventListener('hashchange', route);
  route();
  // Service worker: only over http(s) (not file://), never blocking start-up.
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !/[?&]nosw\b/.test(location.search) && !window.__MJ_SINGLE__) {
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW registration failed', e));
  }
}

// ?watch=1: the game plays itself (src/watch). Nothing else of the app starts, so the player's profile and game are untouched.
if (/[?&]watch=1\b/.test(location.search)) import('../watch/watch.js').catch((e) => console.error(e)); else start();
