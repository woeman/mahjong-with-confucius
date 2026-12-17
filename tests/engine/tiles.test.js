import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTileSet, parseKinds, PLAY_KINDS, BONUS_KINDS, countKinds, describe } from '../../src/engine/index.js';

test('full tile set: 144 tiles, 4 of each playing kind, 1 of each bonus', () => {
  const tiles = buildTileSet();
  assert.equal(tiles.length, 144);
  assert.deepEqual(tiles.map((t) => t.id), [...Array(144).keys()]);
  const c = countKinds(tiles);
  for (const k of PLAY_KINDS) assert.equal(c[k], 4, k);
  for (const k of BONUS_KINDS) assert.equal(c[k], 1, k);
  assert.equal(PLAY_KINDS.length, 34);
});

test('parseKinds shorthand', () => {
  assert.deepEqual(parseKinds('123m 45p EE RGWh f1'), ['m1', 'm2', 'm3', 'p4', 'p5', 'wE', 'wE', 'dR', 'dG', 'dW', 'f1']);
  assert.deepEqual(parseKinds('m1 s9 wN'), ['m1', 's9', 'wN']);
  assert.throws(() => parseKinds('12x'));
});

test('describe gives Chinese names', () => {
  assert.equal(describe('m5').zh, '五萬');
  assert.equal(describe('dG').zh, '發');
  assert.equal(describe('f1').zh, '梅');
});
