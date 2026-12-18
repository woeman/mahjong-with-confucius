import test from 'node:test';
import assert from 'node:assert/strict';
import { winDrill, throwDrill, throwFeedback } from '../../src/learn/drills.js';
import { waits, isWinningHand } from '../../src/engine/hand.js';
import { HK_RULES } from '../../src/engine/rules/hk.js';

test('win drills: exactly one option completes the hand', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const d = winDrill(seed);
    assert.equal(d.hand.length, 13);
    assert.equal(d.options.length, 4);
    const w = waits(d.hand, [], HK_RULES);
    assert.deepEqual(d.options.filter((k) => w.includes(k)), [d.answer]);
    assert.ok(isWinningHand([...d.hand, d.answer], [], HK_RULES));
  }
});

test('throw drills: a small set of good throws, with feedback', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const d = throwDrill(seed);
    assert.equal(d.hand.length, 14);
    assert.ok(d.good.length >= 1 && d.good.length <= 3);
    assert.ok(d.good.includes(d.ranked[0].kind));
    const bad = d.ranked.find((r) => !d.good.includes(r.kind));
    assert.ok(bad);
    assert.match(throwFeedback(d, bad.kind), /better/);
  }
});
