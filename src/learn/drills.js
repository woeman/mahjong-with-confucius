// Quick drills: short questions generated from the engine, for two-minute practice rounds.
//   winDrill: a ready hand of 13 tiles and four choices; exactly one choice completes it.
//   throwDrill: a hand of 14 tiles; tap the tile to throw. Any throw that keeps you as close to
//   winning as possible, with nearly as many useful tiles as the best throw, counts as right.
import { rng, shuffle, sortKinds, nameOf, describe, PLAY_KINDS } from '../engine/tiles.js';
import { waits, ukeire, toCounts, KIND_INDEX } from '../engine/hand.js';
import { HK_RULES } from '../engine/rules/hk.js';

const SUITS = ['m', 'p', 's'];
const pick = (arr, rand) => arr[Math.floor(rand() * arr.length)];

/** A random complete hand (4 sets + a pair) drawn from 1-2 suits and maybe one honour pung. */
function completeHand(rand) {
  const suits = shuffle(SUITS, rand).slice(0, rand() < 0.5 ? 1 : 2);
  const c = toCounts([]);
  const tiles = [];
  const add = (k) => { c[KIND_INDEX[k]]++; tiles.push(k); };
  const can = (ks) => { const t = toCounts(ks); return t.every((n, i) => c[i] + n <= 4); };
  let sets = 0, tries = 0;
  const honours = PLAY_KINDS.filter((k) => !SUITS.includes(k[0]));
  while (sets < 4 && tries++ < 200) {
    let ks;
    if (sets === 0 && rand() < 0.25) { const hk = pick(honours, rand); ks = [hk, hk, hk]; }
    else {
      const s = pick(suits, rand);
      if (rand() < 0.65) { const r = 1 + Math.floor(rand() * 7); ks = [`${s}${r}`, `${s}${r + 1}`, `${s}${r + 2}`]; }
      else { const r = 1 + Math.floor(rand() * 9); ks = [`${s}${r}`, `${s}${r}`, `${s}${r}`]; }
    }
    if (can(ks)) { ks.forEach(add); sets++; }
  }
  for (let t = 0; t < 100; t++) {
    const k = `${pick(suits, rand)}${1 + Math.floor(rand() * 9)}`;
    if (can([k, k])) { add(k); add(k); break; }
  }
  return tiles.length === 14 ? tiles : completeHand(rand);
}

/** "Which tile wins?" Returns { hand (13 kinds, sorted), options (4 kinds), answer, waits }. */
export function winDrill(seed = Date.now()) {
  const rand = rng(seed);
  for (let attempt = 0; attempt < 50; attempt++) {
    const full = completeHand(rand);
    const out = full.splice(Math.floor(rand() * full.length), 1)[0];
    const hand = sortKinds(full);
    const w = waits(hand, [], HK_RULES);
    if (!w.length || !w.includes(out)) continue;
    // distractors: tiles near the hand that don't win, so the choice takes a little thought
    const near = new Set();
    for (const k of hand) {
      if (k.length === 2 && SUITS.includes(k[0])) for (const d of [-2, -1, 1, 2]) { const r = Number(k[1]) + d; if (r >= 1 && r <= 9) near.add(`${k[0]}${r}`); }
      else near.add(k);
    }
    const counts = toCounts(hand);
    const bad = shuffle([...near].filter((k) => !w.includes(k) && counts[KIND_INDEX[k]] < 4), rand);
    if (bad.length < 3) continue;
    const answer = out;
    const options = shuffle([answer, ...bad.slice(0, 3)], rand);
    return { type: 'win', hand, options, answer, waits: w };
  }
  return winDrill(seed + 1);
}

/** Score every possible throw from a 14-tile hand. */
export function rankThrows(hand14) {
  const seen = new Set();
  const res = [];
  for (const k of hand14) {
    if (seen.has(k)) continue;
    seen.add(k);
    const rest = hand14.slice();
    rest.splice(rest.indexOf(k), 1);
    const u = ukeire(rest, [], HK_RULES);
    res.push({ kind: k, shanten: u.shanten, useful: u.total, tiles: u.tiles.map((t) => t.kind) });
  }
  return res.sort((a, b) => a.shanten - b.shanten || b.useful - a.useful);
}

