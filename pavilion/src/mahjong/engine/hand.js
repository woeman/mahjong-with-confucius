// @ts-nocheck
// Hand analysis: count arrays, decomposition, winning check, waits, shanten.
// Ruleset-agnostic. Special (non 4-sets-and-a-pair) shapes are generic detectors here;
// a ruleset says which of them it allows via `rules.specialShapes` (array of shape ids).
//
// Kinds are the strings from tiles.js ('m1'..'s9', 'wE'.., 'dR'..). Internally we use a
// count array over the 34 playing kinds (index order = PLAY_KINDS order).

import { PLAY_KINDS, isBonus } from './tiles.js';

export const N_KINDS = 34;
export const KIND_INDEX = Object.freeze(Object.fromEntries(PLAY_KINDS.map((k, i) => [k, i])));
export const INDEX_KIND = Object.freeze([...PLAY_KINDS]);
/** Indices of terminals and honours (the 13 kinds of Thirteen Orphans). */
export const ORPHAN_INDICES = Object.freeze([0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33]);

/** Default special shapes when no ruleset is given: Thirteen Orphans only (as in HK Old Style). */
export const DEFAULT_SPECIAL_SHAPES = Object.freeze(['thirteenOrphans']);

const specialShapesOf = (rules) => {
  if (!rules) return DEFAULT_SPECIAL_SHAPES;
  if (typeof rules.specialShapes === 'function') return rules.specialShapes();
  return rules.specialShapes || DEFAULT_SPECIAL_SHAPES;
};

/** kinds (or tiles) -> count array of length 34. Bonus kinds are ignored. */
export function toCounts(items) {
  const c = new Array(N_KINDS).fill(0);
  for (const it of items) {
    const k = typeof it === 'string' ? it : it.kind;
    if (isBonus(k)) continue;
    const i = KIND_INDEX[k];
    if (i === undefined) throw new Error(`Unknown tile kind: ${k}`);
    c[i]++;
  }
  return c;
}
/** count array -> sorted kinds list. */
export function fromCounts(counts) {
  const out = [];
  for (let i = 0; i < N_KINDS; i++) for (let n = 0; n < counts[i]; n++) out.push(INDEX_KIND[i]);
  return out;
}
const countsKey = (c) => c.join('');

/** Number of sets already fixed by declared melds (pairs are not melds). */
export const meldSetCount = (melds = []) => melds.filter((m) => m.type !== 'pair').length;

/** How many tiles the concealed part must hold for a complete hand: 14 - 3 per declared meld. */
export const concealedSizeForWin = (melds = []) => 14 - 3 * meldSetCount(melds);

// ---------------------------------------------------------------------------
// Completeness (fast) — greedy is exact for "4 sets + pair" existence:
// at the lowest remaining kind, if count >= 3 taking a pung is always safe
// (three identical chows are interchangeable with three pungs), else it must start a chow.

function setsOnly(c, from = 0) {
  let i = from;
  while (i < N_KINDS && c[i] === 0) i++;
  if (i >= N_KINDS) return true;
  if (c[i] >= 3) {
    c[i] -= 3; const ok = setsOnly(c, i); c[i] += 3;
    if (ok) return true;
  }
  if (i < 27 && i % 9 <= 6 && c[i + 1] > 0 && c[i + 2] > 0) {
    c[i]--; c[i + 1]--; c[i + 2]--;
    const ok = setsOnly(c, i);
    c[i]++; c[i + 1]++; c[i + 2]++;
    return ok;
  }
  return false;
}

/** counts (concealed part only) form n sets + 1 pair, where n = total/3. */
export function isStandardComplete(counts) {
  let total = 0; for (const x of counts) total += x;
  if (total % 3 !== 2) return false;
  const c = counts.slice();
  for (let i = 0; i < N_KINDS; i++) {
    if (c[i] >= 2) {
      c[i] -= 2; const ok = setsOnly(c); c[i] += 2;
      if (ok) return true;
    }
  }
  return false;
}

