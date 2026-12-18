// Core hand evaluation for the AI and the hint engine. Pure functions over a player's view
// (never hidden information). Everything is count-array based for speed (34 kinds, PLAY_KINDS order).
//
// Main ideas
// - A "plan" is a target hand shape: free (anything), one suit + honours, pure one suit, all pungs.
//   For each plan we measure a restricted shanten (tiles that don't fit the plan count as junk),
//   the useful tiles still unseen (ukeire, counting visible tiles), and an estimate of the faan the
//   finished hand would be worth (the table's minimum faan must be reachable).
// - When the hand is ready (shanten 0) we score every wait exactly with the engine's scoreHand.
// - value = feasibility × P(win before the wall runs out) × points(faan)^0.6
// - Danger: an estimate of how likely a discard is to hand an opponent the win (genbutsu, suji,
//   visible copies, flush signals, exposed-meld readiness and hand value).

import { shantenCounts, shantenStandard, toCounts, fromCounts, KIND_INDEX, INDEX_KIND, N_KINDS,
  ORPHAN_INDICES, meldSetCount, scoreHand } from '../engine/index.js';
import { BONUS_INFO, WINDS } from '../engine/tiles.js';

/** Tunable weights (measured with tests/ai/sim.js; see NOTES-B.md). */
export const TUNE = { flushOff: 4, pureOff: 3, feasBase: 0.5, ukW: 0.9, shortCost: 0.9, faanW: 0.06, lateCost: 1, dangerW: 8, foldBoost: 2, lightDefence: 0.6, fullDefence: 1 };

export const SUIT_LETTERS = ['m', 'p', 's'];
export const isHonourIdx = (i) => i >= 27;
export const suitIdx = (i) => (i < 27 ? Math.floor(i / 9) : -1);
export const rankIdx = (i) => (i < 27 ? (i % 9) + 1 : 0);

const simpleMelds = (ms) => (ms || []).map((m) => ({ type: m.type, kinds: m.kinds, concealed: !!m.concealed }));
const meldClaimed = (m) => !m.concealed; // concealed kongs keep the hand concealed

// ---------------------------------------------------------------------------
// Context from a view

/** Build the evaluation context from game.view(p). */
export function buildContext(view, rules) {
  const me = view.me;
  const meP = view.players[me];
  const counts = toCounts(view.hand.map((t) => t.kind));
  const melds = simpleMelds(meP.melds);
  const visible = new Array(N_KINDS).fill(0); // tiles visible outside my hand: every pond and every meld
  for (const pl of view.players) {
    for (const t of pl.discards || []) { const i = KIND_INDEX[t.kind]; if (i !== undefined) visible[i]++; }
    for (const m of pl.melds || []) for (const k of m.kinds) { const i = KIND_INDEX[k]; if (i !== undefined) visible[i]++; }
  }
  const opts = rules?.options || {};
  const minFaan = view.minFaan ?? opts.minFaan ?? 3;
  const maxFaan = opts.maxFaan ?? 10;
  const bonus = (meP.bonus || []).map((t) => t.kind);
  const seatWind = view.seatWind, roundWind = view.roundWind;
  const value = new Array(N_KINDS).fill(0); // faan for a pung of this kind (honours only)
  for (const d of ['dR', 'dG', 'dW']) value[KIND_INDEX[d]] = 1;
  value[KIND_INDEX[seatWind]] += 1;
  value[KIND_INDEX[roundWind]] += 1;
  const ctx = {
    view, rules, me, counts, melds, visible, minFaan, maxFaan, bonus, seatWind, roundWind, value,
    seat: view.seat, wallCount: view.wallCount ?? 60,
    claimed: melds.some(meldClaimed),
    flowerFaan: flowerFaan(bonus, view.seat),
    cache: new Map(),
  };
  ctx.unseenTotal = 0;
  for (let i = 0; i < N_KINDS; i++) ctx.unseenTotal += Math.max(0, 4 - visible[i] - counts[i]);
  ctx.turnsLeft = Math.max(0.6, ctx.wallCount / 4);
  return ctx;
}

