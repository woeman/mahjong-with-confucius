import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, HK_RULES } from '../../src/engine/index.js';
import { rig, discardKind, passAll, makeDriver, playToEnd } from './helpers.js';

const players = ['Ann', 'Bob', 'Cat', 'Dan'].map((name, i) => ({ name, kind: i === 0 ? 'human' : 'ai' }));
const newGame = (options = {}, seed = 42) => createGame({ rules: HK_RULES, seed, players, options });
const ids = (r) => r.score.items.map((x) => x.id);

test('createGame deals 13 tiles each, dealer 14, flowers replaced, 144 tiles accounted for', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const g = newGame({}, seed);
    const s = g.state;
    if (s.phase !== 'turn') continue; // (an 8-flower deal would end the hand at once)
    assert.equal(g.tileCount(), 144);
    assert.equal(s.hands[s.dealer].length, 14);
    for (let p = 1; p < 4; p++) assert.equal(s.hands[(s.dealer + p) % 4].length, 13);
    for (let p = 0; p < 4; p++) assert.ok(s.hands[p].every((t) => !/^[fn]/.test(t.kind)), 'no bonus tiles left in hands');
    assert.equal(s.turn, s.dealer);
    assert.equal(s.phase, 'turn');
  }
  // some seed has flowers in the initial deal, with replacement events
  const g = [...Array(10)].map((_, i) => newGame({}, i)).find((x) => x.events.some((e) => e.type === 'flower'));
  assert.ok(g);
  const fe = g.events.find((e) => e.type === 'flower');
  assert.match(fe.text, /Flowers are put aside|Seasons are put aside/);
  assert.match(fe.text, /back of the wall/);
});

test('seeded games are deterministic', () => {
  const run = (seed) => { const g = newGame({}, seed); playToEnd(g, makeDriver(5)); return g.events.map((e) => e.text).join('\n'); };
  assert.equal(run(9), run(9));
  assert.notEqual(run(9), run(10));
});

test('view() never leaks other hands or the wall', () => {
  const g = newGame({}, 3);
  const step = makeDriver(3);
  for (let i = 0; i < 300 && g.state.phase !== 'gameEnd'; i++) {
    for (let p = 0; p < 4; p++) {
      const v = g.view(p);
      assert.ok(!('wall' in v) && !('hands' in v));
      for (const pl of v.players) assert.ok(!('hand' in pl) && typeof pl.handCount === 'number');
      if (g.state.phase !== 'handEnd' && g.state.phase !== 'gameEnd') {
        assert.equal(v.result, null);
        const json = JSON.stringify(v);
        const mine = new Set(g.state.hands[p].map((t) => t.id));
        for (let q = 0; q < 4; q++) {
          if (q === p) continue;
          for (const t of g.state.hands[q]) {
            if (mine.has(t.id)) continue;
            // the tile being robbed is public; otherwise hidden tile ids must not appear
            if (v.claim && v.claim.tile.id === t.id) continue;
            assert.ok(!json.includes(`"id":${t.id},`), `view(${p}) leaks tile ${t.id} of player ${q}`);
          }
        }
        if (v.drawn) assert.equal(g.state.turn, p);
      }
      for (const e of g.eventsFor(p)) {
        assert.ok(!('secret' in e));
        if (e.type === 'draw' && e.player !== p) assert.ok(!('kind' in e) && !('tileId' in e));
        if (e.type === 'draw' && e.player === p) assert.ok(e.kind);
      }
    }
    step(g);
  }
});

test('turn order is East → South → West → North (counter-clockwise)', () => {
  const g = newGame({}, 4);
  rig(g, { hands: ['159m 159p 159s ESWN R', null, null, null], front: '2m 3m 4m', turn: 0, drew: true });
  // player 0 has 13 here; add a drawn tile so they can discard
  discardKind(g, 0, 'dR'); passAll(g);
  const draws = g.events.filter((e) => e.type === 'draw').map((e) => e.player);
  assert.equal(draws.at(-1), 1);
  assert.equal(g.seatOf(1), 1);
  assert.match(g.events.at(-1).text, /Bob \(South\) draws/);
});