export function isThirteenOrphansCounts(counts) {
  let total = 0, pair = false;
  for (let i = 0; i < N_KINDS; i++) total += counts[i];
  if (total !== 14) return false;
  for (const i of ORPHAN_INDICES) {
    if (counts[i] === 0) return false;
    if (counts[i] === 2) pair = true;
    if (counts[i] > 2) return false;
  }
  return pair;
}

/** Seven distinct pairs (4-of-a-kind does not count as two pairs — the common convention). */
export function isSevenPairsCounts(counts) {
  let pairs = 0, total = 0;
  for (let i = 0; i < N_KINDS; i++) {
    total += counts[i];
    if (counts[i] === 2) pairs++;
    else if (counts[i] !== 0) return false;
  }
  return total === 14 && pairs === 7;
}

export const SPECIAL_SHAPES = {
  thirteenOrphans: { id: 'thirteenOrphans', test: (c, melds) => meldSetCount(melds) === 0 && isThirteenOrphansCounts(c) },
  sevenPairs: { id: 'sevenPairs', test: (c, melds) => meldSetCount(melds) === 0 && isSevenPairsCounts(c) },
};

function checkSizes(counts, melds) {
  let total = 0; for (const x of counts) total += x;
  return total === concealedSizeForWin(melds);
}

/** Is this a complete hand shape? concealedKinds includes the winning tile. Ignores faan minimums. */
export function isWinningHand(concealedKinds, melds = [], rules) {
  const c = Array.isArray(concealedKinds) && typeof concealedKinds[0] === 'number' ? concealedKinds : toCounts(concealedKinds);
  return isWinningCounts(c, melds, rules);
}
export function isWinningCounts(c, melds = [], rules) {
  if (!checkSizes(c, melds)) return false;
  for (const k of c) if (k > 4) return false;
  if (isStandardComplete(c)) return true;
  for (const id of specialShapesOf(rules)) if (SPECIAL_SHAPES[id]?.test(c, melds)) return true;
  return false;
}

// ---------------------------------------------------------------------------
// Full decomposition (all ways). Used by scoring; memoised on the count key.

const decompCache = new Map();
const CACHE_LIMIT = 50000;
function cachePut(map, key, val) {
  if (map.size >= CACHE_LIMIT) map.clear();
  map.set(key, val);
}

/** All ways to split counts into sets only. Returns arrays of sets: { type:'pung'|'chow', i } */
function allSetSplits(c, from = 0) {
  let i = from;
  while (i < N_KINDS && c[i] === 0) i++;
  if (i >= N_KINDS) return [[]];
  const res = [];
  if (c[i] >= 3) {
    c[i] -= 3;
    for (const rest of allSetSplits(c, i)) res.push([{ type: 'pung', i }, ...rest]);
    c[i] += 3;
  }
  if (i < 27 && i % 9 <= 6 && c[i + 1] > 0 && c[i + 2] > 0) {
    c[i]--; c[i + 1]--; c[i + 2]--;
    for (const rest of allSetSplits(c, i)) res.push([{ type: 'chow', i }, ...rest]);
    c[i]++; c[i + 1]++; c[i + 2]++;
  }
  return res;
}

/** Concealed-only standard decompositions: [{ pair: i, sets: [{type,i}] }] (memoised). */
export function standardSplits(counts) {
  const key = countsKey(counts);
  const hit = decompCache.get(key);
  if (hit) return hit;
  const out = [];
  let total = 0; for (const x of counts) total += x;
  if (total % 3 === 2) {
    const c = counts.slice();
    for (let p = 0; p < N_KINDS; p++) {
      if (c[p] < 2) continue;
      c[p] -= 2;
      for (const sets of allSetSplits(c)) out.push({ pair: p, sets });
      c[p] += 2;
    }
  }
  // de-duplicate identical multisets of sets (can arise from equivalent orderings)
  const seen = new Set(), uniq = [];
  for (const d of out) {
    const k = d.pair + '|' + d.sets.map((s) => s.type[0] + s.i).sort().join(',');
    if (!seen.has(k)) { seen.add(k); uniq.push(d); }
  }
  cachePut(decompCache, key, uniq);
  return uniq;
}