/** Sure faan from flowers/seasons (no-flowers counted at 0.8: a flower may still arrive). */
function flowerFaan(bonus, seat) {
  if (!bonus.length) return 0.8;
  let f = 0;
  for (const g of ['flower', 'season']) {
    const mine = bonus.filter((b) => BONUS_INFO[b]?.group === g);
    if (mine.length === 4) f += 2;
    else if (mine.some((b) => BONUS_INFO[b].seat === seat)) f += 1;
  }
  return f;
}

export const leftOf = (ctx, i, counts = ctx.counts) => Math.max(0, 4 - ctx.visible[i] - counts[i]);

// ---------------------------------------------------------------------------
// Plans

export const PLANS = ['free', 'flush-m', 'flush-p', 'flush-s', 'pure-m', 'pure-p', 'pure-s', 'pungs'];

function planAllows(plan, i) {
  if (plan === 'free' || plan === 'pungs') return true;
  const s = SUIT_LETTERS.indexOf(plan[plan.length - 1]);
  if (plan.startsWith('flush')) return i >= 27 || suitIdx(i) === s;
  return suitIdx(i) === s; // pure
}
function meldFits(plan, m) {
  if (plan === 'free') return true;
  if (plan === 'pungs') return m.type !== 'chow';
  for (const k of m.kinds) if (!planAllows(plan, KIND_INDEX[k])) return false;
  return true;
}

/** Shanten for the all-pungs shape. */
function shantenPungs(c, melds) {
  if (melds.some((m) => m.type === 'chow')) return 99;
  let m = meldSetCount(melds), pairs = 0;
  for (let i = 0; i < N_KINDS; i++) { if (c[i] >= 3) m++; else if (c[i] === 2) pairs++; }
  m = Math.min(m, 4);
  const t = pairs > 0 ? 1 + Math.min(pairs - 1, 4 - m) : 0;
  return 8 - 2 * m - t;
}

/** Restricted shanten of counts c (13-3k tiles) under a plan. Returns { s, junk, rc }. */
function planShanten(ctx, plan, c, melds) {
  const mc = meldSetCount(melds);
  if (plan === 'free') return { s: shantenCounts(c, melds, ctx.rules), junk: 0, rc: c };
  if (plan === 'pungs') return { s: shantenPungs(c, melds), junk: 0, rc: c };
  const rc = c.slice();
  let junk = 0;
  for (let i = 0; i < N_KINDS; i++) if (rc[i] && !planAllows(plan, i)) { junk += rc[i]; rc[i] = 0; }
  const s = shantenStandard(rc, mc);
  return { s: Math.max(s, junk - 1), junk, rc };
}

/** Kinds that could reduce shanten (near a tile in hand, or an orphan when relevant). */
function nearKinds(c, includeOrphans) {
  const near = new Uint8Array(N_KINDS);
  for (let i = 0; i < N_KINDS; i++) {
    if (!c[i]) continue;
    near[i] = 1;
    if (i < 27) {
      const r = i % 9;
      for (let d = -2; d <= 2; d++) if (r + d >= 0 && r + d <= 8) near[i + d] = 1;
    }
  }
  if (includeOrphans) for (const i of ORPHAN_INDICES) near[i] = 1;
  return near;
}

function planShantenOf(ctx, plan, c, melds) {
  if (plan === 'pungs') return shantenPungs(c, melds);
  return planShanten(ctx, plan, c, melds).s;
}

/** Useful tiles for a plan (13-3k tile hand): [{i, left}] and total. */
function planUkeire(ctx, plan, c, melds, base) {
  const mc = meldSetCount(melds);
  let orph = false;
  if (plan === 'free' && mc === 0) { let k = 0; for (const i of ORPHAN_INDICES) if (c[i]) k++; orph = k >= 8; }
  const near = nearKinds(c, orph);
  const tiles = [];
  let total = 0;
  for (let i = 0; i < N_KINDS; i++) {
    if (!near[i] || !planAllows(plan, i)) continue;
    const left = leftOf(ctx, i, c);
    if (!left) continue;
    c[i]++;
    const s = planShantenOf(ctx, plan, c, melds);
    c[i]--;
    if (s < base) { tiles.push({ i, left }); total += left; }
  }
  return { tiles, total };
}

