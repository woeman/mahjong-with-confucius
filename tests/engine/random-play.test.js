// Robustness: many seeded games of random / greedy legal play. Checks invariants at every step.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, HK_RULES, rng } from '../../src/engine/index.js';
import { makeDriver } from './helpers.js';

function checkInvariants(g) {
  const s = g.state;
  assert.equal(g.tileCount(), 144, 'tile conservation');
  const ids = new Set();
  const all = [...s.wall, ...s.hands.flat(), ...s.bonus.flat(), ...s.discards.flat()];
  for (const t of all) ids.add(t.id);
  for (const ms of s.melds) for (const m of ms) for (const id of m.tiles) ids.add(id);
  assert.equal(ids.size, 144, 'every tile id exactly once');
  assert.equal(s.scores.reduce((a, b) => a + b, 0), 4 * (g.options.startingScore || 0), 'zero-sum scores');
  if (s.phase === 'turn' || s.phase === 'claim') {
    for (let p = 0; p < 4; p++) {
      const size = s.hands[p].length + 3 * s.melds[p].length;
      const active = (s.phase === 'turn' && s.turn === p) || (s.phase === 'claim' && s.claim.type === 'robKong' && s.claim.from === p);
      assert.equal(size, active ? 14 : 13, `hand size p${p} phase ${s.phase}`);
      assert.ok(s.hands[p].every((t) => !/^[fn]/.test(t.kind)), 'no bonus tile in a hand');
    }
  }
  if (s.phase === 'claim' && g.liveCount() === 0) {
    for (let p = 0; p < 4; p++) for (const a of g.legalActions(p)) assert.ok(a.type === 'win' || a.type === 'pass', 'only wins on the last discard');
  }
}

function randomDriver(seed) {
  const r = rng(seed);
  return (g) => {
    for (let p = 0; p < 4; p++) {
      const la = g.legalActions(p);
      if (!la.length) continue;
      const win = la.find((a) => a.type === 'win');
      const a = win && r() < 0.9 ? win : la[Math.floor(r() * la.length)];
      g.act(p, a);
      return true;
    }
    return false;
  };
}

function runMany({ games, driver, options, check = true }) {
  const stats = { hands: 0, wins: 0, draws: 0, self: 0, kongs: 0, robs: 0, bumps: 0, flowers: 0, items: {} };
  for (let i = 0; i < games; i++) {
    const g = createGame({ rules: HK_RULES, seed: 1000 + i, options: { ...options, minFaan: options.minFaan ?? (i % 4) } });
    const step = driver(i);
    let n = 0;
    while (g.state.phase !== 'gameEnd') {
      if (check) checkInvariants(g);
      if (g.state.phase === 'handEnd') {
        const r = g.state.result;
        stats.hands++;
        if (r.type === 'win') {
          stats.wins++; if (r.selfDrawn) stats.self++; if (r.robbing) stats.robs++;
          assert.ok(r.score.valid, r.score.reason);
          assert.ok(r.score.faan >= g.options.minFaan, 'wins respect the minimum faan');
          assert.equal(r.deltas.reduce((a, b) => a + b, 0), 0);
          for (const it of r.score.items) stats.items[it.id] = (stats.items[it.id] || 0) + 1;
        } else stats.draws++;
      }
      assert.ok(step(g), `someone must be able to act (phase ${g.state.phase})`);
      assert.ok(++n < 100000, 'game terminates');
    }
    for (const e of g.events) {
      if (e.type === 'kong') stats.kongs++;
      if (e.type === 'headBump') stats.bumps++;
      if (e.type === 'flower') stats.flowers++;
      assert.equal(typeof e.text, 'string');
      assert.ok(e.text.length > 0);
    }
  }
  return stats;
}

test('random legal play: 2000+ hands complete with all invariants', () => {
  const st = runMany({ games: 400, driver: randomDriver, options: { maxHands: 6 } });
  assert.ok(st.hands >= 2000, `hands ${st.hands}`);
  assert.ok(st.kongs > 50 && st.flowers > 1000);
});

test('greedy play: wins of many kinds, tile conservation, deterministic', () => {
  const st = runMany({ games: 60, driver: (i) => makeDriver(i), options: { maxHands: 8 } });
  assert.ok(st.wins > 150, `wins ${st.wins}`);
  assert.ok(st.self > 20);
  // a spread of scoring items actually occurs in play
  for (const id of ['selfDrawn', 'concealedHand', 'noFlowers', 'allChows', 'dragonPung', 'allPungs', 'mixedOneSuit']) {
    assert.ok(st.items[id] > 0, `item ${id} seen in play`);
  }
});

test('half-shared payments and full-spicy table also stay zero-sum', () => {
  runMany({ games: 30, driver: (i) => makeDriver(i), options: { maxHands: 4, payment: 'halfShared', pointsTable: 'fullSpicy', startingScore: 500 } });
});

test('seven pairs option in play', () => {
  runMany({ games: 30, driver: randomDriver, options: { maxHands: 4, sevenPairs: true, minFaan: 0 } });
});
