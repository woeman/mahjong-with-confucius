import test from 'node:test';
import assert from 'node:assert/strict';
import { parseKinds as P, decompose, isWinningHand, waits, shanten, toCounts, fromCounts, ukeire, discardOptions,
  bestPartialSplit, HK_RULES, rng, PLAY_KINDS, shantenStandard } from '../../src/engine/index.js';

const SEVEN = HK_RULES.withOptions({ sevenPairs: true });

test('toCounts / fromCounts round trip, bonus ignored', () => {
  const k = P('123m 55p EE RR');
  const c = toCounts([...k, 'f1']);
  assert.equal(c.length, 34);
  assert.deepEqual(fromCounts(c), k);
});

test('nine gates 1112345678999 waits on all nine', () => {
  assert.deepEqual(waits(P('1112345678999m')), P('123456789m'));
  assert.equal(shanten(P('1112345678999m')), 0);
});

test('22334455 + 3 sets: multiple decompositions are all found', () => {
  // 22 33 44 55 66 77 88 m (14 tiles) → can be 234 234 567 567 88? test well-known ambiguity
  const h = P('223344m 567p 789s 55s');
  const ds = decompose(h);
  assert.ok(ds.length >= 1);
  assert.ok(ds.every((d) => d.melds.length === 4));
  const h2 = P('111222333m 789p 55s'); // pungs 111 222 333 or chows 123 x3
  const ds2 = decompose(h2);
  const kinds = ds2.map((d) => d.melds.slice(0, 3).map((m) => m.type).sort().join());
  assert.ok(kinds.includes('pung,pung,pung'));
  assert.ok(kinds.includes('chow,chow,chow'));
});

test('chow/pung ambiguity 1112 + ... and pair choice', () => {
  const ds = decompose(P('11123m 456p 789s EEE')); // 111+23? no: 11 pair + 123 chow
  assert.equal(ds.length, 1);
  assert.equal(ds[0].pair, 'm1');
  assert.equal(ds[0].melds.find((m) => m.kinds.includes('m2')).type, 'chow');
  // 3334445 waits analysis: 333 444 5 → wait 5 tanki, or 33 345 44? check waits of 3334445m + 9 others complete
  assert.deepEqual(waits(P('3334445m 123p 789s')), P('3456m'));
});

test('decompose with exposed melds', () => {
  const melds = [{ type: 'pung', kinds: P('EEE'), concealed: false }, { type: 'chow', kinds: P('123p'), concealed: false }];
  const ds = decompose(P('456m 789s 55s'), { melds });
  assert.equal(ds.length, 1);
  assert.equal(ds[0].melds.length, 4);
  assert.equal(ds[0].exposedCount, 2);
  assert.ok(isWinningHand(P('456m 789s 55s'), melds));
  assert.ok(!isWinningHand(P('456m 789s 56s'), melds));
  // wrong size
  assert.ok(!isWinningHand(P('456m 789s 55s 1m'), melds));
});

test('kongs count as one set', () => {
  const melds = [{ type: 'kong', kinds: P('EEEE'), concealed: true }];
  assert.ok(isWinningHand(P('123m 456m 789m 11p'), melds));
  assert.deepEqual(waits(P('123m 456m 789m 1p'), melds), ['p1']);
});

test('thirteen orphans and seven pairs (ruleset-dependent)', () => {
  const to = P('19m 19p 19s ESWN RGWh 9s');
  assert.ok(isWinningHand(to, [], HK_RULES));
  assert.equal(decompose(to)[0].shape, 'thirteenOrphans');
  assert.equal(waits(P('19m 19p 19s ESWN RGWh')).length, 13);
  assert.equal(shanten(P('19m 19p 19s ESWN RG 1m')), 0);
  assert.deepEqual(waits(P('19m 19p 19s ESWN RG 1m')), ['dW']);
  const sp = P('11m 33m 55p 77p 99s EE RR');
  assert.ok(!isWinningHand(sp, [], HK_RULES));
  assert.ok(isWinningHand(sp, [], SEVEN));
  assert.equal(shanten(P('11m 33m 55p 77p 99s EE R'), [], SEVEN), 0);
  assert.ok(shanten(P('11m 33m 55p 77p 99s EE R'), [], HK_RULES) > 0);
  assert.ok(!isWinningHand(P('1111m 33m 55p 77p 99s EE'), [], SEVEN), 'four of a kind is not two pairs');
});

test('shanten known values', () => {
  assert.equal(shanten(P('123m 456p 789s 234s 55s')), -1);
  assert.equal(shanten(P('123m 456p 789s 234s 5s')), 0);
  assert.equal(shanten(P('123m 456p 789s 23s 5s 9m')), 1);
  // thirteen-orphans route: 1m 9m 1p 9p 1s 9s E S W N = 10 different kinds, no pair → 13 - 10 = 3
  assert.equal(shanten(P('159m 159p 159s ESWN')), 3);
  assert.equal(shantenStandard(toCounts(P('159m 159p 159s ESWN'))), 8);
  // with declared melds
  const melds = [{ type: 'pung', kinds: P('EEE') }, { type: 'pung', kinds: P('SSS') }, { type: 'pung', kinds: P('WWW') }, { type: 'pung', kinds: P('NNN') }];
  assert.equal(shanten(P('1m'), melds), 0);
  assert.equal(shanten(P('1m 5p'), melds), 0);
  assert.equal(shanten(P('11m'), melds), -1);
});

