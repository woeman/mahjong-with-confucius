import test from 'node:test';
import assert from 'node:assert/strict';
import { readHand, partialNeeds } from '../../src/ui/read-hand.js';

test('partial sets know what finishes them', () => {
  assert.deepEqual(partialNeeds(['p4', 'p5']), ['p3', 'p6']);
  assert.deepEqual(partialNeeds(['m1', 'm2']), ['m3']);
  assert.deepEqual(partialNeeds(['s7', 's9']), ['s8']);
  assert.deepEqual(partialNeeds(['wE', 'wE']), ['wE']);
});

test('read my hand: sets, almost-sets, pair, loose tiles and a plan', () => {
  const lines = readHand('m1 m2 m3 p4 p5 s7 s9 wE wE dR m9 s2 s2'.split(' '));
  assert.match(lines[0], /1 of 4/);
  assert.match(lines[1], /\[\[p3\]\]\[\[p6\]\]/);
  assert.match(lines.join(' '), /Loose tiles:\*\* \[\[m9\]\]\[\[dR\]\]/);
  assert.match(lines.at(-1), /3 more sets/);
  const withMelds = readHand('m1 m2 m3 s2 s2 p5 p6'.split(' '), [{ type: 'pung', kinds: ['dR', 'dR', 'dR'] }, { type: 'chow', kinds: ['s4', 's5', 's6'] }]);
  assert.match(withMelds[0], /3 of 4/);
});
