import test from 'node:test';
import assert from 'node:assert/strict';
import { HK_RULES, HK_SCORING_ITEMS, scoreHand, analyseHand, parseKinds as P, isWinningHand, POINTS_TABLES } from '../../src/engine/index.js';

const R13 = HK_RULES.withOptions({ maxFaan: 13 });
const base = { seatWind: 'wE', roundWind: 'wE', seat: 0, bonus: [] };
const ids = (s) => s.items.map((x) => x.id);
const score = (concealed, extra = {}, rules = R13) => scoreHand({ ...base, concealed, ...extra }, rules);
const pung = (k, concealed = false) => ({ type: 'pung', kinds: [k, k, k], concealed });
const kong = (k, concealed = false) => ({ type: 'kong', kinds: [k, k, k, k], concealed });
const chow = (s) => ({ type: 'chow', kinds: P(s), concealed: false });

test('every scoring item has metadata and its example scores that item', () => {
  const seen = new Set();
  for (const it of HK_SCORING_ITEMS) {
    assert.ok(!seen.has(it.id), `duplicate id ${it.id}`); seen.add(it.id);
    for (const f of ['id', 'name', 'zh', 'definition', 'explain', 'example', 'exampleInput']) assert.ok(it[f] !== undefined && it[f] !== '', `${it.id}.${f}`);
    assert.equal(typeof it.faan, 'number');
    assert.match(it.zh, /[一-鿿]/, `${it.id} has Chinese name`);
    const rules = R13.withOptions(it.exampleOptions || {});
    const s = scoreHand(it.exampleInput, rules);
    assert.ok(s.valid, `${it.id} example valid: ${s.reason}`);
    if (it.limit) assert.equal(s.items[0].id, it.id, `${it.id} limit example is the scored limit`);
    else assert.ok(ids(s).includes(it.id), `${it.id} example scores it: ${s.summary}`);
    if (!it.bonusWin && !it.exampleInput.bonusWin) {
      const melds = it.exampleInput.melds || [];
      assert.ok(isWinningHand(P(it.exampleInput.concealed), melds, rules), `${it.id} example is a complete hand`);
    }
  }
  // the default-ruleset list hides optional items that are off
  assert.ok(!HK_RULES.scoringItems.some((x) => x.id === 'sevenPairs'));
  assert.ok(HK_RULES.withOptions({ sevenPairs: true }).scoringItems.some((x) => x.id === 'sevenPairs'));
});

test('chicken hand: 0 faan, only when nothing else applies', () => {
  const s = score('456p 789s 111s 55s', { melds: [chow('123m')], bonus: ['f2'] });
  assert.deepEqual(ids(s), ['chicken']);
  assert.equal(s.faan, 0);
  assert.equal(s.meetsMinimum, false);
  assert.equal(scoreHand({ ...base, concealed: '456p 789s 111s 55s', melds: [chow('123m')], bonus: ['f2'] }, HK_RULES.withOptions({ minFaan: 0 })).meetsMinimum, true);
});

test('self-drawn: positive and negative', () => {
  assert.ok(ids(score('123m 456m 789p 234s 55s', { selfDrawn: true })).includes('selfDrawn'));
  assert.ok(!ids(score('123m 456m 789p 234s 55s')).includes('selfDrawn'));
});

test('concealed hand: concealed kong allowed, exposed meld breaks it', () => {
  assert.ok(ids(score('123m 456m 789p 55s', { melds: [kong('s2', true)] })).includes('concealedHand'));
  assert.ok(!ids(score('123m 456m 789p 55s', { melds: [kong('s2', false)] })).includes('concealedHand'));
  assert.ok(!ids(score('456m 789p 234s 55s', { melds: [chow('123m')] })).includes('concealedHand'));
});

test('all chows / all pungs', () => {
  assert.ok(ids(score('123m 456m 789p 234s 55s')).includes('allChows'));
  assert.ok(!ids(score('123m 456m 789p 222s 55s')).includes('allChows'));
  const ap = score('999p 555s SSS RR', { melds: [pung('m2')] });
  assert.ok(ids(ap).includes('allPungs'));
  assert.ok(!ids(score('999p 555s 123s RR', { melds: [pung('m2')] })).includes('allPungs'));
  // kongs count as pungs
  assert.ok(ids(score('999p 555s SSS RR', { melds: [kong('m2')] })).includes('allPungs'));
});

