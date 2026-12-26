// Watch mode: what is on. Each style is a list of chapters that also work alone.
import { createStage } from './stage.js';
import { rigs } from './shots.js';
import { deal, play, NAMES } from './hand.js';
import { quickHand } from './quick.js';
import { SAYINGS } from '../learn/sayings.js';

function lowPower() { const mem = navigator.deviceMemory, cores = navigator.hardwareConcurrency; return (mem && mem <= 3) || (cores && cores <= 2) || !!navigator.connection?.saveData; }

async function open3d({ K }) {
  const canvas = document.createElement('canvas'); canvas.id = 'garden'; document.body.prepend(canvas);
  const vig = document.createElement('div'); vig.className = 'w-vig'; document.body.append(vig);
  const S = await createStage(canvas, { quality: lowPower() ? 'low' : 'high', K });
  K.onpause = (on) => S.pause(on); if (K.paused) S.pause(true);
  const cap = document.createElement('div'); cap.className = 'w-cap'; document.body.append(cap); let capN = 0;
  const show = (html, secs, cls = '') => { const n = ++capN; const put = () => { if (n !== capN) return; cap.className = `w-cap ${cls}`; cap.innerHTML = html; void cap.offsetWidth; cap.classList.add('on'); S.wait(secs).then(() => { if (n === capN) cap.classList.remove('on'); }); };
    if (cap.classList.contains('on')) { cap.classList.remove('on'); S.wait(0.7).then(put); } else put(); };
  const text = {
    clear: () => { capN++; cap.classList.remove('on'); },
    say: (en, secs = 4, where = 'top') => show(`<span class="en">${en}</span>`, secs, where),
    quote: (s, secs = 8) => show(`<span class="zh">${s.zh}</span><span class="en">${s.en}</span><span class="src">${s.who} · ${s.src}</span>`, secs),
    score: (w, r) => { const top = [...(r.score?.items || [])].sort((a, b) => b.faan - a.faan).slice(0, 2); show(`<span class="zh">${top.map((i) => i.zh).join(' · ')}</span><span class="en">${NAMES[w]} wins: ${top.map((i) => i.name.toLowerCase()).join(', ')}, ${r.score.faan} faan</span>`, 5.2, 'score'); },
    call: (p, [zh, en], big = false) => { const el = document.createElement('div'); el.className = `w-call${big ? ' big' : ''}`; el.innerHTML = `<b>${zh}</b><i>${NAMES[p]} · ${en}</i>`;
      const f = S.figs[p], v = S.V(f.root.position.x * 0.86, 1.52, f.root.position.z * 0.86).project(S.P.camera), out = v.z > 1 || !f.root.visible;
      el.style.left = `${big ? 50 : out ? 50 : Math.min(84, Math.max(16, (v.x * 0.5 + 0.5) * 100))}%`; el.style.top = `${big ? 36 : out ? 46 : Math.min(60, Math.max(15, (0.5 - v.y * 0.5) * 100 + 4))}%`;
      document.body.append(el); S.wait(big ? 2.8 : 1.8).then(() => el.remove()); },
  };
  S.text = text; S.rig = rigs(S); return S;
}

