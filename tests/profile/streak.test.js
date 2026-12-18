import test from 'node:test';
import assert from 'node:assert/strict';
import { nextStreak, currentStreak } from '../../src/profile/streak.js';
import { gameTips } from '../../src/ui/game-tips.js';
import { nameDrill } from '../../src/learn/drills.js';

test('streak grows on consecutive days, resets after a gap', () => {
  let s = nextStreak(null, 100);
  assert.deepEqual(s, { day: 100, count: 1, best: 1 });
  s = nextStreak(s, 100); assert.equal(s.count, 1);
  s = nextStreak(s, 101); s = nextStreak(s, 102); assert.equal(s.count, 3);
  assert.equal(currentStreak(s, 103), 3);
  assert.equal(currentStreak(s, 104), 0);
  s = nextStreak(s, 105); assert.deepEqual(s, { day: 105, count: 1, best: 3 });
});

test('game tips: missed wins first, at most three, always something', () => {
  const m = [{ missedWin: true }, ...Array(4).fill({ chosen: { type: 'discard' }, best: { type: 'discard' } }), { claim: {}, chosen: { type: 'pass' } }, { claim: {}, chosen: { type: 'pass' } }];
  const t = gameTips(m, { hands: 4, won: 0, dealtIn: 2 });
  assert.equal(t.length, 3);
  assert.match(t[0].text, /missed/);
  assert.equal(gameTips([], { hands: 4, won: 1, dealtIn: 0 }).length, 1);
});

test('name drill: four different options including the answer', () => {
  for (let i = 0; i < 50; i++) {
    const d = nameDrill(i);
    assert.equal(new Set(d.options).size, 4);
    assert.ok(d.options.includes(d.answer));
  }
});
