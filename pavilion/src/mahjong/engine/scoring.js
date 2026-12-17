// @ts-nocheck
// Generic scorer driven by the ruleset's scoring items. A ruleset with a completely different
// scoring model (e.g. Riichi fu + han) may provide `rules.scoreHand(input)` and this delegates.

import { parseKinds, isBonus, isSuited, suitOf, nameOf, describe, WINDS, isDragon, isHonor } from './tiles.js';
import { decompose, toCounts, fromCounts, KIND_INDEX, concealedSizeForWin, meldSetCount, bestPartialSplit,
  shanten as shantenOf, waits as waitsOf } from './hand.js';
import { HK_RULES } from './rules/hk.js';

const asKinds = (x) => (x == null ? [] : typeof x === 'string' ? parseKinds(x) : x.map((t) => (typeof t === 'string' ? t : t.kind)));
const tilesName = (kinds) => kinds.map((k) => nameOf(k)).join(', ');
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** Normalise a scoreHand/analyseHand input. Bonus kinds found in `concealed` move to `bonus`. */
export function normaliseInput(input = {}) {
  const raw = asKinds(input.concealed ?? input.hand);
  const bonus = [...asKinds(input.bonus), ...raw.filter(isBonus)];
  const concealed = raw.filter((k) => !isBonus(k));
  const melds = (input.melds || []).map((m) => {
    if (typeof m === 'string') {
      const kinds = parseKinds(m);
      const type = kinds.length === 4 ? 'kong' : kinds.length === 2 ? 'pair' : kinds[0] === kinds[1] ? 'pung' : 'chow';
      return { type, kinds, concealed: false };
    }
    return { ...m, kinds: asKinds(m.kinds), concealed: !!m.concealed };
  });
  const seat = input.seat ?? (input.seatWind ? WINDS.indexOf(input.seatWind) : 0);
  const seatWind = input.seatWind || WINDS[seat];
  const winTile = input.winTile || concealed[concealed.length - 1];
  return { ...input, concealed, bonus, melds, seat, seatWind, roundWind: input.roundWind || 'wE', winTile,
    selfDrawn: !!input.selfDrawn };
}

function nineGatesCheck(inp) {
  if (inp.melds.length) return false;
  const c = toCounts(inp.concealed);
  const s = suitOf(inp.concealed[0]);
  if (!s || !inp.concealed.every((k) => suitOf(k) === s)) return false;
  const base = KIND_INDEX[`${s}1`];
  const wi = KIND_INDEX[inp.winTile];
  if (wi === undefined || c[wi] === 0) return false;
  c[wi]--;
  const pattern = [3, 1, 1, 1, 1, 1, 1, 1, 3];
  return pattern.every((n, r) => c[base + r] === n);
}

function buildContext(inp, d, rules, placementIdx) {
  const melds = d.melds.map((m, i) => ({ ...m, byDiscard: i === placementIdx }));
  const allKinds = [...inp.concealed, ...inp.melds.flatMap((m) => m.kinds)];
  return {
    input: inp, options: rules.options, rules,
    shape: d.shape, melds, pair: d.pair ?? null, pairs: d.pairs ?? null,
    allKinds, counts: toCounts(allKinds),
    concealedHand: inp.melds.every((m) => m.concealed),
    selfDrawn: inp.selfDrawn, seat: inp.seat, seatWind: inp.seatWind, roundWind: inp.roundWind,
    bonus: inp.bonus, winTile: inp.winTile,
    lastTile: !!inp.lastTile, kongReplacement: !!inp.kongReplacement, kongOnKong: !!inp.kongOnKong,
    flowerReplacement: !!inp.flowerReplacement, robbingKong: !!inp.robbingKong,
    heavenly: !!inp.heavenly, earthly: !!inp.earthly,
    nineGates: d.shape === 'standard' && nineGatesCheck(inp),
  };
}