test('mixed one suit vs all one suit are exclusive', () => {
  const mixed = score('123m 456m 789m 222m SS');
  assert.ok(ids(mixed).includes('mixedOneSuit'));
  assert.ok(!ids(mixed).includes('allOneSuit'));
  const pure = score('123p 345p 567p 789p 99p');
  assert.ok(ids(pure).includes('allOneSuit'));
  assert.ok(!ids(pure).includes('mixedOneSuit'));
  assert.ok(!ids(score('123m 456m 789p 222m SS')).includes('mixedOneSuit'));
  // melds count too
  assert.ok(!ids(score('123m 456m 789m SS', { melds: [pung('p2')] })).includes('mixedOneSuit'));
});

test('dragon pungs, seat wind, prevailing wind, double wind', () => {
  const d = score('123m 456p RRR GGG 55s');
  assert.equal(d.items.filter((x) => x.id === 'dragonPung').length, 2);
  assert.ok(!ids(score('123m 456p 789s 123s RR')).includes('dragonPung'), 'a dragon pair is not a pung');
  const sw = score('123m 456p 789s SSS 55s', { seatWind: 'wS', seat: 1 });
  assert.ok(ids(sw).includes('seatWind'));
  assert.ok(!ids(sw).includes('roundWind'));
  const rw = score('123m 456p 789s EEE 55s', { seatWind: 'wS', seat: 1 });
  assert.ok(ids(rw).includes('roundWind'));
  assert.ok(!ids(rw).includes('seatWind'));
  const dbl = score('123m 456p 789s EEE 55s');
  assert.ok(ids(dbl).includes('roundWind') && ids(dbl).includes('seatWind'), 'East player in East round: double wind');
  assert.ok(!ids(score('123m 456p 789s WWW 55s')).some((x) => x === 'seatWind' || x === 'roundWind'), 'West is nobody\'s wind here');
});

test('small/great three dragons replace dragon pungs', () => {
  const small = score('RRR GGG WhWh 123m 456m');
  assert.ok(ids(small).includes('smallThreeDragons'));
  assert.ok(!ids(small).includes('dragonPung'));
  assert.equal(small.items.find((x) => x.id === 'smallThreeDragons').faan, 5);
  const great = score('RRR GGG WhWhWh 123m 55p');
  assert.deepEqual(ids(great).filter((x) => /Dragon|dragon/.test(x)), ['greatThreeDragons']);
  assert.equal(great.items.find((x) => x.id === 'greatThreeDragons').faan, 8);
  assert.ok(!ids(score('RRR GGG 789p 123m 55p')).includes('smallThreeDragons'));
});

test('small four winds (6) and great four winds (limit)', () => {
  const small = score('EEE SSS WWW NN 123m');
  assert.ok(ids(small).includes('smallFourWinds'));
  assert.ok(!ids(small).includes('seatWind') && !ids(small).includes('roundWind'));
  assert.ok(!ids(score('EEE SSS 123p NN 123m')).includes('smallFourWinds'));
  const great = score('EEE SSS WWW NNN 55m');
  assert.deepEqual(ids(great), ['greatFourWinds']);
  assert.equal(great.faan, 13);
  assert.ok(great.limit);
});

test('flowers: none, own flower/season, set of four', () => {
  const h = '123m 456m 789p 234s 55s';
  assert.ok(ids(score(h)).includes('noFlowers'));
  assert.ok(!ids(score(h, { bonus: ['f3'] })).includes('noFlowers'));
  assert.ok(!ids(score(h, { bonus: ['f3'] })).includes('ownFlower'), 'Chrysanthemum is West\'s flower');
  assert.ok(ids(score(h, { bonus: ['f3'], seat: 2, seatWind: 'wW' })).includes('ownFlower'));
  const both = score(h, { bonus: ['f1', 'n1'] });
  assert.ok(ids(both).includes('ownFlower') && ids(both).includes('ownSeason'));
  const set = score(h, { bonus: ['f1', 'f2', 'f3', 'f4'] });
  assert.ok(ids(set).includes('flowerSet'));
  assert.ok(!ids(set).includes('ownFlower'), 'set of flowers replaces own flower');
  assert.equal(set.items.find((x) => x.id === 'flowerSet').faan, 2);
  const seven = score(h, { bonus: ['f1', 'f2', 'f3', 'f4', 'n1', 'n2', 'n3'] });
  assert.equal(seven.items.filter((x) => x.id === 'flowerSet').length, 1);
  assert.ok(ids(seven).includes('ownSeason'));
});