/** Faan estimate for a plan: { est, sure, parts: [{label, faan}] } */
function planFaan(ctx, plan, rc, melds) {
  const parts = [];
  let sure = 0, est = 0;
  const add = (label, f, certain = true) => { parts.push({ label, faan: f, certain }); est += f; if (certain) sure += f; };
  if (plan.startsWith('flush')) {
    let hon = melds.some((m) => KIND_INDEX[m.kinds[0]] >= 27);
    for (let i = 27; i < N_KINDS; i++) if (rc[i]) hon = true;
    add(hon ? 'mixedOneSuit' : 'mixedOneSuit', 3);
  } else if (plan.startsWith('pure')) add('allOneSuit', 7);
  else if (plan === 'pungs') add('allPungs', 3);
  const claimed = melds.some(meldClaimed);
  for (const m of melds) {
    const i = KIND_INDEX[m.kinds[0]];
    if (i >= 27 && m.type !== 'chow' && ctx.value[i]) add(`pung:${INDEX_KIND[i]}`, ctx.value[i]);
  }
  for (let i = 27; i < N_KINDS; i++) {
    const v = ctx.value[i];
    if (!v || !rc[i]) continue;
    if (rc[i] >= 3) add(`pung:${INDEX_KIND[i]}`, v);
    else if (rc[i] === 2) { const l = leftOf(ctx, i); if (l) add(`pair:${INDEX_KIND[i]}`, v * (l >= 2 ? 0.5 : 0.35), false); }
  }
  if (!claimed) add('concealedHand', 1);
  if (ctx.flowerFaan) add('flowers', ctx.flowerFaan, ctx.bonus.length > 0);
  add('selfDrawn', 0.25, false);
  return { est, sure, parts };
}

// ---------------------------------------------------------------------------
// Exact evaluation of a ready hand

function meldKey(melds) { return melds.map((m) => m.type[0] + (m.concealed ? 'c' : 'o') + m.kinds[0]).join(''); }

const scoreCache = new Map();
function scoreWin(ctx, c, melds, winIdx, selfDrawn) {
  const key = `${c.join('')}|${meldKey(melds)}|${winIdx}|${selfDrawn ? 1 : 0}|${ctx.seatWind}${ctx.roundWind}${ctx.bonus.join('')}|${ctx.minFaan}|${ctx.maxFaan}`;
  let r = scoreCache.get(key);
  if (r === undefined) {
    const sc = scoreHand({ concealed: fromCounts(c), melds, winTile: INDEX_KIND[winIdx], bonus: ctx.bonus, selfDrawn,
      seat: ctx.seat, seatWind: ctx.seatWind, roundWind: ctx.roundWind }, ctx.rules);
    r = sc.valid ? { faan: sc.faan, items: sc.items } : null;
    if (scoreCache.size > 20000) scoreCache.clear();
    scoreCache.set(key, r);
  }
  return r;
}

/** Waits of a ready hand with their exact value. */
export function tenpaiInfo(ctx, c, melds) {
  const near = nearKinds(c, meldSetCount(melds) === 0);
  const waitsList = [];
  for (let i = 0; i < N_KINDS; i++) {
    if (!near[i] || c[i] >= 4) continue;
    c[i]++;
    const done = shantenCounts(c, melds, ctx.rules) === -1;
    if (done) {
      const realLeft = Math.max(0, 4 - ctx.visible[i] - (c[i] - 1));
      const d = scoreWin(ctx, c, melds, i, false);
      const s = scoreWin(ctx, c, melds, i, true);
      waitsList.push({ i, kind: INDEX_KIND[i], left: realLeft, discardFaan: d ? d.faan : -1, selfFaan: s ? s.faan : -1,
        discardItems: d?.items || [], selfItems: s?.items || [] });
    }
    c[i]--;
  }
  let uD = 0, uS = 0, fSum = 0, fW = 0;
  for (const w of waitsList) {
    if (w.discardFaan >= ctx.minFaan) { uD += w.left; fSum += w.discardFaan * w.left * 3; fW += w.left * 3; }
    if (w.selfFaan >= ctx.minFaan) { uS += w.left; fSum += w.selfFaan * w.left; fW += w.left; }
  }
  return { waits: waitsList, uD, uS, faan: fW ? fSum / fW : 0 };
}