test('chow only from the previous player; pung from anyone; pung beats chow', () => {
  const g = newGame({}, 5);
  rig(g, { hands: ['123m 456m 789m 11p 99p 5s', '34s 159m 159p ESWN', '55s 159m 159p 19s RG', null], turn: 0 });
  discardKind(g, 0, 's5');
  assert.equal(g.state.phase, 'claim');
  const l1 = g.legalActions(1).map((a) => a.type);
  const l2 = g.legalActions(2).map((a) => a.type);
  assert.ok(l1.includes('chow'));
  assert.ok(l2.includes('pung') && !l2.includes('chow'), 'West may not chow East\'s tile');
  assert.deepEqual(g.legalActions(1).find((a) => a.type === 'chow').kinds, ['s3', 's4', 's5']);
  g.act(1, { type: 'chow', kinds: ['s3', 's4', 's5'] });
  assert.equal(g.state.phase, 'claim', 'waits for every eligible player');
  g.act(2, { type: 'pung' });
  assert.equal(g.state.phase, 'turn');
  assert.equal(g.state.turn, 2);
  assert.equal(g.state.melds[2][0].type, 'pung');
  assert.equal(g.state.melds[2][0].claimedFromPlayer, 0);
  assert.ok(g.events.some((e) => e.type === 'claimLost'));
  // after claiming, the player must discard (no self-draw win / kong)
  assert.ok(g.legalActions(2).every((a) => a.type === 'discard'));
  assert.equal(g.tileCount(), 144);
});