/** The table director: which camera for whose turn. */
function director(S, hand) {
  const T = S.rig.table; let cur = '', since = 0, kind = hand.seed % 5, used = 0;
  const go = (name, fn, glide = 1.7) => { cur = name; since = S.time; S.shot(fn, glide); };
  return {
    wash: () => go('high', T.high({ a: 0.9, turn: 0.07 }), 0),
    deal: () => go('low', T.room({ a: 0.8, turn: -0.06, r: 1.32, h: 0.98, fov: 40 }), cur ? 2.2 : 0),
    turn: (p, n) => {
      if (n === 1) return go('seat', T.seat(), 2.2);
      const t = S.time - since;
      if (cur === 'seat' && t > 7 && p === 1) { // off my turn: look somewhere else for a round
        const k = kind++ % 7; used = n;
        if (k === 0) go('sage', T.sage(1)); else if (k === 1) go('high', T.high({ a: 0.35 }), 2); else if (k === 2) go('sage', T.sage(2, { off: 0.3 }));
        else if (k === 3) go('low', T.low({ a: 0.7 }), 2); else if (k === 4) go('sage', T.sage(3, { off: -0.42 })); else if (k === 5) go('room', T.room({ a: 0.42, turn: 0.05, r: 1.95, h: 1.22, fov: 38 }), 2.4); else go('low', T.low({ a: -0.75, turn: 0.03, r: 0.74, h: 0.24 }), 2.2);
      } else if (cur !== 'seat' && p === 0 && t > 2.5) go('seat', T.seat({ side: [0.13, -0.13, 0][kind % 3], push: 0.8 }), 1.6);
    },
    claim: (p) => { if (p && cur === 'seat' && S.time - since > 4) go('sage', T.sage(p, { off: p === 3 ? -0.42 : 0.42 }), 1.1); },
    ready: () => {},
    win: (w) => { if (w) go('sage', T.sage(w, { off: w === 3 ? -0.35 : 0.35, fov: 38 }), 1.2); else go('seat', T.seat({ push: 1 }), 1.2); },
    reveal: (w) => go('reveal', T.reveal(w), 1.5),
  };
}

async function runChapters(cx, make) {
  const { K, style } = cx, S = await open3d(cx); window.__stage = S;
  const list = cx.chapter != null ? [cx.chapter] : style.chapters.map((_, i) => i);
  const parts = make(S); let first = true;
  for (const i of list) {
    if (!first) { await K.fade(true); S.text.clear(); S.tick = null; S.tiles.calm(); await S.wait(0.2); }
    const run = parts[i](); await S.wait(0.35);
    if (first) K.ready(cx.id, list.reduce((s, k) => s + style.chapters[k].seconds, 0)); else K.fade(false);
    K.part(style.chapters[i].title); first = false;
    await run;
  }
  K.ended(); await S.wait(9e9);
}

const said = (src) => SAYINGS.find((x) => x.src === src); // only sayings the game already carries, with their sources

/** A run of garden views with a short fade between places: [rig, seconds, options]. */
async function views(S, K, list) {
  let first = true;
  for (const [fn, secs, o = {}] of list) {
    const set = () => { if (o.sky) S.sky(o.sky); S.shot(fn, 0); if (o.quote) S.wait(1.4).then(() => S.text.quote(said(o.quote), secs - 2.6)); o.then?.(); };
    if (first) set(); else await K.cut(set);
    first = false; await S.wait(secs);
  }
}
/** One chapter of the long cut: the garden, the walls, a whole hand, the garden again. */
async function sitting(S, K, { sky, before = [], hand, wash = 0, after = [] }) {
  S.sky(sky); S.tiles.show(true); S.tiles.park();
  await views(S, K, before);
  const d = director(S, hand);
  if (before.length) await K.fade(true);
  let game; const dealt = deal(S, hand, d, { wash }).then((g) => { game = g; });
  if (before.length) K.fade(false);
  await dealt; await play(S, game, hand, d, S.text);
  if (after.length) { await K.fade(true); S.text.clear(); await S.wait(0.05); const v = views(S, K, after); await K.fade(false); await v; }
}

