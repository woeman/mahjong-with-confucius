import test from 'node:test';
import assert from 'node:assert/strict';
import { MILESTONES, earnMilestone } from '../../src/profile/milestones.js';

function fakeStore() {
  let p = {};
  return { get: () => p, update(fn) { p = fn(p) || p; } };
}

test('a milestone is new only the first time', () => {
  const s = fakeStore();
  assert.equal(earnMilestone(s, 'pung')?.id, 'pung');
  assert.equal(earnMilestone(s, 'pung'), null);
  assert.ok(s.get().milestones.pung);
});

test('unknown milestones are ignored', () => {
  assert.equal(earnMilestone(fakeStore(), 'nope'), null);
});

test('milestone ids and seals are unique', () => {
  assert.equal(new Set(MILESTONES.map((m) => m.id)).size, MILESTONES.length);
  assert.equal(new Set(MILESTONES.map((m) => m.seal)).size, MILESTONES.length);
});
