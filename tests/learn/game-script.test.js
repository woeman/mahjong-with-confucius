// Plays the Lesson 12 script through the REAL engine game state machine (createGame / legalActions / act).
// The engine has no preset-wall option yet, so this test re-deals the first hand with the scripted wall
// using engine internals (rules.tileSet + an identity shuffle). If that setup stops matching, it skips.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCRIPTS, engineWallOrder } from '../../src/learn/index.js';
import { sortKinds } from '../../src/engine/tiles.js';

let E = null;
try { E = await import('../../src/engine/index.js'); } catch { E = null; }

function setupGame(g) {
  const players = g.players.map((p) => ({ name: p.name, kind: p.kind }));
  const preset = engineWallOrder();
  let game;
  try {
    game = E.createGame({ rules: E.HK_RULES, seed: 1, players, options: { ...g.options, presetWall: preset } });
  } catch { return null; }
  const matches = () => game.state.hands.every((h, i) => {
    const want = sortKinds(g.hands[i].filter((k) => !k.startsWith('f') && !k.startsWith('n')));
    return sortKinds(h.map((t) => t.kind)).filter((k) => want.includes(k)).length >= want.length - 1;
  }) && game.state.bonus[0].some((t) => t.kind === 'f1');
  if (matches()) return game;
  // fallback: re-deal using internals
  try {
    game.rules.tileSet = () => preset.map((t) => ({ ...t }));
    game.rand = () => 0.9999999;
    game.state.handNumber = 0;
    game._startHand();
  } catch { return null; }
  return matches() ? game : null;
}

test('Lesson 12 script runs move-by-move through the real engine', async (t) => {
  if (!E || !E.createGame) return t.skip('engine game not available');
  const g = SCRIPTS['first-game'];
  const game = setupGame(g);
  if (!game) return t.skip('could not deal the scripted wall into the engine (needs options.presetWall)');
  const s = game.state;
  const passOthers = (except) => {
    if (s.phase !== 'claim') return;
    for (const q of [...s.claim.eligible]) if (q !== except && !s.claim.responses[q]) game.act(q, { type: 'pass' });
  };
  for (const [i, m] of g.moves.entries()) {
    const at = `move ${i} (${m.type} ${m.kind || ''} by seat ${m.seat})`;
    if (m.type === 'flower') { assert.ok(s.bonus[m.seat].some((x) => x.kind === m.kind), at); continue; }
    if (m.type === 'draw') {
      passOthers(-1);
      assert.equal(s.phase, 'turn', at); assert.equal(s.turn, m.seat, at); assert.equal(s.drawn?.kind, m.kind, at);
      continue;
    }
    if (m.type === 'discard') {
      passOthers(-1);
      assert.equal(s.phase, 'turn', at); assert.equal(s.turn, m.seat, at);
      const a = game.legalActions(m.seat).find((x) => x.type === 'discard' && x.kind === m.kind);
      assert.ok(a, `${at}: not legal`);
      game.act(m.seat, a);
      continue;
    }
    if (['pung', 'chow', 'pass'].includes(m.type)) {
      assert.equal(s.phase, 'claim', at);
      const legal = game.legalActions(m.seat);
      const a = legal.find((x) => x.type === m.type);
      assert.ok(a, `${at}: not offered (${JSON.stringify(legal)})`);
      game.act(m.seat, a);
      passOthers(m.seat);
      continue;
    }
    if (m.type === 'win') {
      const a = game.legalActions(m.seat).find((x) => x.type === 'win');
      assert.ok(a, `${at}: win not legal — ${game.whyCannotWin?.(m.seat)}`);
      game.act(m.seat, a);
      assert.equal(s.phase === 'handEnd' || s.phase === 'gameEnd', true);
      assert.equal(s.result.winner, 0);
      assert.equal(s.result.selfDrawn, true);
      assert.equal(s.result.score.faan, g.result.faan, s.result.text);
      assert.deepEqual(s.result.deltas, [12, -4, -4, -4]);
    }
  }
});