test('chow event text names the run', () => {
  const g = newGame({}, 6);
  rig(g, { hands: ['123m 456m 789m 11p 99p 4s', '35s 159m 159p ESWN', null, null], turn: 0 });
  discardKind(g, 0, 's4');
  g.act(1, { type: 'chow', kinds: ['s3', 's4', 's5'] });
  for (let p = 2; p < 4; p++) if (g.legalActions(p).length) g.act(p, { type: 'pass' });
  const ev = g.events.find((e) => e.type === 'claim');
  assert.match(ev.text, /Bob \(South\) claimed Ann \(East\)'s 4 Bamboo to make the chow 3-4-5 Bamboo/);
});

test('win beats pung', () => {
  const g = newGame({ minFaan: 0 }, 7);
  rig(g, { hands: ['123m 456m 789m 11p 99p 8s', '123p 456p 789p 234s 8s', null, '88s 19m 19p ESWN RG 9m'], turn: 0 });
  discardKind(g, 0, 's8');
  assert.ok(g.legalActions(1).some((a) => a.type === 'win'));
  assert.ok(g.legalActions(3).some((a) => a.type === 'pung'));
  g.act(3, { type: 'pung' });
  g.act(1, { type: 'win' });
  assert.equal(g.state.result.winner, 1);
  assert.equal(g.state.melds[3].length, 0);
});

test('head bump: the nearest winner after the discarder takes the tile', () => {
  const g = newGame({ minFaan: 0 }, 7);
  rig(g, { hands: ['123m 456m 789m 11p 99p 5s', '123p 456p 789p 234s 5s', '123m 789m 456s 789s 5s', null], turn: 0 });
  discardKind(g, 0, 's5');
  assert.ok(g.legalActions(1).some((a) => a.type === 'win'));
  assert.ok(g.legalActions(2).some((a) => a.type === 'win'));
  g.act(2, { type: 'win' });
  assert.equal(g.state.phase, 'claim', 'waits for player 1');
  g.act(1, { type: 'win' });
  assert.equal(g.state.phase, 'handEnd');
  assert.equal(g.state.result.winner, 1);
  assert.ok(g.events.some((e) => e.type === 'headBump'));
  assert.equal(g.state.result.from, 0);
  assert.equal(g.tileCount(), 144);
  assert.equal(g.state.scores.reduce((a, b) => a + b, 0), 0);
});

test('if the nearer player passes, the farther winner wins', () => {
  const g = newGame({ minFaan: 0 }, 7);
  rig(g, { hands: ['123m 456m 789m 11p 99p 5s', '123p 456p 789p 234s 5s', '123m 789m 456s 789s 5s', null], turn: 0 });
  discardKind(g, 0, 's5');
  g.act(1, { type: 'pass' });
  g.act(2, { type: 'win' });
  assert.equal(g.state.result.winner, 2);
});

test('head bump wraps around the table', () => {
  const g = newGame({ minFaan: 0 }, 8);
  rig(g, { hands: ['123p 456p 789p 234s 5s', null, '123m 456m 789m 11p 99p 5s', '123m 789m 456s 789s 5s'], turn: 2 });
  discardKind(g, 2, 's5');
  g.act(0, { type: 'win' });
  g.act(3, { type: 'win' });
  assert.equal(g.state.result.winner, 3);
});

test('discard win: payments and score update', () => {
  const g = newGame({}, 9);
  rig(g, { hands: ['159m 159p 159s ESWN R', '123m 456m 789p 234s 5s', null, null], turn: 0, spareBonusTo: 2 });
  discardKind(g, 0, 's5');
  g.act(1, { type: 'win' });
  const r = g.state.result;
  assert.equal(r.type, 'win');
  assert.deepEqual(ids(r), ['concealedHand', 'allChows', 'noFlowers']);
  assert.equal(r.score.faan, 3);
  assert.deepEqual(g.state.scores, [-8, 8, 0, 0]);
  assert.equal(g.state.result.hands[1].length, 14);
});

test('self-drawn win: everyone pays half the table', () => {
  const g = newGame({}, 10);
  rig(g, { hands: [null, '123m 456m 789p 234s 5s', null, null], front: '5s', turn: 0, spareBonusTo: 2 });
  g.act(0, { type: 'discard', tileId: g.state.hands[0][0].id }); passAll(g);
  assert.equal(g.state.turn, 1);
  assert.ok(g.legalActions(1).some((a) => a.type === 'win'));
  g.act(1, { type: 'win' });
  const r = g.state.result;
  assert.ok(r.selfDrawn);
  assert.equal(r.score.faan, 4);
  assert.deepEqual(g.state.scores, [-8, 24, -8, -8]);
});

test('minimum faan: a complete hand below the minimum is not offered; whyCannotWin explains', () => {
  const hand = { hands: ['159m 159p 159s ESWN R', '456p 789s 111s 5s', null, null], melds: { 1: [{ type: 'chow', kinds: '123m' }] }, bonus: { 1: 'f3' }, turn: 0, spareBonusTo: 2 };
  const g = newGame({ minFaan: 3 }, 11);
  rig(g, hand);
  discardKind(g, 0, 's5');
  assert.ok(!g.legalActions(1).some((a) => a.type === 'win'));
  // no claim window at all if nothing else is possible → next player draws; check reason via winCheck before
  const g2 = newGame({ minFaan: 3 }, 11);
  rig(g2, { ...hand, hands: ['159m 159p 159s ESWN R', '456p 789s 111s 5s', null, null], front: '' });
  g2.state.hands[1] = g2.state.hands[1]; // unchanged
  // make player 1 eligible for something else (a pung) so the claim window opens
  const g3 = newGame({ minFaan: 3 }, 12);
  rig(g3, { hands: ['159m 159p 159s ESWN 1s', '456p 789s 11s 2s 3s', null, null], melds: { 1: [{ type: 'chow', kinds: '123m' }] }, bonus: { 1: 'f3' }, turn: 0, spareBonusTo: 2 });
  discardKind(g3, 0, 's1');
  assert.equal(g3.state.phase, 'claim');
  assert.ok(g3.legalActions(1).some((a) => a.type === 'pung'));
  assert.ok(!g3.legalActions(1).some((a) => a.type === 'win'));
  const why = g3.whyCannotWin(1);
  assert.match(why, /complete, but it is only worth 1 faan/);
  assert.match(why, /at least 3 faan/);
  assert.throws(() => g3.act(1, { type: 'win' }), /Illegal action/);
  // same position with minFaan 0 → win offered
  const g4 = newGame({ minFaan: 1 }, 12);
  rig(g4, { hands: ['159m 159p 159s ESWN 1s', '456p 789s 11s 2s 3s', null, null], melds: { 1: [{ type: 'chow', kinds: '123m' }] }, bonus: { 1: 'f3' }, turn: 0, spareBonusTo: 2 });
  discardKind(g4, 0, 's1');
  assert.ok(g4.legalActions(1).some((a) => a.type === 'win'));
  assert.equal(g4.whyCannotWin(1), null);
  g4.act(1, { type: 'win' });
  assert.deepEqual(ids(g4.state.result), ['allChows']);
  assert.match(g.whyCannotWin(1), /no tile to win on|not complete/);
});

test('concealed kong: replacement from the back of the wall; kong replacement win', () => {
  const g = newGame({ minFaan: 1 }, 13);
  rig(g, { hands: ['EEEE 123m 456m 789p 5s', null, null, null], back: '5s', turn: 0, spareBonusTo: 2 });
  const k = g.legalActions(0).find((a) => a.type === 'kong');
  assert.ok(k && k.kind === 'wE');
  const backTile = g.state.wall.at(-1);
  g.act(0, { type: 'kong', kind: 'wE' });
  assert.equal(g.state.melds[0][0].type, 'kong');
  assert.equal(g.state.melds[0][0].concealed, true);
  assert.equal(g.state.drawn.id, backTile.id, 'replacement comes from the back');
  assert.equal(g.state.hands[0].length, 11);
  assert.ok(g.legalActions(0).some((a) => a.type === 'win'));
  g.act(0, { type: 'win' });
  const r = g.state.result;
  assert.ok(ids(r).includes('kongReplacement') && ids(r).includes('selfDrawn') && ids(r).includes('concealedHand'));
  assert.equal(g.tileCount(), 144);
});

test('exposed kong claimed from a discard, then replacement draw', () => {
  const g = newGame({}, 14);
  rig(g, { hands: ['159m 159p 159s ESWN R', 'RRR 123m 456m 789p 5s', null, null], turn: 0 });
  discardKind(g, 0, 'dR');
  assert.ok(g.legalActions(1).some((a) => a.type === 'kong'));
  g.act(1, { type: 'kong' });
  passAll(g);
  assert.equal(g.state.melds[1][0].type, 'kong');
  assert.equal(g.state.melds[1][0].concealed, false);
  assert.equal(g.state.turn, 1);
  assert.ok(g.state.turnInfo.drew);
  assert.equal(g.state.hands[1].length, 11);
  assert.equal(g.tileCount(), 144);
});

test('add-to-pung kong and robbing the kong', () => {
  const g = newGame({ minFaan: 1 }, 15);
  rig(g, { hands: ['123m 456m 789p 11s 5p', '234p 456s 789s 11m 67p', null, null], melds: { 0: [{ type: 'pung', kinds: '555p' }] }, front: '', turn: 0, spareBonusTo: 2 });
  // player 0 has drawn the 4th 5 Dots (last tile in hand)
  const k = g.legalActions(0).find((a) => a.type === 'kong');
  assert.ok(k && k.addToPung, 'add-to-pung kong offered');
  g.act(0, { type: 'kong', kind: 'p5' });
  assert.equal(g.state.phase, 'claim');
  assert.equal(g.state.claim.type, 'robKong');
  assert.deepEqual(g.legalActions(1).map((a) => a.type), ['win', 'pass']);
  g.act(1, { type: 'win' });
  const r = g.state.result;
  assert.equal(r.winner, 1);
  assert.ok(ids(r).includes('robbingKong'));
  assert.equal(r.from, 0);
  assert.equal(g.state.melds[0][0].type, 'pung', 'robbed kong stays a pung');
  assert.equal(g.tileCount(), 144);
});

test('add-to-pung kong completes when nobody robs', () => {
  const g = newGame({}, 16);
  rig(g, { hands: ['123m 456m 789p 11s 5p', null, null, null], melds: { 0: [{ type: 'pung', kinds: '555p' }] }, turn: 0 });
  g.act(0, { type: 'kong', kind: 'p5' });
  if (g.state.phase === 'claim') passAll(g);
  assert.equal(g.state.melds[0][0].type, 'kong');
  assert.equal(g.state.melds[0][0].kinds.length, 4);
  assert.equal(g.state.turn, 0);
  assert.ok(g.state.turnInfo.drew);
  assert.equal(g.tileCount(), 144);
});

test('flower drawn during play is put aside and replaced from the back', () => {
  const g = newGame({}, 17);
  rig(g, { hands: [null, null, null, null], front: 'f2', back: '9s', turn: 0, keepBonusInWall: false, spareBonusTo: 3 });
  // move f2 out of player 3's bonus was not possible (front took it) — check flow
  g.act(0, { type: 'discard', tileId: g.state.hands[0][0].id }); passAll(g);
  assert.equal(g.state.bonus[1].map((t) => t.kind).join(), 'f2');
  assert.equal(g.state.drawn.kind, 's9');
  const fe = g.events.filter((e) => e.type === 'flower').at(-1);
  assert.match(fe.text, /Orchid \(蘭\)/);
  assert.match(fe.text, /own flower/);
  assert.equal(g.state.turnInfo.replacement, 'flower');
  assert.equal(g.tileCount(), 144);
});

test('all eight flowers: instant win', () => {
  const g = newGame({}, 18);
  rig(g, { hands: [null, null, null, null], bonus: { 1: 'f1 f3 f4 n1 n2 n3 n4' }, front: 'f2', turn: 0, spareBonusTo: 3 });
  g.act(0, { type: 'discard', tileId: g.state.hands[0][0].id }); passAll(g);
  assert.equal(g.state.phase, 'handEnd');
  assert.equal(g.state.result.winner, 1);
  assert.deepEqual(ids(g.state.result), ['eightFlowers']);
  assert.ok(g.state.result.selfDrawn);
});

test('exhaustive draw: dealer stays; nobody pays', () => {
  const g = newGame({}, 19);
  rig(g, { hands: [null, null, null, null], wallSize: 1, turn: 0 });
  const dealer = g.state.dealer;
  g.act(0, { type: 'discard', tileId: g.state.hands[0][0].id }); passAll(g);
  // player 1 drew the last tile
  assert.equal(g.state.wall.length, 0);
  if (g.state.phase === 'turn') {
    const d = g.legalActions(1).find((a) => a.type === 'discard');
    assert.ok(!g.legalActions(1).some((a) => a.type === 'kong'), 'no kong without a replacement tile');
    g.act(1, d);
    // last discard: only wins may be claimed
    if (g.state.phase === 'claim') for (let p = 0; p < 4; p++) for (const a of g.legalActions(p)) assert.ok(['win', 'pass'].includes(a.type));
    passAll(g);
  }
  assert.equal(g.state.phase, 'handEnd');
  assert.equal(g.state.result.type, 'draw');
  assert.deepEqual(g.state.scores, [0, 0, 0, 0]);
  assert.ok(g.state.result.next.dealerStays);
  g.act(2, { type: 'next' });
  assert.equal(g.state.dealer, dealer);
  assert.equal(g.state.handNumber, 2);
});

test('last tile win scores 海底撈月', () => {
  const g = newGame({ minFaan: 0 }, 20);
  rig(g, { hands: [null, '123m 456m 789p 234s 5s', null, null], front: '5s', wallSize: 1, turn: 0, spareBonusTo: 2 });
  g.act(0, { type: 'discard', tileId: g.state.hands[0][0].id }); passAll(g);
  g.act(1, { type: 'win' });
  assert.ok(ids(g.state.result).includes('lastTile'));
});

test('heavenly and earthly hands', () => {
  const g = newGame({}, 21);
  rig(g, { hands: ['123m 456p 789s 234s 55s', null, null, null], turn: 0, firstTurn: true, spareBonusTo: 2 });
  g.act(0, { type: 'win' });
  assert.deepEqual(ids(g.state.result), ['heavenly']);
  const e = newGame({}, 22);
  rig(e, { hands: ['159m 159p 159s ESWN 55s', '123m 456p 789s 234s 5s', null, null], turn: 0, firstTurn: true, spareBonusTo: 2 });
  discardKind(e, 0, 's5');
  e.act(1, { type: 'win' });
  assert.deepEqual(ids(e.state.result), ['earthly']);
});

test('dealer rotation: dealer win stays, other win passes; east game ends after 4 dealers', () => {
  const R = HK_RULES;
  const st = { dealer: 0, roundWind: 'wE', startDealer: 0, handNumber: 1 };
  assert.deepEqual(R.nextDealer(st, { type: 'win', winner: 0 }), { dealer: 0, roundWind: 'wE', dealerStays: true, gameOver: false });
  assert.deepEqual(R.nextDealer(st, { type: 'win', winner: 2 }), { dealer: 1, roundWind: 'wE', dealerStays: false, gameOver: false });
  assert.equal(R.nextDealer(st, { type: 'draw' }).dealerStays, true);
  assert.equal(R.withOptions({ dealerRepeatOnDraw: false }).nextDealer(st, { type: 'draw' }).dealer, 1);
  const last = { dealer: 3, roundWind: 'wE', startDealer: 0, handNumber: 7 };
  assert.equal(R.nextDealer(last, { type: 'win', winner: 1 }).gameOver, true);
  const full = R.withOptions({ length: 'full' });
  assert.deepEqual(full.nextDealer(last, { type: 'win', winner: 1 }), { dealer: 0, roundWind: 'wS', dealerStays: false, gameOver: false });
  assert.equal(full.nextDealer({ ...last, roundWind: 'wN' }, { type: 'win', winner: 1 }).gameOver, true);
  // in a real game: seats rotate with the dealer
  const g = newGame({ minFaan: 0 }, 23);
  rig(g, { hands: ['159m 159p 159s ESWN R', '123m 456m 789p 234s 5s', null, null], turn: 0, spareBonusTo: 2 });
  discardKind(g, 0, 'dR'); // player 1 cannot win on R; play on until... instead test via a direct win
  const g2 = newGame({ minFaan: 0 }, 24);
  rig(g2, { hands: ['159m 159p 159s ESWN 5s', '123m 456m 789p 234s 5s', null, null], turn: 0, spareBonusTo: 2 });
  discardKind(g2, 0, 's5');
  g2.act(1, { type: 'win' });
  g2.act(0, { type: 'next' });
  assert.equal(g2.state.dealer, 1);
  assert.equal(g2.seatOf(1), 0);
  assert.equal(g2.seatOf(0), 3, 'old dealer is now North');
  assert.equal(g2.view(1).seatWind, 'wE');
});

test('full games run to gameEnd for both lengths', () => {
  for (const length of ['east', 'full']) {
    const g = newGame({ length, minFaan: 1 }, 25);
    playToEnd(g, makeDriver(25));
    assert.equal(g.state.phase, 'gameEnd');
    const winds = new Set(g.state.history.map((h) => h.roundWind));
    if (length === 'east') assert.deepEqual([...winds], ['wE']);
    else assert.ok(winds.has('wN'));
    assert.equal(g.state.scores.reduce((a, b) => a + b, 0), 0);
    assert.deepEqual(g.legalActions(0), []);
    assert.ok(g.events.at(-1).type === 'gameEnd');
  }
});

test('illegal actions throw; on() receives events', () => {
  const g = newGame({}, 26);
  const seen = [];
  const off = g.on((e) => seen.push(e.type));
  assert.throws(() => g.act(1, { type: 'discard', tileId: g.state.hands[1][0].id }), /Illegal/);
  assert.throws(() => g.act(g.state.turn, { type: 'discard', tileId: 9999 }), /Illegal/);
  const t = g.state.hands[g.state.turn][0];
  const out = g.act(g.state.turn, { type: 'discard', tileId: t.id });
  assert.ok(out.length >= 1 && out[0].type === 'discard');
  assert.ok(seen.includes('discard'));
  off();
});

test('options.presetWall sets the first hand\'s deal and draw order (then shuffles again)', async () => {
  const { buildTileSet, PLAY_KINDS } = await import('../../src/engine/index.js');
  // deal: player 0 (dealer) gets 123m 456m 789m 123p 4p + 14th tile 4p; others get filler; next draw 9s; back replacement f... none
  const want = [
    'm1 m2 m3 m4 m5 m6 m7 m8 m9 p1 p2 p3 p4'.split(' '),
    's1 s1 s1 s2 s2 s2 s3 s3 s3 s4 s4 s4 wE'.split(' '),
    'm1 m1 m1 m2 m2 m2 m3 m3 m3 m4 m4 m4 wS'.split(' '),
    'p5 p5 p5 p6 p6 p6 p7 p7 p7 p8 p8 p8 wW'.split(' '),
  ];
  const order = [];
  for (let r = 0; r < 13; r++) for (let i = 0; i < 4; i++) order.push(want[i][r]);
  order.push('p4');
  const rest = buildTileSet().map((t) => t.kind);
  for (const k of order) rest.splice(rest.indexOf(k), 1);
  // put bonus tiles last-but-not-end so no flower is drawn early; first live draw is s9, back is dR
  const bonus = rest.filter((k) => /^[fn]/.test(k));
  const plain = rest.filter((k) => !/^[fn]/.test(k));
  plain.splice(plain.indexOf('s9'), 1); plain.splice(plain.indexOf('dR'), 1);
  const wall = [...order, 's9', ...plain, ...bonus, 'dR'];
  const g = createGame({ seed: 1, players, options: { presetWall: wall } });
  assert.deepEqual(g.state.hands[0].map((t) => t.kind).sort(), [...want[0], 'p4'].sort());
  assert.deepEqual(g.state.hands[1].map((t) => t.kind).sort(), [...want[1]].sort());
  assert.equal(g.state.wall[0].kind, 's9');
  assert.equal(g.state.wall.at(-1).kind, 'dR');
  assert.equal(g.tileCount(), 144);
  assert.equal(new Set([...g.state.wall, ...g.state.hands.flat()].map((t) => t.id)).size, 144);
  // a dealt flower is replaced from the back of the preset wall
  const w2 = [...wall]; const fi = w2.indexOf('f1'); [w2[0], w2[fi]] = [w2[fi], w2[0]];
  const g2 = createGame({ seed: 1, players, options: { presetWall: w2 } });
  assert.deepEqual(g2.state.bonus[0].map((t) => t.kind), ['f1']);
  assert.ok(g2.state.hands[0].some((t) => t.kind === 'dR'), 'replacement came from the end of the wall');
  assert.throws(() => createGame({ seed: 1, options: { presetWall: wall.slice(1) } }), /144/);
  assert.throws(() => createGame({ seed: 1, options: { presetWall: [...wall.slice(1), 'm2'] } }), /too many m2/);
  assert.ok(PLAY_KINDS.length === 34);
});