test('eight flowers instant win', () => {
  const s = scoreHand({ ...base, concealed: '139m 258p 47s ESN RG', selfDrawn: true, bonusWin: true,
    bonus: ['f1', 'f2', 'f3', 'f4', 'n1', 'n2', 'n3', 'n4'] }, HK_RULES);
  assert.ok(s.valid);
  assert.deepEqual(ids(s), ['eightFlowers']);
  assert.equal(s.faan, 10);
  assert.equal(s.limit, true);
  const off = scoreHand({ ...base, concealed: '139m 258p 47s ESN RG', selfDrawn: true, bonusWin: true,
    bonus: ['f1', 'f2', 'f3', 'f4', 'n1', 'n2', 'n3', 'n4'] }, HK_RULES.withOptions({ eightFlowersWin: false }));
  assert.equal(off.valid, false);
});

test('win conditions: last tile, replacement, kong on kong, robbing', () => {
  const h = '123m 456m 789p 234s 55s';
  assert.ok(ids(score(h, { lastTile: true })).includes('lastTile'));
  assert.ok(!ids(score(h)).includes('lastTile'));
  const kr = score('123m 456p 789s 55s', { selfDrawn: true, kongReplacement: true, melds: [kong('s2', true)] });
  assert.ok(ids(kr).includes('kongReplacement') && ids(kr).includes('selfDrawn'));
  const fr = score(h, { selfDrawn: true, flowerReplacement: true, bonus: ['f2'] });
  assert.ok(ids(fr).includes('kongReplacement'));
  assert.ok(!ids(scoreHand({ ...base, concealed: h, selfDrawn: true, flowerReplacement: true, bonus: ['f2'] }, R13.withOptions({ flowerReplacementWin: false }))).includes('kongReplacement'));
  const kk = score('456p 789s 55s', { selfDrawn: true, kongReplacement: true, kongOnKong: true, melds: [kong('s2', true), kong('m3', true)] });
  assert.ok(ids(kk).includes('doubleKong'));
  assert.ok(!ids(kk).includes('kongReplacement'));
  assert.equal(kk.items.find((x) => x.id === 'doubleKong').faan, 8);
  assert.ok(ids(score(h, { robbingKong: true })).includes('robbingKong'));
  assert.ok(!ids(score(h)).includes('robbingKong'));
});

test('mixed orphans implies all pungs', () => {
  const s = score('999p SSS NNN 99s', { melds: [pung('m1')] });
  assert.ok(ids(s).includes('mixedOrphans') && ids(s).includes('allPungs'));
  assert.ok(!ids(score('999p SSS NNN 88s', { melds: [pung('m1')] })).includes('mixedOrphans'));
});

