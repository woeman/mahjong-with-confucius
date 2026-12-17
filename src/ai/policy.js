// Decision making per level. `analyse` ranks every legal action (hard/normal logic);
// `easyChoice` is the beginner-like heuristic bot.

import { KIND_INDEX, INDEX_KIND, N_KINDS, scoreHand } from '../engine/index.js';
import { buildContext, rankDiscards, evaluateClaim, evaluateTurnKong, handValue, rankIdx } from './analysis.js';

export const LEVELS = {
  easy: { defence: 'none', claimMargin: -0.05, slip: 0.7, slipBand: 1 },
  normal: { defence: 'light', claimMargin: 0.12, slip: 0.3, slipBand: 0.15 },
  hard: { defence: 'light', claimMargin: 0.15 },
};

/** Score the hand as it would be if `action` ('win') were taken now. */
export function winScore(view, rules) {
  const meP = view.players[view.me];
  const concealed = view.hand.map((t) => t.kind);
  let winTile, selfDrawn;
  if (view.phase === 'claim' && view.claim) { winTile = view.claim.tile.kind; concealed.push(winTile); selfDrawn = false; }
  else { winTile = view.drawn?.kind ?? concealed[concealed.length - 1]; selfDrawn = true; }
  try {
    return scoreHand({ concealed, melds: meP.melds.map((m) => ({ type: m.type, kinds: m.kinds, concealed: !!m.concealed })),
      winTile, selfDrawn, bonus: (meP.bonus || []).map((b) => b.kind), seat: view.seat, seatWind: view.seatWind,
      roundWind: view.roundWind, robbingKong: view.claim?.type === 'robKong', lastTile: view.wallCount === 0 }, rules);
  } catch { return null; }
}

/**
 * Rank all legal actions with the normal/hard evaluation.
 * Returns { ctx, ranked: [{ action, score, info }] } best first.
 */
export function analyse(view, legal, rules, level = 'hard') {
  const cfg = LEVELS[level] || LEVELS.hard;
  const ctx = buildContext(view, rules);
  const ranked = [];
  const win = legal.find((a) => a.type === 'win');
  if (win) ranked.push({ action: win, score: 1e9, info: { kind: 'win', score: winScore(view, rules) } });
  const next = legal.find((a) => a.type === 'next');
  if (next) ranked.push({ action: next, score: 1e8, info: { kind: 'next' } });

  if (view.phase === 'turn') {
    const discards = legal.filter((a) => a.type === 'discard');
    if (discards.length) {
      const r = rankDiscards(ctx, { defence: cfg.defence, level });
      const seen = new Set();
      for (const d of r) {
        // prefer discarding a copy that is not the freshly drawn tile only for display stability; any copy is equal
        const act = discards.find((a) => a.kind === d.kind);
        if (!act || seen.has(d.kind)) continue;
        seen.add(d.kind);
        ranked.push({ action: act, score: d.score, info: { ...d, tile: d.kind, kind: 'discard' } });
      }
    }
    for (const k of legal.filter((a) => a.type === 'kong')) {
      const e = evaluateTurnKong(ctx, k);
      ranked.push({ action: k, score: e.value, info: { kind: 'turnKong', ...e } });
    }
  } else if (view.phase === 'claim') {
    const pass = legal.find((a) => a.type === 'pass');
    const now = handValue(ctx, ctx.counts, ctx.melds);
    const claims = [];
    for (const a of legal) {
      if (!['pung', 'kong', 'chow'].includes(a.type)) continue;
      const e = evaluateClaim(ctx, a, { defence: cfg.defence, level });
      if (!e) continue;
      claims.push(e);
      ranked.push({ action: a, score: e.after.value, info: { kind: 'claim', ...e } });
    }
    if (pass) {
      const margin = cfg.claimMargin ?? 0.1;
      ranked.push({ action: pass, score: now.value + margin, info: { kind: 'pass', now, claims } });
    }
  }
  // Any legal action not covered (e.g. ruleset extras) goes last so we never return nothing.
  for (const a of legal) if (!ranked.some((r) => r.action === a)) ranked.push({ action: a, score: -1e9, info: { kind: 'other' } });
  ranked.sort((x, y) => y.score - x.score);
  return { ctx, ranked };
}

// ---------------------------------------------------------------------------
// Easy: a beginner's habits

/** How "lonely" a tile looks to a beginner (higher = throw it first). */
function lonely(ctx, c, i) {
  if (c[i] >= 3) return 0;
  if (c[i] === 2) return 1;
  if (i >= 27) return ctx.value[i] ? 6 + (ctx.visible[i] >= 2 ? 2 : 0) : 10;
  const r = rankIdx(i);
  const has = (d) => r + d >= 1 && r + d <= 9 && c[i + d] > 0;
  if (has(-1) || has(1)) return 1.5;
  if (has(-2) || has(2)) return 2.5;
  return r === 1 || r === 9 ? 5 : 4;
}

export function easyChoice(view, legal, rules, rand) {
  const win = legal.find((a) => a.type === 'win');
  if (win) return { action: win, info: { kind: 'win', score: winScore(view, rules) } };
  const next = legal.find((a) => a.type === 'next');
  if (next) return { action: next, info: { kind: 'next' } };
  const ctx = buildContext(view, rules);
  if (view.phase === 'claim') {
    const k = view.claim?.tile?.kind;
    const ki = KIND_INDEX[k];
    const pass = legal.find((a) => a.type === 'pass');
    const kong = legal.find((a) => a.type === 'kong');
    const pung = legal.find((a) => a.type === 'pung');
    const chows = legal.filter((a) => a.type === 'chow');
    if (kong && rand() < 0.8) return { action: kong, info: { kind: 'claim', easy: 'kong' } };
    if (pung && (ctx.value[ki] > 0 || rand() < 0.7)) return { action: pung, info: { kind: 'claim', easy: ctx.value[ki] ? 'valuePung' : 'pung' } };
    if (chows.length && rand() < 0.15) return { action: chows[Math.floor(rand() * chows.length)], info: { kind: 'claim', easy: 'chow' } };
    return { action: pass || legal[0], info: { kind: 'pass', easy: true } };
  }
  if (view.phase === 'turn') {
    const kong = legal.find((a) => a.type === 'kong');
    if (kong) return { action: kong, info: { kind: 'turnKong', easy: true } };
    const discards = legal.filter((a) => a.type === 'discard');
    if (discards.length) {
      const c = ctx.counts;
      const opts = [];
      for (let i = 0; i < N_KINDS; i++) if (c[i]) opts.push({ i, s: lonely(ctx, c, i) + rand() * 0.9 });
      opts.sort((a, b) => b.s - a.s);
      const pick = rand() < 0.25 ? opts[Math.floor(rand() * Math.min(4, opts.length))] : opts[0];
      const act = discards.find((a) => a.kind === INDEX_KIND[pick.i]) || discards[0];
      return { action: act, info: { kind: 'discard', easy: true, i: pick.i, lonely: lonely(ctx, c, pick.i) } };
    }
  }
  return { action: legal.find((a) => a.type === 'pass') || legal[0], info: { kind: 'other' } };
}