// ---------------------------------------------------------------------------
// Value

export function points(ctx, f) {
  const r = ctx.rules;
  const ff = Math.max(0, Math.min(f, ctx.maxFaan));
  const lo = Math.floor(ff), hi = Math.ceil(ff);
  const bp = (x) => (r?.basePoints ? r.basePoints(x) : 2 ** Math.min(x, 10));
  const p = bp(lo) + (bp(hi) - bp(lo)) * (ff - lo);
  return p ** 0.6;
}

/**
 * Efficiency-first value of a hand state (higher is better). Shanten dominates; useful-tile count
 * breaks ties (bounded so it never outweighs a whole step); a faan shortfall against the table
 * minimum costs about TUNE.shortCost steps; bigger hands get a small bonus.
 * Late in the hand every step away from ready costs more (it is less likely to finish in time).
 */
export function evalValue(ctx, s, uk, short, faan) {
  const late = 1 + TUNE.lateCost * Math.max(0, 6 - ctx.turnsLeft) / 6;
  const pts = ctx.rules?.basePoints ? ctx.rules.basePoints(Math.floor(Math.min(faan, ctx.maxFaan))) : 2 ** Math.min(faan, 10);
  return -s * late + TUNE.ukW * uk / (uk + 20) - short * TUNE.shortCost + TUNE.faanW * Math.log2(Math.max(1, pts));
}

function winProb(ctx, T) { return Math.exp(-T / ctx.turnsLeft); }

/**
 * Value of a hand waiting to draw (13-3k concealed tiles). Returns the best plan with details.
 * opts.plans: restrict to these plans.
 */
export function handValue(ctx, c, melds, opts = {}) {
  const key = c.join('') + '|' + meldKey(melds) + (opts.plans ? opts.plans.join() : '');
  const hit = ctx.cache.get(key);
  if (hit) return hit;
  const N = Math.max(20, ctx.unseenTotal);
  const general = shantenCounts(c, melds, ctx.rules);
  let best = null;
  const consider = (r) => { if (!best || r.value > best.value) best = r; };
  const all = [];
  if (general === 0) {
    const t = tenpaiInfo(ctx, c, melds);
    const h = (t.uD * 3.2 + t.uS) / N;
    const T = h > 0 ? 1 / h : 999;
    let value;
    if (h > 0) value = evalValue(ctx, 0, (t.uD * 2 + t.uS) / 1.5, 0, t.faan);
    else { // ready but no wait reaches the table minimum: about as good as one tile away
      let left = 0; for (const w of t.waits) left += w.left;
      value = evalValue(ctx, 1, left * 0.3, Math.max(0, ctx.minFaan - Math.max(0, ...t.waits.map((w) => Math.max(w.discardFaan, w.selfFaan)))), ctx.minFaan);
    }
    const r = { plan: 'ready', shanten: 0, ukeire: t.uD + t.uS, tenpai: t, faan: t.faan, feas: h > 0 ? 1 : 0, value };
    consider(r); all.push(r);
  }
  // Suit tile counts decide which special plans are worth a look.
  let suitCount = [0, 0, 0], hon = 0;
  for (let i = 0; i < 27; i++) suitCount[suitIdx(i)] += c[i];
  for (let i = 27; i < N_KINDS; i++) hon += c[i];
  for (const m of melds) { const i = KIND_INDEX[m.kinds[0]]; if (i < 27) suitCount[suitIdx(i)] += 3; else hon += 3; }
  const total = suitCount[0] + suitCount[1] + suitCount[2] + hon;
  const plans = opts.plans || PLANS.filter((p) => {
    if (p === 'free' || p === 'pungs') return true;
    const s = SUIT_LETTERS.indexOf(p[p.length - 1]);
    if (p.startsWith('flush')) return suitCount[s] + hon >= total - TUNE.flushOff;
    return suitCount[s] >= total - TUNE.pureOff;
  });
  for (const plan of plans) {
    if (general === 0 && plan === 'free') continue; // the exact 'ready' evaluation covers it
    if (!melds.every((m) => meldFits(plan, m))) continue;
    const ps = planShanten(ctx, plan, c, melds);
    if (ps.s >= 7) continue;
    if (general === 0 && ps.s === 0) continue; // same hand as the ready one
    const uk = planUkeire(ctx, plan, c, melds, ps.s);
    let u = uk.total;
    if (ps.junk > 0 && ps.s === ps.junk - 1) { // limited by junk: almost any fitting tile helps
      let fit = 0; for (let i = 0; i < N_KINDS; i++) if (planAllows(plan, i)) fit += leftOf(ctx, i, c);
      u = Math.max(u, fit * 0.35);
    }
    const fz = planFaan(ctx, plan, ps.rc, melds);
    const short = ctx.minFaan - fz.est;
    const feas = short <= 0 ? 1 : TUNE.feasBase ** short;
    const value = evalValue(ctx, ps.s, u, Math.max(0, short), Math.max(fz.est, ctx.minFaan));
    const r = { plan, shanten: ps.s, ukeire: u, ukeireTiles: uk.tiles, faan: fz.est, faanParts: fz.parts, feas, value, junk: ps.junk };
    consider(r); all.push(r);
  }
  if (!best) best = { plan: 'free', shanten: general, ukeire: 0, faan: 0, feas: 0, value: 0 };
  best = { ...best, general, all };
  ctx.cache.set(key, best);
  return best;
}