test('limit hands: all honours, all terminals, four concealed pungs, nine gates, four kongs, 13 orphans, heavenly, earthly', () => {
  assert.deepEqual(ids(score('EEE SSS NNN GGG RR')), ['allHonours']);
  assert.ok(!ids(score('EEE SSS NNN GGG 11m')).includes('allHonours'));
  assert.deepEqual(ids(score('111m 999m 111p 999s 11s')).slice(0, 1), ['allTerminals']);
  assert.ok(!ids(score('111m 999m 111p 999s 22s')).includes('allTerminals'));
  // four concealed pungs: self-drawn yes; discard that completes a pung no; discard that completes the pair yes
  assert.deepEqual(ids(score('111m 333p 555s 777s EE', { selfDrawn: true, winTile: 's7' })), ['fourConcealedPungs']);
  assert.ok(!ids(score('111m 333p 555s 777s EE', { winTile: 's7' })).includes('fourConcealedPungs'));
  assert.deepEqual(ids(score('111m 333p 555s 777s EE', { winTile: 'wE' })), ['fourConcealedPungs']);
  assert.ok(!ids(score('333p 555s 777s EE', { selfDrawn: true, melds: [pung('m1')] })).includes('fourConcealedPungs'));
  assert.deepEqual(ids(score('333p 555s 777s EE', { selfDrawn: true, melds: [kong('m1', true)] })), ['fourConcealedPungs']);
  // nine gates: any 9-wait; must be concealed
  for (const w of '123456789') {
    const s = score(`1112345678999m ${w}m`, { winTile: `m${w}` });
    assert.equal(s.items[0].id, 'nineGates', `wait ${w}`);
  }
  assert.ok(!ids(score('1112345678999m 5m', { winTile: 'm9' })).includes('nineGates'), 'win tile must be the extra tile');
  assert.ok(!ids(score('1123345678999m 5m', { winTile: 'm5' })).includes('nineGates'));
  const fk = score('EE', { melds: [kong('m2'), kong('p5'), kong('s7'), kong('dG')], selfDrawn: true });
  assert.deepEqual(ids(fk), ['fourKongs']);
  assert.ok(!ids(score('EE 222m', { melds: [kong('p5'), kong('s7'), kong('dG')] })).includes('fourKongs'));
  assert.deepEqual(ids(score('19m 19p 19s ESWN RGWh Wh')), ['thirteenOrphans']);
  assert.equal(score('19m 19p 19s ESWN RGWh 2m').valid, false);
  assert.deepEqual(ids(score('123m 456p 789s 234s 55s', { heavenly: true, selfDrawn: true })), ['heavenly']);
  assert.deepEqual(ids(score('123m 456p 789s 234s 55s', { earthly: true, seat: 1, seatWind: 'wS' })), ['earthly']);
});

test('only the highest limit hand counts; nothing else is added', () => {
  const s = score('EEE SSS WWW NNN RR', { selfDrawn: true }); // great four winds + all honours
  assert.deepEqual(ids(s), ['greatFourWinds']);
  assert.ok(s.alsoQualifies.includes('allHonours'));
  assert.equal(s.faan, 13);
});

test('seven pairs only when enabled; scores 4 and is not "concealed hand"', () => {
  assert.equal(score('11m 33m 55p 77p 99s EE RR').valid, false);
  const R = R13.withOptions({ sevenPairs: true });
  const s = scoreHand({ ...base, concealed: '11m 33m 55p 77p 99s EE RR' }, R);
  assert.ok(ids(s).includes('sevenPairs'));
  assert.ok(!ids(s).includes('concealedHand'));
  assert.equal(s.items.find((x) => x.id === 'sevenPairs').faan, 4);
  const pure = scoreHand({ ...base, concealed: '11p 22p 44p 55p 66p 88p 99p' }, R);
  assert.ok(ids(pure).includes('allOneSuit'));
  // a hand that is both seven pairs and standard picks the better decomposition
  const both = scoreHand({ ...base, concealed: '112233m 445566p 77s' }, R);
  assert.ok(both.valid);
});

test('highest-scoring decomposition is chosen', () => {
  // 111222333m: three pungs or three chows. With 777p pung and pair, pungs give all pungs.
  const s = score('111222333m 777p 99s', { selfDrawn: true });
  assert.ok(s.items[0].id === 'fourConcealedPungs');
  const d = score('111222333m 777p 99s', { winTile: 'p7' }); // discard completed 777p pung
  // all pungs (3) beats all chows? chows impossible with 777p; pungs: allPungs 3 + concealed 1 + nf 1
  assert.ok(ids(d).includes('allPungs'));
});

test('limit cap: default 10, 13 option, 8 option', () => {
  const h = { ...base, concealed: '123p 345p 567p 789p 99p', selfDrawn: true, bonus: [] };
  // all one suit 7 + all chows 1 + concealed 1 + self-drawn 1 + no flowers 1 = 11
  const s10 = scoreHand(h, HK_RULES);
  assert.equal(s10.rawFaan, 11);
  assert.equal(s10.faan, 10);
  assert.equal(s10.limit, true);
  assert.equal(scoreHand(h, R13).faan, 11);
  assert.equal(scoreHand(h, R13).limit, false);
  assert.equal(scoreHand(h, HK_RULES.withOptions({ maxFaan: 8 })).faan, 8);
});