/** Evaluate scoring items on a context → { items, faan, raw, limit } */
export function evaluateItems(ctx, rules) {
  let items = [];
  for (const it of rules.scoringItems) {
    if (it.fallback) continue;
    let r = it.detect(ctx);
    if (!r) continue;
    let notes;
    if (r === true) notes = [null];
    else if (typeof r === 'number') notes = Array(r).fill(null);
    else if (typeof r === 'string') notes = [r];
    else if (Array.isArray(r)) notes = r;
    else notes = [null];
    if (!notes.length) continue;
    const faan = it.faanOf ? it.faanOf(ctx) : it.faan;
    for (const note of notes) {
      items.push({ id: it.id, name: note ? `${it.name} (${note})` : it.name, zh: it.zh, faan, limit: !!it.limit,
        explain: it.explain, note: note || undefined });
    }
  }
  const excluded = new Set(items.flatMap((x) => rules.scoringItems.find((it) => it.id === x.id)?.excludes || []));
  items = items.filter((x) => !excluded.has(x.id));
  const limits = items.filter((x) => x.limit);
  let alsoQualifies = [];
  if (limits.length) {
    limits.sort((a, b) => b.faan - a.faan);
    alsoQualifies = limits.slice(1).map((x) => x.id);
    items = [limits[0]];
  }
  if (!items.length) {
    const ch = rules.scoringItems.find((it) => it.fallback);
    if (ch) items.push({ id: ch.id, name: ch.name, zh: ch.zh, faan: 0, limit: false, explain: ch.explain });
  }
  const tot = rules.totalFaan(items);
  return { items, ...tot, alsoQualifies };
}

function describeDecomposition(d) {
  if (!d) return '';
  if (d.shape === 'thirteenOrphans') return 'Thirteen orphans';
  if (d.shape === 'bonus') return 'All eight flowers and seasons (instant win)';
  if (d.shape === 'sevenPairs') return `Seven pairs: ${d.pairs.map((k) => nameOf(k)).join(', ')}`;
  const mtxt = d.melds.map((m) => {
    const label = m.type === 'chow' ? `chow ${m.kinds.map((k) => describe(k).rank).join('-')} ${describe(m.kinds[0]).info.en}`
      : `${m.type} of ${nameOf(m.kinds[0])}`;
    return m.fromHand === false ? `${label} (${m.concealed ? 'concealed kong' : 'exposed'})` : label;
  });
  return `${mtxt.join('; ')}; pair of ${nameOf(d.pair)}`;
}

function invalid(reason, extra = {}) {
  return { valid: false, reason, faan: 0, limit: false, items: [], decomposition: null, basePoints: 0,
    payments: { fromDiscarder: 0, fromEach: 0, total: 0 }, summary: reason, ...extra };
}

/** Check basic tile-count sanity. Returns a reason string or null. */
export function tileCountProblem(inp) {
  const kongs = inp.melds.filter((m) => m.type === 'kong').length;
  const total = inp.concealed.length + inp.melds.reduce((s, m) => s + m.kinds.length, 0);
  const need = concealedSizeForWin(inp.melds);
  for (const m of inp.melds) {
    const ok = (m.type === 'kong' && m.kinds.length === 4 && m.kinds.every((k) => k === m.kinds[0]))
      || (m.type === 'pung' && m.kinds.length === 3 && m.kinds.every((k) => k === m.kinds[0]))
      || (m.type === 'chow' && m.kinds.length === 3 && isSuited(m.kinds[0]) && (() => {
        const ks = [...m.kinds].sort(); const s = suitOf(ks[0]);
        return ks.every((k) => suitOf(k) === s) && +ks[1][1] === +ks[0][1] + 1 && +ks[2][1] === +ks[0][1] + 2;
      })());
    if (!ok) return `The declared set ${tilesName(m.kinds)} is not a valid ${m.type}.`;
  }
  if (inp.concealed.length !== need) {
    return `You have ${total} tiles; a winning hand needs 14 (plus 1 per kong${kongs ? `, so ${14 + kongs} here` : ''}).`;
  }
  const c = toCounts([...inp.concealed, ...inp.melds.flatMap((m) => m.kinds)]);
  const over = c.findIndex((n) => n > 4);
  if (over >= 0) return `There are only 4 of each tile, but this hand has ${c[over]} × ${nameOf(fromCounts(c.map((n, i) => (i === over ? 1 : 0)))[0])}.`;
  return null;
}