/** "Which tile should you throw?" Returns { hand (14 kinds), good (kinds that count as right), ranked }. */
export function throwDrill(seed = Date.now()) {
  const rand = rng(seed);
  for (let attempt = 0; attempt < 50; attempt++) {
    // start from a complete hand and swap 2-3 tiles for random ones, so there is a clear best throw
    const hand = completeHand(rand);
    const swaps = 2 + Math.floor(rand() * 2);
    for (let i = 0; i < swaps; i++) {
      const k = rand() < 0.3 ? pick(PLAY_KINDS, rand) : `${pick(SUITS, rand)}${1 + Math.floor(rand() * 9)}`;
      const at = Math.floor(rand() * hand.length);
      const trial = hand.slice(); trial[at] = k;
      if (toCounts(trial).every((n) => n <= 4)) hand[at] = k;
    }
    const sorted = sortKinds(hand);
    const ranked = rankThrows(sorted);
    const best = ranked[0];
    if (best.shanten < 0 || best.shanten > 2) continue;
    const good = ranked.filter((r) => r.shanten === best.shanten && r.useful >= best.useful * 0.85).map((r) => r.kind);
    if (good.length > 3 || good.length === ranked.length) continue; // too easy or no real choice
    return { type: 'throw', hand: sorted, good, ranked };
  }
  return throwDrill(seed + 1);
}

/** Feedback sentence for a throw drill answer. */
export function throwFeedback(d, kind) {
  const r = d.ranked.find((x) => x.kind === kind);
  const best = d.ranked[0];
  const away = (s) => (s === 0 ? 'ready (one tile from winning)' : `${s} tile swap${s === 1 ? '' : 's'} from ready`);
  if (d.good.includes(kind)) return `Throwing the ${nameOf(kind)} leaves you ${away(r.shanten)}, with ${r.useful} useful tiles still out there.`;
  return `The ${nameOf(kind)} leaves you ${away(r.shanten)} with ${r.useful} useful tiles. Throwing the **${nameOf(best.kind)}** [[${best.kind}]] is better: ${away(best.shanten)}, with ${best.useful} useful tiles.`;
}

/** "Name that tile": one tile, four names. Distractors are look-alikes (same number, same suit, other winds). */
export function nameDrill(seed = Date.now()) {
  const rand = rng(seed);
  const kind = pick(PLAY_KINDS, rand);
  const pool = new Set();
  if (SUITS.includes(kind[0])) {
    const n = Number(kind[1]);
    for (const s of SUITS) if (s !== kind[0]) pool.add(`${s}${n}`);
    for (const d of [-1, 1, 2, -2]) if (n + d >= 1 && n + d <= 9) pool.add(`${kind[0]}${n + d}`);
  } else {
    PLAY_KINDS.filter((k) => k[0] === kind[0] && k !== kind).forEach((k) => pool.add(k));
    pool.add(kind[0] === 'w' ? pick(['dR', 'dG', 'dW'], rand) : pick(['wE', 'wS', 'wW', 'wN'], rand));
  }
  const wrong = shuffle([...pool], rand).slice(0, 3);
  return { type: 'name', kind, options: shuffle([kind, ...wrong], rand), answer: kind };
}

/** How to read a tile, for the name drill's feedback. */
export function readingTip(kind) {
  const d = describe(kind);
  if (d.category === 'suited') {
    if (d.suit === 'm') return `The top character ${d.numeral.zh} is "${d.numeral.en}", and 萬 underneath means Characters.`;
    if (d.suit === 'p') return `Count the circles: ${d.rank}. Circles are always Dots.`;
    return d.rank === 1 ? 'The 1 Bamboo is drawn as a bird, not a stick!' : `Count the sticks: ${d.rank}. Sticks are always Bamboo.`;
  }
  return `${d.zh} means "${d.info.meaning}".`;
}