test('points tables and payments', () => {
  assert.deepEqual(POINTS_TABLES.halfSpicy, [1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128, 192, 256, 384]);
  const R = HK_RULES;
  assert.equal(R.basePoints(3), 8);
  assert.equal(R.basePoints(5), 24);
  assert.equal(R.basePoints(10), 128);
  assert.equal(R.basePoints(12), 128, 'capped at the 10-faan limit');
  assert.equal(R13.basePoints(13), 384);
  assert.equal(HK_RULES.withOptions({ pointsTable: 'fullSpicy' }).basePoints(5), 32);
  assert.equal(HK_RULES.withOptions({ pointsTable: [1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89] }).basePoints(4), 5);
  // discarder pays all (default)
  assert.deepEqual(R.payments(3, { selfDrawn: false }), { fromDiscarder: 8, fromEach: 0, total: 8, base: 8 });
  // self-drawn: each pays half
  assert.deepEqual(R.payments(3, { selfDrawn: true }), { fromDiscarder: 0, fromEach: 4, total: 12, base: 8 });
  // half-shared
  assert.deepEqual(HK_RULES.withOptions({ payment: 'halfShared' }).payments(3, { selfDrawn: false }), { fromDiscarder: 4, fromEach: 2, total: 8, base: 8 });
  const s = score('123m 456m 789p 234s 55s', {}, HK_RULES);
  assert.equal(s.faan, 3);
  assert.equal(s.basePoints, 8);
  assert.deepEqual(s.payments, { fromDiscarder: 8, fromEach: 0, total: 8 });
  assert.match(s.summary, /= 3 faan/);
});

test('every item carries beginner explain text in results', () => {
  const s = score('123m 456p 789s RRR 55s', { selfDrawn: true, bonus: ['f1'] });
  for (const it of s.items) { assert.ok(it.explain.length > 20); assert.ok(it.zh); }
});

test('invalid hands give helpful reasons', () => {
  assert.match(scoreHand({ concealed: '123m 456p 789s 55s' }).reason, /You have 11 tiles; a winning hand needs 14/);
  assert.equal(scoreHand({ concealed: '123m 456p 789s 55s', melds: [kong('wE')] }).valid, true);
  assert.match(scoreHand({ concealed: '123m 456p 789s 5s', melds: [kong('wE')] }).reason, /15 here/);
  assert.match(scoreHand({ concealed: '11111m 456p 789s 555s' }).reason, /only 4 of each/);
  assert.match(scoreHand({ concealed: '123m 456p 789s EE N S 1p' }).reason, /cannot be split/);
  assert.match(scoreHand({ concealed: '123m 456p 789s 55s', melds: [{ type: 'chow', kinds: P('135m') }] }).reason, /not a valid chow/);
});

test('analyseHand: reasons, closest split, near misses', () => {
  const a = analyseHand({ concealed: '123m 456p 789s EE N S 1p' });
  assert.equal(a.valid, false);
  assert.match(a.reason, /closest split/);
  assert.equal(a.shanten, 1);
  const b = analyseHand({ concealed: '123m 456p 789s 23s 5s' });
  assert.match(b.reason, /You have 12 tiles/);
  const c = analyseHand({ concealed: '123m 456p 789s 234s 5s' });
  assert.match(c.reason, /You have 13 tiles; a winning hand needs 14/);
  assert.match(c.reason, /waiting for 2 Bamboo, 5 Bamboo/);
  const d = analyseHand({ concealed: '123m 456p 789s 234s RR', winTile: 'dR' });
  assert.equal(d.valid, true);
  assert.ok(d.nearMisses.some((t) => /pair of Red Dragon were a pung/.test(t)));
  assert.ok(d.nearMisses.some((t) => /Self-drawn/.test(t)));
  const e = analyseHand({ concealed: '123m 456m 789m 22m 345p', winTile: 'p5' });
  assert.ok(e.nearMisses.some((t) => /Only 3 tiles of Dots/.test(t)), e.nearMisses.join('|'));
  const f = analyseHand({ concealed: '123m 456m 789p 222s 55s', winTile: 's5', melds: [] });
  assert.ok(f.nearMisses.some((t) => /All chows/.test(t)));
});