/**
 * Score a complete hand. input: { concealed (kinds incl. winning tile, or a string), melds, winTile, bonus,
 * selfDrawn, seatWind, roundWind, seat, lastTile, kongReplacement, kongOnKong, flowerReplacement,
 * robbingKong, heavenly, earthly, bonusWin }.
 */
export function scoreHand(input, rules = HK_RULES) {
  if (typeof rules.scoreHand === 'function') return rules.scoreHand(input);
  const inp = normaliseInput(input);
  const minFaan = rules.options?.minFaan ?? 0;

  if (inp.bonusWin && rules.bonusInstantWin?.(inp.bonus)) {
    const ctx = { input: inp, options: rules.options, shape: 'bonus', melds: [], allKinds: inp.concealed, bonus: inp.bonus,
      selfDrawn: true, seat: inp.seat, seatWind: inp.seatWind, roundWind: inp.roundWind };
    const ev = evaluateItems(ctx, { ...rules, scoringItems: rules.scoringItems.filter((it) => it.limit) });
    return finish(inp, rules, ev, { shape: 'bonus', melds: [] }, minFaan, true);
  }

  const problem = tileCountProblem(inp);
  if (problem) return invalid(problem);
  if (!inp.concealed.includes(inp.winTile)) return invalid(`The winning tile (${nameOf(inp.winTile)}) must be one of the concealed tiles.`);

  const decs = decompose(inp.concealed, { melds: inp.melds, rules });
  if (!decs.length) return invalid('These tiles cannot be split into 4 sets and a pair, so this is not a winning hand.');

  let best = null;
  for (const d of decs) {
    let placements = [-1];
    if (d.shape === 'standard' && !inp.selfDrawn) {
      placements = [];
      d.melds.forEach((m, i) => { if (m.fromHand && m.kinds.includes(inp.winTile)) placements.push(i); });
      if (d.pair === inp.winTile) placements.push(-1);
      if (!placements.length) placements = [-1];
    }
    for (const p of placements) {
      const ctx = buildContext(inp, d, rules, p);
      const ev = evaluateItems(ctx, rules);
      if (!best || ev.raw > best.ev.raw || (ev.raw === best.ev.raw && ev.items.length > best.ev.items.length)) {
        best = { ev, d: { ...d, melds: ctx.melds } };
      }
    }
  }
  return finish(inp, rules, best.ev, best.d, minFaan, inp.selfDrawn);
}

function finish(inp, rules, ev, d, minFaan, selfDrawn) {
  const pay = rules.payments(ev.faan, { selfDrawn });
  const parts = ev.items.map((x) => `${x.name} ${x.faan}`).join(' + ');
  const capNote = ev.raw > ev.faan ? ` (${ev.raw} faan, capped at the ${rules.options.maxFaan}-faan limit)` : '';
  const meetsMinimum = ev.faan >= minFaan;
  let summary = `${parts} = ${ev.faan} faan${capNote} → ${pay.base} points. ${rules.paymentText ? rules.paymentText(pay, selfDrawn) : ''}`.trim();
  if (!meetsMinimum) summary += ` This hand has ${plural(ev.faan, 'faan')} but your table needs at least ${minFaan} to win.`;
  return {
    valid: true, faan: ev.faan, rawFaan: ev.raw, limit: ev.limit, items: ev.items, alsoQualifies: ev.alsoQualifies,
    decomposition: d, decompositionText: describeDecomposition(d), basePoints: pay.base,
    payments: { fromDiscarder: pay.fromDiscarder, fromEach: pay.fromEach, total: pay.total },
    selfDrawn, meetsMinimum, minFaan, summary,
  };
}

/**
 * Scoring-helper analysis: validity with a helpful reason, the score, and "nearly" items.
 * Accepts the same input as scoreHand. Returns { valid, reason?, score?, faan, items, nearMisses, closestSplit?, shanten? }
 */
