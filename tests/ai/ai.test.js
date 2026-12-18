import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, HK_RULES } from '../../src/engine/index.js';
import { parseKinds } from '../../src/engine/tiles.js';
import { createAI, hint, explainAction } from '../../src/ai/index.js';
import { simulate } from './sim.js';

test('every level plays full games with only legal actions', () => {
  for (const lv of ['easy', 'normal', 'hard']) {
    const r = simulate({ levels: [lv, lv, lv, lv], hands: 40, seed: 2 });
    assert.equal(r.hands, 40);
    assert.ok(r.stats[lv].avgMs < (lv === 'hard' ? 150 : 50), `${lv} too slow: ${r.stats[lv].avgMs}ms`);
  }
});

test('mixed tables also run cleanly', () => {
  const r = simulate({ levels: ['hard', 'normal', 'easy', 'normal'], hands: 40, seed: 4 });
  assert.equal(r.hands, 40);
});

test('normal and hard are stronger than easy', () => {
  const n = simulate({ levels: ['normal', 'easy', 'easy', 'easy'], hands: 150, seed: 9 });
  assert.ok(n.stats.normal.winRate > n.stats.easy.winRate * 1.15, JSON.stringify(n.stats));
  assert.ok(n.stats.normal.avgPoints > n.stats.easy.avgPoints);
  const h = simulate({ levels: ['hard', 'easy', 'easy', 'easy'], hands: 150, seed: 9 });
  assert.ok(h.stats.hard.winRate > h.stats.easy.winRate * 1.2, JSON.stringify(h.stats));
  assert.ok(h.stats.hard.avgPoints > h.stats.easy.avgPoints);
  assert.ok(h.stats.hard.dealInRate < h.stats.easy.dealInRate);
});

test('hard beats normal on points', () => {
  const r = simulate({ levels: ['hard', 'normal', 'normal', 'normal'], hands: 150, seed: 11 });
  assert.ok(r.stats.hard.avgPoints > r.stats.normal.avgPoints, JSON.stringify(r.stats));
});

test('bots finish hands instead of drawing (regression: fractional faan made values NaN)', () => {
  const e = simulate({ levels: ['easy', 'easy', 'easy', 'easy'], hands: 160, seed: 21, minFaan: 3 });
  assert.ok(e.draws / e.hands < 0.3, `easy tables draw too often at 3 faan: ${e.draws}/${e.hands}`);
  const n = simulate({ levels: ['normal', 'normal', 'normal', 'normal'], hands: 120, seed: 21, minFaan: 1 });
  assert.ok(n.draws / n.hands < 0.1, `normal tables draw too often at 1 faan: ${n.draws}/${n.hands}`);
});

test('discard hints give a specific reason, not the generic fallback', () => {
  const { view, legal, rules } = turnView('123m 456p 789s 34s 77p N');
  const h = hint(view, legal, rules);
  assert.ok(!h.reasons.some((r) => /looked like the best choice/.test(r)), h.reasons.join(' | '));
});

/** A real view at player 0's first turn, with the hand swapped for a test hand. */
function turnView(handStr) {
  const game = createGame({ seed: 1 });
  let guard = 0;
  while (!(game.state.phase === 'turn' && game.legalActions(0).some((a) => a.type === 'discard'))) {
    for (let p = 0; p < 4; p++) { const l = game.legalActions(p); if (l.length) { game.act(p, l.find((a) => a.type === 'pass') || l.find((a) => a.type === 'discard') || l[0]); break; } }
    if (++guard > 50) throw new Error('no turn');
  }
  const view = structuredClone(game.view(0));
  view.hand = parseKinds(handStr).map((kind, id) => ({ id: 1000 + id, kind }));
  view.drawn = view.hand[view.hand.length - 1];
  view.players[0].melds = [];
  const legal = view.hand.map((t) => ({ type: 'discard', tileId: t.id, kind: t.kind }));
  return { view, legal, rules: game.rules };
}

test('hint throws away a lonely wind before useful tiles', () => {
  const { view, legal, rules } = turnView('123m 456p 789s 34s 77p N');
  assert.equal(view.hand.length, 14);
  const h = hint(view, legal, rules);
  assert.ok(legal.includes(h.action));
  assert.equal(h.action.kind, 'wN');
  assert.ok(h.reasons.length >= 1 && h.reasons.every((r) => typeof r === 'string' && r.length > 5));
});

test('hint and bots never suggest an illegal action; explanations are plain strings', () => {
  const game = createGame({ seed: 77 });
  const bots = [0, 1, 2, 3].map((p) => createAI('hard', { seed: p }));
  let checked = 0;
  for (let step = 0; step < 400 && game.state.phase !== 'gameEnd'; step++) {
    if (game.state.phase === 'handEnd') { game.act(0, { type: 'next' }); continue; }
    for (let p = 0; p < 4; p++) {
      const legal = game.legalActions(p);
      if (!legal.length) continue;
      const view = game.view(p);
      if (legal.length > 1) {
        const h = hint(view, legal, game.rules);
        assert.ok(legal.includes(h.action));
        assert.ok(Array.isArray(h.reasons) && h.reasons.length > 0);
        const ex = explainAction(view, h.action, game.rules, { legalActions: legal });
        assert.equal(typeof ex, 'string');
        checked++;
      }
      game.act(p, bots[p].chooseAction(view, legal, game.rules));
      break;
    }
  }
  assert.ok(checked > 50);
});

test('bots always take a legal win', () => {
  const game = createGame({ seed: 3 });
  const bots = [0, 1, 2, 3].map((p) => createAI('easy', { seed: p }));
  for (let step = 0; step < 3000 && game.state.phase !== 'gameEnd'; step++) {
    if (game.state.phase === 'handEnd') { game.act(0, { type: 'next' }); continue; }
    for (let p = 0; p < 4; p++) {
      const legal = game.legalActions(p);
      if (!legal.length) continue;
      const a = bots[p].chooseAction(game.view(p), legal, HK_RULES);
      if (legal.some((x) => x.type === 'win')) assert.equal(a.type, 'win');
      game.act(p, a);
      break;
    }
  }
});
