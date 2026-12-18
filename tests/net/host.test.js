// Family table host: joining, seats, hidden information, a whole game with people + computer players,
// covering for an absent phone, and restoring the table after the host phone reloads.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as engine from '../../src/engine/index.js';
import * as ai from '../../src/ai/index.js';
import { FamilyHost, makeCode, cleanCode, PROTOCOL } from '../../src/net/host.js';

/** Timers we run by hand, so a whole game plays out instantly and deterministically. */
function fakeTimers() {
  const q = [];
  let id = 0;
  return {
    set(fn) { q.push({ id: ++id, fn }); return id; },
    clear(x) { const i = q.findIndex((t) => t.id === x); if (i >= 0) q.splice(i, 1); },
    runAll(max = 200000) { let n = 0; while (q.length) { if (++n > max) throw new Error('timers never settle'); q.shift().fn(); } return n; },
    get pending() { return q.length; },
  };
}
const mk = (o = {}) => { const timers = fakeTimers(); const h = new FamilyHost({ engine, ai, hostName: 'Will', timers, seed: 42, ...o }); return { h, timers }; };

test('room codes are four easy letters', () => {
  for (let i = 0; i < 50; i++) assert.match(makeCode(), /^[BCDFGHJKMNPQRSTVWXZ]{4}$/);
  assert.equal(cleanCode(' kq-tz9 '), 'KQTZ');
});

test('people join in order, a rejoin keeps the seat, a fifth person is turned away', () => {
  const { h } = mk();
  const a = h.join({ name: 'Mum', v: PROTOCOL });
  const b = h.join({ name: 'Dad' });
  assert.equal(a.seat, 1); assert.equal(b.seat, 2);
  assert.ok(a.token);
  h.disconnect(1); // before the game: the seat goes back to a computer player
  assert.equal(h.seats[1].kind, 'ai');
  const a2 = h.join({ name: 'Mum', token: a.token });
  assert.equal(a2.seat, 1);
  const c = h.join({ name: 'Mum' });
  assert.equal(c.seat, 3);
  assert.equal(h.seats[3].name, 'Mum 2', 'names are kept apart');
  assert.match(h.join({ name: 'Gran' }).error, /full/);
  assert.match(h.join({ name: 'X', v: 99 }).error, /version/);
  h.start();
  assert.equal(h.join({ name: 'Mum', token: a.token }).seat, 1, 'a rejoin works mid-game');
  assert.match(h.join({ name: 'Late' }).error, /started/);
});

test("a player's phone never receives anyone else's hidden tiles", () => {
  const { h } = mk();
  const { seat } = h.join({ name: 'Mum' });
  h.start();
  const msg = h.stateFor(seat, { full: true });
  const g = h.game;
  const mine = new Set(g.state.hands[seat].map((t) => t.id));
  const others = [0, 2, 3].flatMap((q) => g.state.hands[q].map((t) => t.id));
  assert.equal(msg.view.hand.length, g.state.hands[seat].length);
  assert.ok(msg.view.hand.every((t) => mine.has(t.id)));
  const json = JSON.stringify(msg);
  assert.ok(!json.includes('"wall"'), 'no wall');
  assert.ok(!json.includes('"secret"'), 'no other secrets');
  for (const e of msg.events) {
    if (e.type === 'hand') assert.equal(e.player, seat);
    if ((e.type === 'draw' || e.type === 'replacement') && e.player !== seat) assert.ok(e.tileId == null && e.kind == null, 'no peeking at draws');
  }
  for (const e of msg.events) assert.ok(e.tileId == null || !others.includes(e.tileId) || e.type === 'discard' || e.type === 'flower', `leaked ${e.type}`);
  // the second message only carries new events
  assert.equal(h.stateFor(seat).events.length, 0);
});