const LAKE = (S, K) => { const { orbit, move } = S.rig.garden; return [
  () => sitting(S, K, { sky: { hour: 6.7, weather: 'mist', season: 'spring', drift: 0.012 }, wash: 5,
    before: [[move([13, 1.0, 10], [10, 1.35, 8.2], [-1, 2.3, 0], [0, 2.0, 0], 10), 9], [move([-9.6, 0.42, 10.6], [-7.6, 0.75, 9.2], [0.4, 2.0, 0], [0.2, 1.8, 0], 10, 36), 9, { quote: 'Daodejing 64' }]],
    hand: { seed: 22155 }, after: [[move([-7.2, 0.8, 8.8], [-8.6, 0.6, 10], [0.2, 1.8, 0], [0.3, 1.95, 0], 8, 38), 5.5]] }),
  () => sitting(S, K, { sky: { hour: 14.5, weather: 'rain', season: 'summer' },
    before: [[move([7.4, 1.1, 7.4], [6.2, 1.5, 6.6], [0, 1.8, 0], [0, 1.6, 0], 10, 42), 9], [move([-13.4, 1.5, -8.6], [-11.6, 1.9, -8.4], [0, 1.5, 0], [0.4, 1.5, 0], 10), 8]],
    hand: { seed: 2534 }, after: [[move([-6.4, 0.7, 6.6], [-6.9, 0.9, 7.4], [1.5, 1.7, -1], [1.0, 1.7, -1], 9, 44), 5]] }),
  () => sitting(S, K, { sky: { hour: 21.6, weather: 'clear', season: 'summer' }, wash: 4,
    before: [[move([-7.9, 0.7, -9.6], [-6.7, 1.0, -8.8], [0.5, 3.1, 0], [0.4, 2.9, 0], 11, 48), 8.5], [move([4.4, 0.75, 14.6], [2.2, 1.0, 13.2], [-4.4, 2.3, 0], [-3.2, 2.0, 0], 11, 44), 9.5, { quote: 'Zhuangzi, Autumn Floods' }]],
    hand: { seed: 2757 }, after: [[orbit(2.5, 0.03, 9, 0.8, 2.1, 42), 5]] }),
  () => sitting(S, K, { sky: { hour: 17.1, weather: 'clear', season: 'autumn', drift: 0.008 },
    before: [[move([-5.4, 0.7, 13.2], [-3.4, 0.95, 11.6], [1.2, 2.3, 0], [0.8, 2.1, 0], 11, 35), 9.5], [move([17, 9.4, 15], [13.6, 7.4, 13], [0, 0.6, 0], [0, 0.9, 0], 10, 34), 8]],
    hand: { seed: 20499 }, after: [[move([-3.2, 1.0, 11.4], [-4.3, 1.5, 13], [0.7, 2.1, 0], [0.9, 2.2, 0], 8, 36), 5.5]] }),
  () => sitting(S, K, { sky: { hour: 19.35, weather: 'snow', season: 'winter', settled: 1 },
    before: [[move([1.4, 0.8, -12.8], [0.4, 1.1, -11], [0, 2.7, 0], [0, 2.4, 0], 11), 10, { quote: 'Analects 9.28' }]],
    hand: { seed: 3156 }, after: [[orbit(0.72, 0.022, 14, 4.6, 1.2, 36, { rise: 0.12, inward: -0.12 }), 11]] }),
]; };

const BIG = (S, K) => { const { move } = S.rig.garden; return [
  () => sitting(S, K, { sky: { hour: 17.7, weather: 'clear', season: 'autumn' }, before: [[move([-4.2, 0.8, 12.4], [-2.6, 1.0, 10.4], [1, 2.2, 0], [0.5, 1.9, 0], 7, 34), 5.5]], hand: { seed: 31127, pace: 0.86 } }),
  () => sitting(S, K, { sky: { hour: 22.4, weather: 'clear', season: 'spring' }, before: [[move([-7.4, 0.7, -10], [-6.6, 0.9, -9.2], [0.7, 3.2, 0], [0.6, 3.0, 0], 8, 48), 6]], hand: { seed: 32167, pace: 0.86, hold: 6 }, after: [[S.rig.table.room({ a: 0.5, r: 2.25, h: 1.3 }), 6]] }),
]; };