/** General (free) shanten + ukeire for explanations. */
export function generalUkeire(ctx, c, melds) {
  const s = shantenCounts(c, melds, ctx.rules);
  const u = planUkeire(ctx, 'free', c, melds, s);
  return { shanten: s, tiles: u.tiles.map((x) => ({ kind: INDEX_KIND[x.i], left: x.left })), total: u.total };
}

// ---------------------------------------------------------------------------
// Danger

/** Per-opponent threat (0..1) and context used for tile danger. */
export function threats(ctx, level = 'hard') {
  const v = ctx.view;
  const out = [];
  const early = ctx.wallCount > 70;
  for (let q = 0; q < 4; q++) {
    if (q === ctx.me) continue;
    const pl = v.players[q];
    const melds = pl.melds || [];
    const n = melds.length;
    const nd = (pl.discards || []).length;
    let t = [0.04, 0.1, 0.28, 0.6, 0.95][Math.min(n, 4)];
    if (level === 'hard') {
      t += Math.min(0.35, Math.max(0, 0.025 * (nd - 5)));           // concealed hands get ready over time
      if (early) t *= 0.6;
    }
    // Flush signal: every exposed meld in one suit (or honours) — and discards avoid that suit
    let flushSuit = -1;
    const suits = new Set(melds.map((m) => suitIdx(KIND_INDEX[m.kinds[0]])).filter((s) => s >= 0));
    if (n >= 2 && suits.size === 1) {
      flushSuit = [...suits][0];
      const ds = (pl.discards || []).filter((d) => suitIdx(KIND_INDEX[d.kind]) === flushSuit).length;
      if (ds > Math.max(1, nd * 0.2)) flushSuit = -1;
    }
    // Hand value visible on the table: a hand with no visible value can rarely reach the minimum on a discard
    let shown = 0;
    for (const m of melds) {
      const i = KIND_INDEX[m.kinds[0]];
      if (i >= 27 && m.type !== 'chow') {
        shown += (i >= 31 ? 1 : 0) + (m.kinds[0] === pl.seatWind ? 1 : 0) + (m.kinds[0] === ctx.roundWind ? 1 : 0);
      }
    }
    const allPungs = n >= 2 && melds.every((m) => m.type !== 'chow');
    const anyClaimed = melds.some((m) => !m.concealed);
    if (level === 'hard' && anyClaimed && flushSuit < 0 && !allPungs && shown + flowerFaan((pl.bonus || []).map((b) => b.kind), pl.seat) < ctx.minFaan - 1.2) t *= 0.45;
    if (flushSuit >= 0 || allPungs || shown >= 2) t = Math.min(1, t * 1.25);
    out.push({ q, t: Math.min(1, t), melds: n, flushSuit, allPungs, discards: new Set((pl.discards || []).map((d) => KIND_INDEX[d.kind])), name: pl.name, seatWind: pl.seatWind });
  }
  return out;
}

