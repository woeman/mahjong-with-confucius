// Public AI API (see CONTRACT.md, "AI API"):
//   createAI(level, { seed }) -> { level, chooseAction(view, legalActions, rules), lastReasons, lastExplanation, lastDecision }
//   hint(view, legalActions, rules) -> { action, reasons: [string], alternatives: [{ action, reasons, note }] }
//   explainAction(view, action, rules, { player }?) -> string
// Every decision uses only game.view(p) (public information plus the player's own hand).

import { rng } from '../engine/tiles.js';
import { HK_RULES } from '../engine/index.js';
import { analyse, easyChoice, LEVELS } from './policy.js';
import { reasonsFor, alternativesFor, explainFor, publicExplanation } from './explain.js';

export { LEVELS };

function safeLegal(legal) { return Array.isArray(legal) ? legal : []; }

export function createAI(level = 'normal', { seed } = {}) {
  if (!LEVELS[level]) level = 'normal';
  const rand = rng(seed ?? (Date.now() ^ Math.floor(Math.random() * 1e9)));
  let memo = null; // { view, top, ctx, ranked, reasons?, explanation? } of the last decision
  const bot = {
    level,
    /** Details of the last decision: { action, info, ctx, ranked }. */
    get lastDecision() { return memo && { action: memo.top.action, info: memo.top.info, ctx: memo.ctx, ranked: memo.ranked }; },
    /** Plain-English reasons (third person) for the last action; computed lazily. */
    get lastReasons() {
      if (!memo) return [];
      if (!memo.reasons) memo.reasons = reasonsFor(memo.view, memo.top, memo.ctx, memo.rules, { level, ranked: memo.ranked });
      return memo.reasons;
    },
    /** One-paragraph explanation of the last action ("West discarded the North Wind. They had only one ..."). */
    get lastExplanation() {
      if (!memo) return '';
      if (memo.explanation == null) memo.explanation = memo.top.info.kind === 'single' ? '' : explainFor(memo.view, memo.top, memo.ctx, memo.rules, { level, ranked: memo.ranked });
      return memo.explanation;
    },
    /** Returns one element of legalActions (by identity). */
    chooseAction(view, legalActions, rules = HK_RULES) {
      const legal = safeLegal(legalActions);
      if (!legal.length) { memo = null; return null; }
      if (legal.length === 1) { memo = { view, top: { action: legal[0], info: { kind: legal[0].type === 'next' ? 'next' : 'single' } }, ctx: null, ranked: null, rules }; return legal[0]; }
      let action = null, ctx = null, top = null, ranked = null;
      try {
        if (LEVELS[level].habits) {
          top = easyChoice(view, legal, rules, rand);
          action = top.action;
        } else {
          ({ ctx, ranked } = analyse(view, legal, rules, level));
          top = ranked[0];
          // Normal makes the odd "human" slip when two discards are nearly equal.
          const cfg = LEVELS[level];
          // Easy and Normal make "human" slips: now and then they pick a nearly-as-good discard.
          if (cfg.slip && top.info.kind === 'discard' && rand() < cfg.slip) {
            const near = ranked.filter((r) => r.info.kind === 'discard' && r.score > top.score - Math.max(0.05, Math.abs(top.score) * cfg.slipBand)).slice(0, 3);
            if (near.length > 1) top = near[1 + Math.floor(rand() * (near.length - 1))];
          }
          action = top.action;
        }
      } catch (e) {
        action = null;
      }
      if (!action || !legal.includes(action)) {
        action = legal.find((a) => a.type === 'win') || legal.find((a) => a.type === 'next') || legal.find((a) => a.type === 'pass')
          || legal.find((a) => a.type === 'discard') || legal[0];
        top = { action, info: { kind: 'other' } };
      }
      memo = { view, top, ctx, ranked, rules };
      return action;
    },
  };
  return bot;
}

/** Best action for the human, explained in plain beginner English. */
export function hint(view, legalActions, rules = HK_RULES) {
  const legal = safeLegal(legalActions);
  if (!legal.length) return null;
  const { ctx, ranked } = analyse(view, legal, rules, 'hard');
  const top = ranked[0];
  return {
    action: top.action,
    reasons: reasonsFor(view, top, ctx, rules, { level: 'hard', you: true, ranked }),
    alternatives: alternativesFor(view, top, ranked, ctx, rules),
  };
}

/**
 * Master Kong's after-hand review: was `chosen` a clearly weaker choice than the best one here?
 * Returns null when the move was fine (or close enough), else { gap, best, reason, missedWin }.
 * `gap` is how much hand value was given up (bigger = more worth mentioning; a missed win is 100).
 */
export function reviewMove(view, legalActions, chosen, rules = HK_RULES) {
  const legal = safeLegal(legalActions);
  if (!chosen || legal.length < 2 || chosen.type === 'next') return null;
  const win = legal.find((a) => a.type === 'win');
  if (win && chosen.type !== 'win') return { gap: 100, best: win, missedWin: true, reason: 'Your hand was complete, so you could have won right there.' };
  const { ctx, ranked } = analyse(view, legal, rules, 'hard');
  const top = ranked[0];
  if (!top || sameAction(top.action, chosen)) return null;
  const mine = ranked.find((r) => sameAction(r.action, chosen));
  if (!mine) return null;
  const gap = top.score - mine.score;
  const threshold = view.phase === 'claim' ? 0.3 : 0.25;
  if (!(gap >= threshold)) return null;
  const reasons = reasonsFor(view, top, ctx, rules, { level: 'hard', you: true, ranked });
  return { gap, best: top.action, reason: reasons?.[0] || '', missedWin: false };
}

/**
 * Explain an action after the fact. `view` should be the acting player's view at decision time
 * (then the explanation uses their hand). If `opts.player` (or action.player) names someone other
 * than view.me, only public information is used.
 */
export function explainAction(view, action, rules = HK_RULES, opts = {}) {
  if (!action || !view) return '';
  const player = opts.player ?? action.player ?? view.me;
  if (player !== view.me) return publicExplanation(view, action, player, rules);
  const legal = opts.legalActions || [action];
  let ctx = null, ranked = null, top;
  try {
    ({ ctx, ranked } = analyse(view, mergeLegal(view, legal, action), rules, 'hard'));
    top = ranked.find((r) => sameAction(r.action, action)) || { action, info: { kind: 'other' } };
  } catch { top = { action, info: { kind: 'other' } }; }
  return explainFor(view, top, ctx, rules, { level: 'hard', ranked, self: true });
}

function mergeLegal(view, legal, action) {
  // For a discard we rank every tile in hand so the explanation can compare.
  const list = [...legal];
  if (action.type === 'discard') for (const t of view.hand) if (!list.some((a) => a.type === 'discard' && a.kind === t.kind)) list.push({ type: 'discard', tileId: t.id, kind: t.kind });
  if (!list.includes(action)) list.push(action);
  return list;
}

export function sameAction(a, b) {
  if (!a || !b || a.type !== b.type) return false;
  if (a.type === 'discard') return a.tileId === b.tileId || (a.kind && a.kind === b.kind);
  if (a.type === 'chow') return [...(a.kinds || [])].sort().join() === [...(b.kinds || [])].sort().join();
  if (a.type === 'kong' && (a.kind || b.kind)) return a.kind === b.kind;
  return true;
}