const GARDEN = (S, K) => { const { orbit, move } = S.rig.garden, { room, sage } = S.rig.table;
  const quiet = (sky, list) => async () => { S.sky(sky); S.tiles.show(true); S.tiles.park(); let n = 0; S.tick = () => { if (S.time > n) { const f = S.figs[Math.floor(Math.random() * 4)]; if (n && f.kind === 'idle') f.play(Math.random() < 0.7 ? 'talk' : 'bow'); n = S.time + 5 + Math.random() * 4; } }; await views(S, K, list); S.tick = null; };
  return [
    quiet({ hour: 6.3, weather: 'mist', season: 'spring', drift: 0.03 }, [[move([13, 1.0, 10], [9.4, 1.5, 7.8], [-1, 2.3, 0], [0, 1.9, 0], 13), 12], [room({ a: -0.6, turn: 0.035 }), 10], [move([-8.6, 0.4, 9.6], [-7.5, 0.62, 8.5], [0.4, 2.0, 0], [0.2, 1.75, 0], 14, 40), 13, { quote: 'Zhuangzi, Discussion on Making All Things Equal' }]]),
    quiet({ hour: 15, weather: 'rain', season: 'summer' }, [[move([-13.4, 1.4, -8.6], [-10.8, 1.9, -7.8], [0, 1.5, 0], [0.4, 1.5, 0], 13), 12, { quote: 'Daodejing 8' }], [move([-12.9, 0.7, -8.4], [-12.0, 0.95, -8.0], [-9.6, 0.95, -5.0], [-8.4, 1.05, -4.4], 11, 34), 9], [room({ a: 2.4, turn: -0.035 }), 9], [move([7.8, 1.0, 7.8], [5.8, 1.5, 6.2], [0, 1.8, 0], [0, 1.6, 0], 12, 42), 11]]),
    quiet({ hour: 16.7, weather: 'clear', season: 'autumn', drift: 0.05 }, [[move([17, 9.4, 15], [12.2, 6.2, 11.4], [0, 0.6, 0], [0, 1.0, 0], 13, 34), 12], [move([-5.6, 0.7, 13.4], [-2.6, 1.0, 10.6], [1.2, 2.3, 0], [0.6, 2.0, 0], 14, 35), 13, { quote: 'Analects 6.23' }], [room({ a: 0.5, turn: 0.03 }), 10]]),
    quiet({ hour: 19.4, weather: 'snow', season: 'winter', settled: 1 }, [[move([1.8, 0.8, -13.2], [0.2, 1.1, -10.6], [0, 2.7, 0], [0, 2.3, 0], 14), 13, { quote: 'Diamond Sutra' }], [room({ a: 3.6, turn: 0.03 }), 10], [orbit(0.72, 0.03, 11, 3.2, 1.2, 36, { rise: 0.2, inward: -0.22 }), 13]]),
  ]; };

const QUICK = (S, K) => { const back = (sky, seed, pace) => async () => { S.sky(sky); S.tiles.show(true); S.tiles.park(); S.alone = true; S.shot(S.rig.table.behind(), 0); await S.wait(1.2); await quickHand(S, K, { seed, pace }); };
  return [back({ hour: 17.3, weather: 'clear', season: 'autumn' }, 21205, 0.9), back({ hour: 20.2, weather: 'snow', season: 'winter', settled: 1 }, 20884, 0.85), back({ hour: 7.2, weather: 'clear', season: 'spring' }, 3006, 0.85)]; };

export const STYLES = {
  lake: { title: 'Four sages, five hands', chapters: [['Spring morning', 112], ['Summer rain', 119], ['Fireflies', 101], ['Golden autumn', 106], ['First snow', 86]].map(([title, seconds]) => ({ title, seconds })), run: (cx) => runChapters(cx, (S) => LAKE(S, cx.K)) },
  big: { title: 'Two great hands', chapters: [['All one suit', 90], ['Thirteen orphans', 90]].map(([title, seconds]) => ({ title, seconds })), run: (cx) => runChapters(cx, (S) => BIG(S, cx.K)) },
  quick: { title: 'Quick hands', chapters: [['One suit', 31], ['Lucky fourth', 38], ['Nine faan', 35]].map(([title, seconds]) => ({ title, seconds })), run: (cx) => runChapters(cx, (S) => QUICK(S, cx.K)) },
  garden: { title: 'The garden', chapters: [['Spring', 38], ['Summer', 45], ['Autumn', 38], ['Winter', 38]].map(([title, seconds]) => ({ title, seconds })), run: (cx) => runChapters(cx, (S) => GARDEN(S, cx.K)) },
};