/** Danger of discarding kind i against one opponent threat record (0..1, relative). */
export function tileDanger(ctx, i, th) {
  const lastD = ctx.view.lastDiscard;
  if (th.discards.has(i)) return { d: 0.08, why: 'genbutsu' };
  if (lastD && KIND_INDEX[lastD.tile.kind] === i && lastD.from !== th.q) return { d: 0.12, why: 'passed' };
  const unseen = 4 - ctx.visible[i] - ctx.counts[i]; // copies that other hands might hold
  if (i >= 27) {
    let d = [0.02, 0.18, 0.55, 0.75, 0.8][Math.max(0, unseen)];
    if (unseen <= 0) return { d: 0.02, why: 'allVisible' };
    if (th.flushSuit >= 0) d *= 1.2;
    return { d: Math.min(1, d), why: unseen === 1 ? 'lastHonour' : 'honour' };
  }
  const r = rankIdx(i), s = suitIdx(i);
  let d = r === 1 || r === 9 ? 0.5 : r === 2 || r === 8 ? 0.75 : 1;
  let why = 'middle';
  const sujiLo = r - 3 >= 1 && th.discards.has(i - 3);
  const sujiHi = r + 3 <= 9 && th.discards.has(i + 3);
  if (r <= 3 && sujiHi) { d *= 0.45; why = 'suji'; } else if (r >= 7 && sujiLo) { d *= 0.45; why = 'suji'; } else if (sujiLo && sujiHi) { d *= 0.35; why = 'suji'; } else if (sujiLo || sujiHi) { d *= 0.7; why = 'halfSuji'; }
  // No-chance: if all 4 copies of a neighbour are visible, the two-sided waits through it are impossible
  const dead = (j) => j >= 0 && suitIdx(j) === s && 4 - ctx.visible[j] - ctx.counts[j] <= 0;
  if ((r === 1 || dead(i - 1) || dead(i - 2)) && (r === 9 || dead(i + 1) || dead(i + 2)) && unseen <= 1) { d *= 0.3; why = 'noChance'; }
  if (th.flushSuit >= 0) { if (th.flushSuit === s) { d *= 1.6; why = 'flushSuit'; } else { d *= 0.25; why = 'offFlush'; } }
  if (th.allPungs) d *= unseen >= 2 ? 0.9 : 0.4;
  return { d: Math.min(1.5, d), why };
}

/** Expected loss (in points^0.6 units) of discarding kind i. */
export function dangerOf(ctx, i, ths) {
  let loss = 0, top = null;
  const pts = 1; // normalised: rankDiscards scales by TUNE.dangerW
  for (const th of ths) {
    const td = tileDanger(ctx, i, th);
    const l = th.t * td.d * 0.14 * pts;
    loss += l;
    if (!top || l > top.loss) top = { loss: l, q: th.q, why: td.why, threat: th.t, name: th.name, melds: th.melds };
  }
  return { loss, top };
}

// ---------------------------------------------------------------------------
// Decisions

/** Remove one copy of kinds (by index) from counts (returns a copy). */
export function minus(c, ...idx) { const r = c.slice(); for (const i of idx) r[i]--; return r; }

/**
 * Rank discards for a hand that must discard (14-3k tiles).
 * Returns [{ i, kind, hv (handValue after), danger, score }] best first.
 */