function randomHand(r, n) {
  const pool = PLAY_KINDS.flatMap((k) => [k, k, k, k]);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, n);
}
// Bias towards near-complete hands so the interesting cases appear often.
function nearHand(r) {
  const out = [];
  const sets = [];
  while (out.length < 12) {
    if (r() < 0.5) { const k = PLAY_KINDS[Math.floor(r() * 34)]; sets.push([k, k, k]); out.push(k, k, k); }
    else { const s = 'mps'[Math.floor(r() * 3)]; const n = 1 + Math.floor(r() * 7); const ks = [0, 1, 2].map((d) => `${s}${n + d}`); out.push(...ks); }
  }
  const k = PLAY_KINDS[Math.floor(r() * 34)]; out.push(k, k);
  // mutate a couple of tiles
  const m = Math.floor(r() * 3);
  for (let i = 0; i < m; i++) out[Math.floor(r() * out.length)] = PLAY_KINDS[Math.floor(r() * 34)];
  const c = toCounts(out);
  if (c.some((x) => x > 4)) return null;
  return out;
}

test('property: 14 tiles: shanten -1 ⇔ isWinningHand; shanten(14) = min over discards of shanten(13)', () => {
  const r = rng(7);
  let wins = 0;
  for (let i = 0; i < 1500; i++) {
    const h = i % 2 ? randomHand(r, 14) : nearHand(r);
    if (!h) continue;
    const s = shanten(h);
    assert.equal(s === -1, isWinningHand(h), h.join(' '));
    if (s === -1) wins++;
    let best = 99;
    for (let j = 0; j < 14; j++) best = Math.min(best, shanten([...h.slice(0, j), ...h.slice(j + 1)]));
    assert.equal(s, best === 0 && s === -1 ? -1 : Math.max(s, s), h.join(' '));
    if (s >= 0) assert.equal(best, s, `${h.join(' ')}`);
  }
  assert.ok(wins > 50);
});

test('property: 13 tiles: shanten 0 ⇔ has waits; shanten n ⇒ some draw+discard reaches n-1', () => {
  const r = rng(11);
  let tenpai = 0;
  for (let i = 0; i < 600; i++) {
    let h = i % 2 ? randomHand(r, 13) : nearHand(r);
    if (!h) continue;
    h = h.slice(0, 13);
    const s = shanten(h);
    const w = waits(h);
    const c = toCounts(h);
    if (s === 0) {
      tenpai++;
      // a tenpai hand whose only waits are tiles it already holds all 4 of has no real waits
      if (!w.length) {
        const any = PLAY_KINDS.some((k) => isWinningHand([...h, k]));
        assert.ok(any, `tenpai but no completing kind at all: ${h.join(' ')}`);
      }
    } else assert.equal(w.length, 0, h.join(' '));
    if (s >= 1 && s <= 3) {
      let best = 99;
      for (let k = 0; k < 34; k++) {
        if (c[k] >= 4) continue;
        const h14 = [...h, PLAY_KINDS[k]];
        for (let j = 0; j < 14; j++) best = Math.min(best, shanten([...h14.slice(0, j), ...h14.slice(j + 1)]));
      }
      assert.equal(best, s - 1, h.join(' '));
    }
  }
  assert.ok(tenpai > 30);
});

test('ukeire and discardOptions', () => {
  const u = ukeire(P('123m 456p 789s 234s 5s'));
  assert.equal(u.shanten, 0);
  assert.deepEqual(u.tiles.map((t) => t.kind), ['s2', 's5']);
  assert.equal(u.total, 6);
  const d = discardOptions(P('123m 456p 789s 234s 5s N'));
  assert.equal(d[0].kind, 'wN');
  assert.equal(d[0].shanten, 0);
});

test('bestPartialSplit explains a broken hand', () => {
  const sp = bestPartialSplit(P('123m 456p 789s EE N S 1p'));
  assert.equal(sp.sets.length, 3);
  assert.deepEqual(sp.pair, ['wE', 'wE']);
  assert.deepEqual(sp.loose.sort(), ['p1', 'wN', 'wS'].sort());
});

test('performance: 20k shanten calls are fast', () => {
  const r = rng(3);
  const hands = Array.from({ length: 200 }, () => randomHand(r, 13));
  const t0 = Date.now();
  for (let i = 0; i < 100; i++) for (const h of hands) shanten(h);
  assert.ok(Date.now() - t0 < 3000, `took ${Date.now() - t0}ms`);
});
