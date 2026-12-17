import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as engine from '../../src/engine/index.js';
import { createAI } from '../../src/ai/index.js';
import { replaySavedGame } from '../../src/ui/saved-game.js';

test('a saved game (seed + actions, through JSON) replays to the identical table', () => {
  const players = ['You', 'Laozi', 'Zhuangzi', 'The Buddha'].map((name, i) => ({ name, kind: i ? 'ai' : 'human' }));
  const cfg = { diffs: ['easy', 'normal', 'hard'], length: 'east', minFaan: 1 };
  const seed = 12345;
  const game = engine.createGame({ rules: engine.HK_RULES, seed, players, options: { minFaan: cfg.minFaan, length: cfg.length } });
  const bots = [0, 1, 2, 3].map((p) => createAI(p ? cfg.diffs[p - 1] : 'normal', { seed: p }));
  const actions = [];
  for (let step = 0; step < 600 && game.state.phase !== 'gameEnd'; step++) {
    for (let p = 0; p < 4; p++) {
      const legal = game.legalActions(p);
      if (!legal.length) continue;
      const a = game.state.phase === 'handEnd' ? legal[0] : bots[p].chooseAction(game.view(p), legal, game.rules);
      game.act(p, a);
      actions.push([p, a]);
      break;
    }
  }
  const saved = JSON.parse(JSON.stringify({ seed, players, cfg, actions }));
  const again = replaySavedGame(engine, saved);
  assert.ok(again, 'replay failed');
  assert.deepEqual(again.state, game.state);
  assert.equal(again.events.length, game.events.length);
});

test('a save that no longer fits the engine is rejected, not half-loaded', () => {
  const saved = { seed: 1, players: undefined, cfg: { minFaan: 1, length: 'east' }, actions: [[2, { type: 'discard', tileId: 999 }]] };
  assert.equal(replaySavedGame(engine, saved), null);
});