export function rankDiscards(ctx, { defence = 'none', level = 'hard', melds = ctx.melds, counts = ctx.counts } = {}) {
  const ths = defence !== 'none' ? threats(ctx, level) : [];
  const active = defence === 'light' ? ths.filter((t) => t.melds >= 3) : ths;
  const out = [];
  for (let i = 0; i < N_KINDS; i++) {
    if (!counts[i]) continue;
    const c = minus(counts, i);
    const hv = handValue(ctx, c, melds);
    const dg = active.length ? dangerOf(ctx, i, active) : { loss: 0, top: null };
    const lambda = (defence === 'light' ? TUNE.lightDefence : TUNE.fullDefence) * TUNE.dangerW * (hv.general >= 2 ? TUNE.foldBoost : hv.general === 1 ? 1 : 0.5);
    out.push({ i, kind: INDEX_KIND[i], hv, danger: dg, score: hv.value - lambda * dg.loss });
  }
  // Ties: prefer throwing tiles that are less useful in general (isolated honours, then terminals)
  for (const o of out) o.score += tieBreak(ctx, counts, o.i) * 1e-4;
  out.sort((a, b) => b.score - a.score);
  return out;
}

export function tieBreak(ctx, c, i) {
  let t = 0;
  if (i >= 27) { if (c[i] === 1) t += 3 - ctx.value[i]; }
  else {
    const r = rankIdx(i);
    if (r === 1 || r === 9) t += 1;
    let nb = 0; for (let d = -2; d <= 2; d++) if (d && r + d >= 1 && r + d <= 9 && c[i + d]) nb++;
    if (!nb && c[i] === 1) t += 2;
  }
  return t;
}

/** Hand after claiming the current discard with `action` (before discarding). */
export function afterClaim(ctx, action) {
  const k = ctx.view.claim?.tile?.kind ?? ctx.view.lastDiscard?.tile?.kind;
  const ki = KIND_INDEX[k];
  let use, meld;
  if (action.type === 'pung') { use = [ki, ki]; meld = { type: 'pung', kinds: [k, k, k], concealed: false }; }
  else if (action.type === 'kong') { use = [ki, ki, ki]; meld = { type: 'kong', kinds: [k, k, k, k], concealed: false }; }
  else if (action.type === 'chow') {
    use = [];
    let skipped = false;
    for (const x of action.kinds) { if (x === k && !skipped) { skipped = true; continue; } use.push(KIND_INDEX[x]); }
    meld = { type: 'chow', kinds: [...action.kinds], concealed: false };
  } else return null;
  const c = minus(ctx.counts, ...use);
  return { counts: c, melds: [...ctx.melds, meld], meld, tileIdx: ki };
}

/** Evaluate a claim: value after (best discard) vs. value now. */
export function evaluateClaim(ctx, action, { defence = 'none', level = 'hard' } = {}) {
  const now = handValue(ctx, ctx.counts, ctx.melds);
  const ac = afterClaim(ctx, action);
  if (!ac) return null;
  // the claimed meld's tiles are now visible to everyone (they were partly in my hand)
  let after, best = null;
  if (action.type === 'kong') {
    after = handValue(ctx, ac.counts, ac.melds);
    after = { ...after, value: after.value + 0.05 }; // free replacement draw
  } else {
    const r = rankDiscards(ctx, { defence, level, melds: ac.melds, counts: ac.counts });
    best = r[0];
    if (!best) return null;
    after = { ...best.hv, value: best.score };
  }
  return { action, now, after, bestDiscard: best, gain: after.value - now.value, meld: ac.meld };
}

/** Evaluate an own-turn kong (concealed or add-to-pung) against simply discarding. */
export function evaluateTurnKong(ctx, action) {
  const ki = KIND_INDEX[action.kind];
  let c, melds;
  if (action.addToPung) {
    c = minus(ctx.counts, ki);
    melds = ctx.melds.map((m) => (m.type === 'pung' && m.kinds[0] === action.kind ? { type: 'kong', kinds: [...m.kinds, action.kind], concealed: false } : m));
  } else {
    c = minus(ctx.counts, ki, ki, ki, ki);
    melds = [...ctx.melds, { type: 'kong', kinds: [action.kind, action.kind, action.kind, action.kind], concealed: true }];
  }
  const hv = handValue(ctx, c, melds);
  return { action, hv, value: hv.value + 0.05 };
}

export { WINDS };