const setKinds = (s) => (s.type === 'pung' ? [INDEX_KIND[s.i], INDEX_KIND[s.i], INDEX_KIND[s.i]]
  : [INDEX_KIND[s.i], INDEX_KIND[s.i + 1], INDEX_KIND[s.i + 2]]);

/**
 * All decompositions of a complete hand.
 * Each result: { shape: 'standard', melds: [4 sets, exposed first then concealed], pair: kind,
 *                exposedCount } or { shape: 'thirteenOrphans' | 'sevenPairs', pairs?: kinds, melds: [] }
 * Concealed-part sets carry concealed: true and fromHand: true.
 */
export function decompose(concealedKinds, { melds = [], rules } = {}) {
  const c = toCounts(concealedKinds);
  if (!checkSizes(c, melds)) return [];
  const exposed = melds.filter((m) => m.type !== 'pair').map((m) => ({ ...m, kinds: [...m.kinds], fromHand: false }));
  const out = [];
  for (const d of standardSplits(c)) {
    out.push({
      shape: 'standard',
      pair: INDEX_KIND[d.pair],
      melds: [...exposed, ...d.sets.map((s) => ({ type: s.type, kinds: setKinds(s), concealed: true, fromHand: true }))],
      exposedCount: exposed.length,
    });
  }
  const shapes = specialShapesOf(rules);
  if (shapes.includes('thirteenOrphans') && SPECIAL_SHAPES.thirteenOrphans.test(c, melds)) {
    out.push({ shape: 'thirteenOrphans', melds: [], pair: INDEX_KIND[ORPHAN_INDICES.find((i) => c[i] === 2)] });
  }
  if (shapes.includes('sevenPairs') && SPECIAL_SHAPES.sevenPairs.test(c, melds)) {
    out.push({ shape: 'sevenPairs', melds: [], pairs: fromCounts(c).filter((_, i, a) => i % 2 === 0) });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Waits

/** Kinds that would complete the hand (concealed part has 13 - 3*melds tiles).
 *  Excludes kinds whose 4 copies are all already in this hand/melds. */
export function waits(concealedKinds13, melds = [], rules) {
  const c = toCounts(concealedKinds13);
  const used = c.slice();
  for (const m of melds) for (const k of m.kinds || []) if (KIND_INDEX[k] !== undefined) used[KIND_INDEX[k]]++;
  const out = [];
  for (let i = 0; i < N_KINDS; i++) {
    if (used[i] >= 4) continue;
    c[i]++;
    if (isWinningCounts(c, melds, rules)) out.push(INDEX_KIND[i]);
    c[i]--;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Shanten. -1 complete, 0 ready (tenpai), 1 one tile from ready, ...
// Standard form: 8 - 2*sets - partials - pair, with sets + partials <= 4 (incl. declared melds).
// Computed per suit (memoised) then combined: fast enough for AI loops.

const suitCache = new Map();
// Returns array of [m, t, p] achievable (p = 0/1 head pair used) for a 9-length (or honour) segment.
function suitOptions(seg, honours) {
  const key = (honours ? 'h' : 's') + seg.join('');
  const hit = suitCache.get(key);
  if (hit) return hit;
  const best = new Map(); // key m,p -> max t
  const c = seg.slice();
  const len = c.length;
  const rec = (i, m, t, p) => {
    while (i < len && c[i] === 0) i++;
    if (i >= len) {
      const k = m * 2 + p;
      if ((best.get(k) ?? -1) < t) best.set(k, t);
      return;
    }
    // pung
    if (c[i] >= 3) { c[i] -= 3; rec(i, m + 1, t, p); c[i] += 3; }
    if (!honours) {
      // chow
      if (i <= 6 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; rec(i, m + 1, t, p); c[i]++; c[i + 1]++; c[i + 2]++; }
    }
    if (c[i] >= 2) {
      // head pair
      if (!p) { c[i] -= 2; rec(i, m, t, 1); c[i] += 2; }
      // pair as partial
      c[i] -= 2; rec(i, m, t + 1, p); c[i] += 2;
    }
    if (!honours) {
      if (i <= 7 && c[i + 1]) { c[i]--; c[i + 1]--; rec(i, m, t + 1, p); c[i]++; c[i + 1]++; }
      if (i <= 6 && c[i + 2]) { c[i]--; c[i + 2]--; rec(i, m, t + 1, p); c[i]++; c[i + 2]++; }
    }
    // isolate one tile i
    c[i]--; rec(i, m, t, p); c[i]++;
  };
  rec(0, 0, 0, 0);
  const opts = [...best.entries()].map(([k, t]) => [k >> 1, t, k & 1]);
  if (suitCache.size >= CACHE_LIMIT) suitCache.clear();
  suitCache.set(key, opts);
  return opts;
}

export function shantenStandard(counts, meldCount = 0) {
  const segs = [
    suitOptions(counts.slice(0, 9), false),
    suitOptions(counts.slice(9, 18), false),
    suitOptions(counts.slice(18, 27), false),
    suitOptions(counts.slice(27, 34), true),
  ];
  const cap = 4 - meldCount;
  let bestScore = -1;
  // combine: iterate all option tuples (each list is small)
  const rec = (s, m, t, p) => {
    if (s === 4) {
      const mm = Math.min(m, cap);
      const tt = Math.min(t, cap - mm);
      const score = 2 * mm + tt + p;
      if (score > bestScore) bestScore = score;
      return;
    }
    for (const [a, b, q] of segs[s]) {
      if (p + q > 1) continue;
      rec(s + 1, m + a, t + b, p + q);
    }
  };
  rec(0, 0, 0, 0);
  return 8 - 2 * meldCount - bestScore;
}

export function shantenThirteenOrphans(counts) {
  let kinds = 0, pair = 0;
  for (const i of ORPHAN_INDICES) { if (counts[i] > 0) kinds++; if (counts[i] >= 2) pair = 1; }
  return 13 - kinds - pair;
}

export function shantenSevenPairs(counts) {
  let pairs = 0, kinds = 0;
  for (let i = 0; i < N_KINDS; i++) { if (counts[i] >= 1) kinds++; if (counts[i] >= 2) pairs++; }
  return 6 - pairs + Math.max(0, 7 - kinds);
}

/** Minimum shanten over the standard shape and the special shapes the ruleset allows. */
export function shanten(concealedKinds, melds = [], rules) {
  const c = Array.isArray(concealedKinds) && typeof concealedKinds[0] === 'number' ? concealedKinds : toCounts(concealedKinds);
  return shantenCounts(c, melds, rules);
}
export function shantenCounts(c, melds = [], rules) {
  const mc = meldSetCount(melds);
  let s = shantenStandard(c, mc);
  if (mc === 0) {
    const shapes = specialShapesOf(rules);
    if (shapes.includes('thirteenOrphans')) s = Math.min(s, shantenThirteenOrphans(c));
    if (shapes.includes('sevenPairs')) s = Math.min(s, shantenSevenPairs(c));
  }
  return s;
}

/**
 * Tile acceptance for a hand that is waiting to draw (13 - 3*melds tiles):
 * which kinds reduce shanten, and how many unseen copies of each remain.
 * `visible` (optional): count array or kinds of tiles the player can see elsewhere (discards, melds).
 */
export function ukeire(concealedKinds, melds = [], rules, visible) {
  const c = toCounts(concealedKinds);
  const vis = visible ? (typeof visible[0] === 'number' ? visible : toCounts(visible)) : new Array(N_KINDS).fill(0);
  const base = shantenCounts(c, melds, rules);
  const tiles = [];
  let total = 0;
  for (let i = 0; i < N_KINDS; i++) {
    const left = 4 - c[i] - vis[i];
    if (left <= 0) continue;
    c[i]++;
    const s = shantenCounts(c, melds, rules);
    c[i]--;
    if (s < base) { tiles.push({ kind: INDEX_KIND[i], left }); total += left; }
  }
  return { shanten: base, tiles, total };
}

/**
 * For a hand that must discard (14 - 3*melds tiles): for each distinct kind, the shanten and
 * acceptance after discarding it. Sorted best first (lower shanten, then more acceptance).
 */
export function discardOptions(concealedKinds, melds = [], rules, visible) {
  const c = toCounts(concealedKinds);
  const out = [];
  for (let i = 0; i < N_KINDS; i++) {
    if (!c[i]) continue;
    c[i]--;
    const u = ukeire(fromCounts(c), melds, rules, visible);
    c[i]++;
    out.push({ kind: INDEX_KIND[i], shanten: u.shanten, accept: u.total, tiles: u.tiles });
  }
  out.sort((a, b) => a.shanten - b.shanten || b.accept - a.accept);
  return out;
}

/**
 * Best partial split for explanations ("closest split is ..."): maximises 2*sets + partials + pair.
 * Returns { sets: [kinds[]], partials: [kinds[]], pair: kinds|null, loose: kinds }.
 */
export function bestPartialSplit(concealedKinds, melds = []) {
  const c = toCounts(concealedKinds);
  const cap = 4 - meldSetCount(melds);
  let best = null;
  const sets = [], partials = [];
  let pair = null;
  const score = () => {
    const m = Math.min(sets.length, cap);
    return 2 * m + Math.min(partials.length, cap - m) + (pair ? 1 : 0);
  };
  let nodes = 0;
  const rec = (i) => {
    if (++nodes > 200000) return;
    while (i < N_KINDS && c[i] === 0) i++;
    if (i >= N_KINDS) {
      const sc = score();
      if (!best || sc > best.sc) best = { sc, sets: sets.map((x) => [...x]), partials: partials.map((x) => [...x]), pair: pair && [...pair], loose: fromCounts(c) };
      return;
    }
    const K = (j) => INDEX_KIND[j];
    const suited = i < 27;
    if (c[i] >= 3) { c[i] -= 3; sets.push([K(i), K(i), K(i)]); rec(i); sets.pop(); c[i] += 3; }
    if (suited && i % 9 <= 6 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; sets.push([K(i), K(i + 1), K(i + 2)]); rec(i); sets.pop(); c[i]++; c[i + 1]++; c[i + 2]++; }
    if (c[i] >= 2) {
      if (!pair) { c[i] -= 2; pair = [K(i), K(i)]; rec(i); pair = null; c[i] += 2; }
      c[i] -= 2; partials.push([K(i), K(i)]); rec(i); partials.pop(); c[i] += 2;
    }
    if (suited && i % 9 <= 7 && c[i + 1]) { c[i]--; c[i + 1]--; partials.push([K(i), K(i + 1)]); rec(i); partials.pop(); c[i]++; c[i + 1]++; }
    if (suited && i % 9 <= 6 && c[i + 2]) { c[i]--; c[i + 2]--; partials.push([K(i), K(i + 2)]); rec(i); partials.pop(); c[i]++; c[i + 2]++; }
    // leave tile i loose: temporarily remove it, recurse, then restore and record it as loose
    c[i]--;
    const before = best;
    rec(i);
    c[i]++;
    if (best !== before && best) best.loose = [...best.loose, K(i)].sort((a, b) => KIND_INDEX[a] - KIND_INDEX[b]);
  };
  rec(0);
  if (best) delete best.sc;
  return best;
}