test('a whole game: two people and two computer players, waiting for everyone to read each result', () => {
  const { h, timers } = mk();
  const mum = h.join({ name: 'Mum' }).seat;
  h.setDiff(2, 'normal');
  h.start();
  const people = [0, mum];
  const brains = { 0: ai.createAI('easy', { seed: 1 }), [mum]: ai.createAI('easy', { seed: 2 }) };
  let hands = 0, guard = 0;
  while (h.game.state.phase !== 'gameEnd') {
    assert.ok(++guard < 5000, 'game finishes');
    timers.runAll();
    const st = h.game.state;
    if (st.phase === 'gameEnd') break;
    if (st.phase === 'handEnd') {
      hands++;
      assert.deepEqual(h.waitingOn().sort(), people.slice().sort());
      h.submit(0, { type: 'next' });
      assert.equal(h.game.state.phase, 'handEnd', 'waits for Mum too');
      h.submit(mum, { type: 'next' });
      continue;
    }
    const who = h.waitingOn();
    assert.ok(who.length, `someone must be able to move (${st.phase})`);
    for (const p of who) {
      const msg = h.stateFor(p);
      if (!msg.legal.length) continue;
      const a = brains[p].chooseAction(msg.view, msg.legal, h.game.rules);
      // send it the way a phone would: as plain JSON
      const r = h.submit(p, JSON.parse(JSON.stringify(a)));
      assert.ok(r.ok, r.error);
    }
  }
  assert.ok(hands >= 4, 'an East round has at least four hands');
  assert.ok(h.game.view(0).final, 'final results');
  // a computer seat cannot be moved by a phone
  assert.match(h.submit(3, { type: 'pass' }).error, /computer/);
});

test('when a phone goes away the computer can cover; the person gets the seat back', () => {
  const { h, timers } = mk();
  const t = h.join({ name: 'Mum' });
  h.start();
  h.disconnect(t.seat);
  assert.equal(h.seats[t.seat].connected, false);
  h.cover(t.seat);
  assert.equal(h.seats[t.seat].kind, 'ai');
  // with Mum covered, the host is the only person: play until the host is asked something
  let guard = 0;
  while (!h.waitingOn().length && ++guard < 50) timers.runAll();
  const back = h.join({ name: 'Mum', token: t.token });
  assert.equal(back.seat, t.seat);
  assert.equal(h.seats[t.seat].kind, 'human');
  assert.equal(h.stateFor(t.seat).reset, true, 'a returning phone gets the whole story again');
});

test('a hand result does not wait for a phone that is away', () => {
  const { h, timers } = mk();
  const t = h.join({ name: 'Mum' });
  h.cover(t.seat); // not started: no effect
  h.start();
  h.cover(t.seat); // computer plays Mum's tiles
  let guard = 0;
  while (h.game.state.phase !== 'handEnd' && ++guard < 2000) {
    timers.runAll();
    const msg = h.stateFor(0);
    if (msg.legal.length && h.game.state.phase !== 'handEnd') h.submit(0, msg.legal.find((a) => a.type === 'win') || msg.legal.find((a) => a.type === 'pass') || msg.legal.at(-1));
  }
  assert.equal(h.game.state.phase, 'handEnd');
  const hand = h.game.state.handNumber;
  h.submit(0, { type: 'next' });
  timers.runAll();
  assert.ok(h.game.state.handNumber > hand || h.game.state.phase === 'gameEnd', 'next hand began');
});

test('the host phone can reload: the table is rebuilt from the saved moves', () => {
  const { h, timers } = mk();
  const t = h.join({ name: 'Mum' });
  h.start();
  for (let i = 0; i < 30; i++) {
    timers.runAll();
    for (const p of h.waitingOn()) { const m = h.stateFor(p); if (m.legal.length) h.submit(p, m.legal.find((a) => a.type === 'pass') || m.legal.at(-1)); }
  }
  const saved = JSON.parse(JSON.stringify(h.toJSON()));
  const h2 = FamilyHost.restore(saved, { engine, ai, timers: fakeTimers() });
  assert.deepEqual(h2.game.state.hands, h.game.state.hands);
  assert.equal(h2.code, h.code);
  assert.equal(h2.seats[t.seat].connected, false, 'Mum is away until her phone reconnects');
  assert.equal(h2.join({ name: 'Mum', token: t.token }).seat, t.seat);
  // a lobby (not started) restores as a lobby
  const { h: lobby } = mk();
  lobby.join({ name: 'Dad' });
  const l2 = FamilyHost.restore(JSON.parse(JSON.stringify(lobby.toJSON())), { engine, ai });
  assert.equal(l2.started, false);
  assert.equal(l2.seats[1].name, 'Dad');
});

test('a new game keeps the people and frees the seats of anyone who left', () => {
  const { h } = mk();
  const a = h.join({ name: 'Mum' });
  h.join({ name: 'Dad' });
  h.start();
  h.disconnect(a.seat);
  h.newGame();
  assert.equal(h.started, false);
  assert.equal(h.seats[a.seat].kind, 'ai');
  assert.equal(h.seats[2].name, 'Dad');
});