export function analyseHand(input, rules = HK_RULES) {
  const inp = normaliseInput(input);
  const out = { valid: false, faan: 0, items: [], nearMisses: [] };
  const problem = tileCountProblem(inp);
  if (problem) {
    out.reason = problem;
    const need = concealedSizeForWin(inp.melds);
    if (inp.concealed.length === need - 1) {
      const w = waitsOf(inp.concealed, inp.melds, rules);
      out.waits = w;
      if (w.length) out.reason += ` With one more tile this hand could win — it is waiting for ${tilesName(w)}.`;
    }
    return out;
  }
  const score = scoreHand(inp, rules);
  if (!score.valid) {
    out.reason = score.reason;
    const split = bestPartialSplit(inp.concealed, inp.melds);
    out.closestSplit = split;
    out.shanten = shantenOf(inp.concealed, inp.melds, rules);
    if (split && score.reason.startsWith('These tiles')) {
      const bits = [];
      if (split.sets.length) bits.push(`sets ${split.sets.map(tilesName).map((s) => `[${s}]`).join(' ')}`);
      if (split.pair) bits.push(`pair [${tilesName(split.pair)}]`);
      if (split.partials.length) bits.push(`partial sets ${split.partials.map(tilesName).map((s) => `[${s}]`).join(' ')}`);
      if (split.loose.length) bits.push(`left over: ${tilesName(split.loose)}`);
      out.reason = `These tiles can't be split into 4 sets and a pair — the closest split is ${bits.join('; ')}. `
        + `You would need to change ${plural(out.shanten + 1, 'tile')} to make it a winning hand.`;
    }
    return out;
  }
  Object.assign(out, { valid: true, score, faan: score.faan, items: score.items, summary: score.summary,
    meetsMinimum: score.meetsMinimum });
  out.nearMisses = nearMisses(inp, score, rules);
  return out;
}

function nearMisses(inp, score, rules) {
  const tips = [];
  const ids = new Set(score.items.map((x) => x.id));
  const d = score.decomposition;
  if (score.limit && ids.size === 1 && score.items[0].limit) return tips;
  if (d && d.shape === 'standard') {
    const p = d.pair;
    if (isDragon(p)) tips.push(`If your pair of ${nameOf(p)} were a pung, you'd get +1 faan (Dragon pung).`);
    if (p === inp.seatWind) tips.push(`If your pair of ${nameOf(p)} (your seat wind) were a pung, you'd get +1 faan.`);
    if (p === inp.roundWind) tips.push(`If your pair of ${nameOf(p)} (the prevailing wind) were a pung, you'd get +1 faan.`);
    const pungs = d.melds.filter((m) => m.type !== 'chow');
    const chows = d.melds.filter((m) => m.type === 'chow');
    if (pungs.length === 1 && !ids.has('allChows') && !isHonor(pungs[0].kinds[0])) tips.push(`If your ${pungs[0].type} of ${nameOf(pungs[0].kinds[0])} were a chow, you'd get All chows (+1 faan).`);
    if (chows.length === 1) tips.push(`If your chow ${tilesName(chows[0].kinds)} were a pung, you'd get All pungs (+3 faan).`);
  }
  const all = [...inp.concealed, ...inp.melds.flatMap((m) => m.kinds)];
  const bySuit = {};
  for (const k of all) if (suitOf(k)) bySuit[suitOf(k)] = (bySuit[suitOf(k)] || 0) + 1;
  const suits = Object.keys(bySuit);
  if (suits.length === 2) {
    const minor = suits.sort((a, b) => bySuit[a] - bySuit[b])[0];
    if (bySuit[minor] <= 5) {
      const honours = all.some(isHonor);
      tips.push(`Only ${plural(bySuit[minor], 'tile')} of ${describe(`${minor}1`).info.en} stop this being ${honours ? 'Mixed one suit (+3 faan)' : 'Mixed one suit (+3) — or All one suit (+7) with no honours'}.`);
    }
  }
  if (!inp.selfDrawn && !ids.has('selfDrawn')) tips.push('If you had drawn the winning tile yourself, you\'d get +1 faan (Self-drawn).');
  if (!score.meetsMinimum) tips.unshift(`This hand scores ${plural(score.faan, 'faan')}; your table needs ${score.minFaan} to win.`);
  return tips;
}
