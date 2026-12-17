import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RANKS, TOP_RANK, applyGameResult, pointsFor, rankName, rankInfo, rankProgress, basePoints } from '../../src/profile/rank.js';
import { createStore, defaultProfile, normalize, STORAGE_KEY } from '../../src/profile/store.js';

const at = (index, points = 0) => ({ ...defaultProfile(), rank: { index, points, peak: index } });

test('ladder: 10 kyu then 10 dan, names with Chinese', () => {
  assert.equal(RANKS.length, 20);
  assert.equal(RANKS[0].zh, '十級');
  assert.equal(RANKS[9].zh, '一級');
  assert.equal(RANKS[10].zh, '初段');
  assert.equal(RANKS[11].zh, '二段');
  assert.equal(RANKS[TOP_RANK].zh, '十段');
  assert.equal(rankName(10), '初段 Shodan');
  assert.equal(rankName(10, { long: true }), '初段 Shodan (1st Dan)');
  assert.equal(rankName(0), '十級 10 Kyu');
  assert.equal(RANKS[TOP_RANK].target, null);
  for (const r of RANKS.slice(0, -1)) assert.ok(r.target > 0);
});

test('points: placement, difficulty and length scale', () => {
  assert.equal(pointsFor({ placement: 1, difficulty: 'normal', length: 'east' }, 0), 60);
  assert.equal(pointsFor({ placement: 1, difficulty: 'easy', length: 'east' }, 0), 30);
  assert.equal(pointsFor({ placement: 1, difficulty: 'hard', length: 'east' }, 0), 90);
  assert.equal(pointsFor({ placement: 1, difficulty: 'normal', length: 'full' }, 0), 120);
  assert.equal(pointsFor({ placement: 2, difficulty: 'normal' }, 0), 30);
  // mixed table: average multiplier of the three opponents
  assert.equal(pointsFor({ placement: 1, difficulty: ['easy', 'normal', 'hard'] }, 0), 60);
  // easy games give less than normal ones
  assert.ok(pointsFor({ placement: 1, difficulty: 'easy' }, 12) < pointsFor({ placement: 1, difficulty: 'normal' }, 12));
  assert.throws(() => pointsFor({ placement: 5 }, 0));
});

test('kyu: 4th place costs nothing; points never below zero', () => {
  assert.equal(basePoints(4, 3), 0);
  const { profile, demoted, change } = applyGameResult(at(5, 10), { placement: 4, difficulty: 'hard' });
  assert.equal(demoted, false);
  assert.equal(profile.rank.index, 5);
  assert.equal(profile.rank.points, 10);
  assert.equal(change.delta, 0);
});

test('promotion resets to the new rank start', () => {
  const { profile, promoted, change } = applyGameResult(at(0, 0), { placement: 1, difficulty: 'normal' });
  assert.equal(promoted, true);
  assert.equal(profile.rank.index, 1);
  assert.equal(profile.rank.points, 0);
  assert.equal(change.after.index, 1);
  assert.equal(profile.rank.peak, 1);
});

test('1 kyu → shodan starts at half the shodan target', () => {
  const { profile, promoted } = applyGameResult(at(9, 90), { placement: 1, difficulty: 'normal' });
  assert.equal(promoted, true);
  assert.equal(profile.rank.index, 10);
  assert.equal(profile.rank.points, 200);
});

test('dan: 4th place loses points and can demote below zero', () => {
  const r1 = applyGameResult(at(12, 100), { placement: 4, difficulty: 'normal' });
  assert.equal(r1.change.delta, -50); // 三段: 20 + 10*3
  assert.equal(r1.profile.rank.points, 50);
  assert.equal(r1.demoted, false);
  const r2 = applyGameResult(at(12, 10), { placement: 4, difficulty: 'normal' });
  assert.equal(r2.demoted, true);
  assert.equal(r2.profile.rank.index, 11);
  assert.equal(r2.profile.rank.points, rankInfo(11).start);
  assert.equal(r2.profile.rank.peak, 12, 'peak remembers the best rank');
  // shodan can drop to 1 kyu
  const r3 = applyGameResult(at(10, 5), { placement: 4 });
  assert.equal(r3.profile.rank.index, 9);
  assert.equal(r3.demoted, true);
});

test('losing to easy bots hurts more than to hard ones', () => {
  const easy = pointsFor({ placement: 4, difficulty: 'easy' }, 14);
  const hard = pointsFor({ placement: 4, difficulty: 'hard' }, 14);
  assert.ok(easy < hard && hard < 0);
});

test('top rank never promotes; history and stats update; input not mutated', () => {
  const p = at(TOP_RANK, 1700);
  const frozen = JSON.stringify(p);
  const { profile, promoted } = applyGameResult(p, { placement: 1, difficulty: 'hard', length: 'full', score: 800 });
  assert.equal(promoted, false);
  assert.equal(profile.rank.index, TOP_RANK);
  assert.equal(profile.rank.points, 1880);
  assert.equal(profile.history.length, 1);
  assert.equal(profile.history[0].score, 800);
  assert.equal(profile.stats.games, 1);
  assert.deepEqual(profile.stats.placements, [1, 0, 0, 0]);
  assert.equal(JSON.stringify(p), frozen);
  assert.equal(rankProgress(profile.rank), 1);
});

test('works with an empty / missing profile', () => {
  const { profile } = applyGameResult(undefined, { placement: 2 });
  assert.equal(profile.rank.index, 1);
});

test('store: load/save round trip, normalize, broken storage', () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  const s = createStore(storage);
  assert.equal(s.load().name, 'Player');
  s.update((p) => { p.name = 'Will'; return p; });
  assert.equal(JSON.parse(mem.get(STORAGE_KEY)).name, 'Will');
  assert.equal(createStore(storage).load().name, 'Will');
  s.setSetting('tileLabels', false);
  assert.equal(createStore(storage).load().settings.tileLabels, false);
  s.markLesson('l01', { done: true });
  s.resetProgress();
  const after = createStore(storage).load();
  assert.equal(after.name, 'Will');
  assert.deepEqual(after.lessons, {});
  assert.equal(after.settings.tileLabels, false);

  const broken = { getItem() { throw new Error('nope'); }, setItem() { throw new Error('nope'); }, removeItem() { throw new Error('nope'); } };
  const b = createStore(broken);
  assert.equal(b.load().rank.index, 0);
  b.update((p) => { p.name = 'X'; return p; });
  assert.equal(b.load().name, 'X');

  mem.set(STORAGE_KEY, '{not json');
  assert.equal(createStore(storage).load().name, 'Player');
  assert.equal(normalize({ settings: { sound: false } }).settings.tileLabels, true);
});
