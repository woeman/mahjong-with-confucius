// Plays Lesson 13's scripted hand move by move through the real engine (createGame with a preset wall).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SECOND_GAME as g } from '../../src/learn/scripts/second-game.js';
import * as E from '../../src/engine/index.js';

test('Lesson 13 script runs move-by-move through the real engine', () => {
  const game = E.createGame({ rules: E.HK_RULES, seed: 1, players: g.players.map((p) => ({ name: p.name, kind: p.kind })), options: { ...g.options, presetWall: g.wallOrder() } });
  const s = game.state;
  const kinds = (q) => s.hands[q].map((t) => t.kind).sort().join(' ');
  for (let q = 0; q < 4; q++) assert.equal(kinds(q), [...g.hands[q]].sort().join(' '), `seat ${q} dealt as scripted`);
  const human = (phase) => game.legalActions(0).map((a) => a.type + (a.kinds ? a.kinds.join('') : ''));
  const passOthers = (except) => {
    if (s.phase !== 'claim') return;
    for (const q of [...s.claim.eligible]) if (q !== except && !s.claim.responses[q]) {
      // the human must never be offered a claim the script doesn't mention
      if (q === 0) assert.deepEqual(human(), ['pass'], `unexpected claim offered to you on ${s.claim.tile?.kind}`);
      game.act(q, { type: 'pass' });
    }
  };
  for (const [i, m] of g.moves.entries()) {
    const at = `move ${i} (${m.type} ${m.kind || m.kinds?.join('') || ''} by seat ${m.seat})`;
    if (m.type === 'draw') {
      passOthers(-1);
      assert.equal(s.phase, 'turn', at); assert.equal(s.turn, m.seat, at); assert.equal(s.drawn?.kind, m.kind, at);
      continue;
    }
    if (m.type === 'discard') {
      passOthers(-1);
      assert.equal(s.phase, 'turn', at); assert.equal(s.turn, m.seat, at);
      assert.ok(!game.legalActions(m.seat).some((a) => a.type === 'win'), `${at}: seat could already win`);
      const a = game.legalActions(m.seat).find((x) => x.type === 'discard' && x.kind === m.kind);
      assert.ok(a, `${at}: not legal`);
      game.act(m.seat, a);
      continue;
    }
    if (['pung', 'chow', 'kong'].includes(m.type)) {
      assert.equal(s.phase, 'claim', at);
      const a = game.legalActions(m.seat).find((x) => x.type === m.type && (!m.kinds || x.kinds?.join() === m.kinds.join()));
      assert.ok(a, `${at}: not offered (${JSON.stringify(game.legalActions(m.seat))})`);
      game.act(m.seat, a);
      passOthers(m.seat);
      continue;
    }
    if (m.type === 'win') {
      assert.equal(s.phase, 'claim', at);
      const a = game.legalActions(m.seat).find((x) => x.type === 'win');
      assert.ok(a, `${at}: win not legal — ${game.whyCannotWin?.(m.seat)}`);
      game.act(m.seat, a);
      passOthers(m.seat);
    }
  }
  assert.ok(s.phase === 'handEnd' || s.phase === 'gameEnd', `hand ended (${s.phase})`);
  assert.equal(s.result.winner, 2);
  assert.equal(s.result.from, 0);
  assert.equal(s.result.selfDrawn, false);
  const pay = -s.result.deltas[0];
  assert.ok(pay > 0 && s.result.deltas[1] === 0 && s.result.deltas[3] === 0 && s.result.deltas[2] === pay, JSON.stringify(s.result.deltas));
  console.log('faan', s.result.score.faan, 'deltas', s.result.deltas, s.result.score.items.map((x) => x.name || x.id));
});
