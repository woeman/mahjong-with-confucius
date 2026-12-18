import test from 'node:test';
import assert from 'node:assert/strict';
import { levelUpSuggestion, answerLevelUp } from '../../src/profile/levelup.js';

const g = (placement, difficulty = ['easy', 'easy', 'easy']) => ({ placement, difficulty });
const prof = (extra = {}) => ({ settings: { difficulty: 'easy', minFaan: 1 }, history: [], stats: { games: 0 }, ...extra });

test('no suggestion for a new player', () => assert.equal(levelUpSuggestion(prof()), null));

test('three good games on Easy suggest Normal; "not yet" waits three games', () => {
  let p = prof({ history: [g(1), g(2), g(2)], stats: { games: 3 } });
  const s = levelUpSuggestion(p);
  assert.equal(s.id, 'diff-normal');
  assert.deepEqual(s.apply, { setting: 'difficulty', value: 'normal' });
  const store = { update(fn) { p = fn(p) || p; } };
  answerLevelUp(store, s.id, false);
  assert.equal(levelUpSuggestion(p), null);
  p.stats.games = 6;
  assert.equal(levelUpSuggestion(p)?.id, 'diff-normal');
  answerLevelUp(store, s.id, true);
  p.stats.games = 20;
  assert.equal(levelUpSuggestion(p), null);
});

test('poor results do not suggest harder opponents', () => {
  assert.equal(levelUpSuggestion(prof({ history: [g(3), g(4), g(2)], stats: { games: 3 } })), null);
});

test('enough wins and a 3 faan hand suggest the Hong Kong minimum', () => {
  const s = levelUpSuggestion(prof({ settings: { difficulty: 'hard', minFaan: 1 }, stats: { games: 5, handsWon: 9, bestFaan: 4 } }));
  assert.equal(s.id, 'faan3');
});
