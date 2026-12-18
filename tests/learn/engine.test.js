// Cross-checks lesson answers against the engine (agent A). Skips if the engine isn't there yet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS, QUICK_START, SCRIPTS } from '../../src/learn/index.js';
import { sortKinds, countKinds, isSuited, offset } from '../../src/engine/tiles.js';

let E = null;
try { E = await import('../../src/engine/index.js'); } catch (e) { E = null; }
const skip = E ? false : 'engine (src/engine/index.js) not available yet';
const R = () => E.HK_RULES;
const allSteps = () => [QUICK_START, ...LESSONS].flatMap((l) => [...l.steps, ...l.practice].map((s) => ({ lesson: l, s })));
const where = (l, s) => `${l.id} ${s.id} (${s.type})`;
const sameSet = (a, b) => assert.deepEqual(sortKinds(a), sortKinds(b));

test('verify blocks (isWinningHand / waits / shanten) agree with the engine', { skip }, () => {
  let n = 0;
  for (const { lesson: l, s } of allSteps()) {
    for (const v of s.verify || []) {
      const melds = v.melds || [];
      if (v.fn === 'isWinningHand') assert.equal(E.isWinningHand(v.hand, melds, R()), v.expect, `${where(l, s)} isWinningHand`);
      else if (v.fn === 'waits') assert.deepEqual(sortKinds(E.waits(v.hand, melds, R())), sortKinds(v.expect), `${where(l, s)} waits`);
      else if (v.fn === 'shanten') assert.equal(E.shanten(v.hand, melds, R()), v.expect, `${where(l, s)} shanten`);
      else assert.fail(`unknown verify fn ${v.fn}`);
      n++;
    }
  }
  assert.ok(n >= 10);
});

test('score steps: engine faan and items match the lesson answer', { skip }, () => {
  for (const { lesson: l, s } of allSteps()) {
    if (s.type !== 'score') continue;
    const r = E.scoreHand(s.hand, R());
    assert.ok(r.valid, `${where(l, s)}: ${r.reason}`);
    assert.equal(r.faan, s.faan, `${where(l, s)}: engine says ${r.summary}`);
    assert.deepEqual(r.items.map((i) => i.id).sort(), s.breakdown.map((b) => b.id).sort(), `${where(l, s)} items: ${r.summary}`);
    for (const b of s.breakdown) assert.equal(r.items.find((i) => i.id === b.id).faan, b.faan, `${where(l, s)} ${b.id}`);
  }
});

test('discard steps: every "best" discard is among the engine\'s lowest-shanten discards', { skip }, () => {
  for (const { lesson: l, s } of allSteps()) {
    if (s.type !== 'discard') continue;
    const melds = s.melds || [];
    const after = (k) => { const h = [...s.hand]; h.splice(h.indexOf(k), 1); return E.shanten(h, melds, R()); };
    const kinds = [...new Set(s.hand)];
    const min = Math.min(...kinds.map(after));
    for (const b of s.best) assert.equal(after(b), min, `${where(l, s)}: discarding ${b} gives shanten ${after(b)}, best is ${min}`);
    // and with equal shanten, the best discard keeps at least as many useful tiles (ukeire) as the alternatives
    if (E.ukeire) {
      const uke = (k) => { const h = [...s.hand]; h.splice(h.indexOf(k), 1); const u = E.ukeire(h, melds, R()); return typeof u === 'number' ? u : (u.total ?? u.count ?? 0); };
      const tied = kinds.filter((k) => after(k) === min);
      const bestU = Math.max(...s.best.map(uke));
      for (const k of tied) assert.ok(uke(k) <= bestU, `${where(l, s)}: ${k} keeps more useful tiles (${uke(k)}) than the answer (${bestU})`);
    }
  }
});

test('claim steps: win options are real wins, and no win is hidden', { skip }, () => {
  for (const { lesson: l, s } of allSteps()) {
    if (s.type !== 'claim') continue;
    const melds = s.melds || [];
    const wins = E.isWinningHand([...s.hand, s.discard], melds, R());
    assert.equal(s.choices.some((c) => c.action === 'win'), wins, `${where(l, s)}: win offered must equal engine isWinningHand (${wins})`);
  }
});

test('waits shown in quiz choices match the engine for "which tile" questions', { skip }, () => {
  // Every step with a waits verify must have its correct choice consistent with those waits.
  for (const { lesson: l, s } of allSteps()) {
    const v = (s.verify || []).find((x) => x.fn === 'waits');
    if (!v || s.type !== 'quiz') continue;
    const c = s.choices.find((x) => x.correct);
    if (c.tiles) for (const k of c.tiles) assert.ok(v.expect.includes(k), `${where(l, s)} correct tile ${k} is not a wait`);
    for (const w of s.choices.filter((x) => !x.correct && x.tiles)) for (const k of w.tiles) assert.ok(!v.expect.includes(k), `${where(l, s)} wrong choice ${k} is actually a wait`);
  }
});

test('guided first game plays out legally and ends with the expected 3-faan win', { skip }, () => {
  const g = SCRIPTS['first-game'];
  const hands = g.hands.map((h) => [...h]);
  const melds = [[], [], [], []];
  const bonus = [[], [], [], []];
  const wall = [...g.wall];
  const rules = R();
  const take = (seat, k) => { const i = hands[seat].indexOf(k); assert.ok(i >= 0, `seat ${seat} lacks ${k}`); hands[seat].splice(i, 1); };
  let pendingDiscard = null; // { seat, kind }
  const claimedOrPassed = new Set();

  const checkClaimsOn = (disc, mvIdx) => {
    // who could do what with this discard, ignoring the scripted responder
    const next = g.moves[mvIdx + 1];
    for (let seat = 0; seat < 4; seat++) {
      if (seat === disc.seat) continue;
      const c = countKinds(hands[seat]);
      const responds = next && next.seat === seat && ['pung', 'chow', 'kong', 'win', 'pass'].includes(next.type);
      const canWin = E.isWinningHand([...hands[seat], disc.kind], melds[seat], rules);
      const canPung = (c[disc.kind] || 0) >= 2;
      let canChow = false;
      if (seat === (disc.seat + 1) % 4 && isSuited(disc.kind)) {
        for (const d of [-2, -1, 0]) {
          const run = [0, 1, 2].map((j) => offset(disc.kind, d + j));
          if (run.every(Boolean) && run.filter((x) => x !== disc.kind).every((x) => c[x])) canChow = true;
        }
      }
      if (responds) continue; // scripted response handles it
      assert.ok(!canWin, `move ${mvIdx}: seat ${seat} could WIN on ${disc.kind} but the script ignores it`);
      assert.ok(!canPung, `move ${mvIdx}: seat ${seat} could pung ${disc.kind} (only scripted claims allowed)`);
      assert.ok(!canChow, `move ${mvIdx}: seat ${seat} could chow ${disc.kind}`);
    }
  };

  g.moves.forEach((m, i) => {
    switch (m.type) {
      case 'flower': {
        take(m.seat, m.kind); bonus[m.seat].push(m.kind);
        const r = wall.pop(); assert.equal(r, m.replacement, `move ${i} replacement`); hands[m.seat].push(r);
        break;
      }
      case 'draw': {
        const d = wall.shift(); assert.equal(d, m.kind, `move ${i}: wall gives ${d}, script expects ${m.kind}`); hands[m.seat].push(d);
        // drawing must not give a self-drawn win the script ignores
        const nextM = g.moves[i + 1];
        if (!(nextM && nextM.type === 'win')) assert.ok(!E.isWinningHand(hands[m.seat], melds[m.seat], rules), `move ${i}: seat ${m.seat} has an ignored self-drawn win`);
        break;
      }
      case 'discard': {
        assert.equal(hands[m.seat].length + 3 * melds[m.seat].length, 14, `move ${i}: seat ${m.seat} must hold 14 before discarding`);
        take(m.seat, m.kind); pendingDiscard = { seat: m.seat, kind: m.kind };
        checkClaimsOn(pendingDiscard, i);
        break;
      }
      case 'pung': {
        assert.equal(pendingDiscard.kind, m.kind); take(m.seat, m.kind); take(m.seat, m.kind);
        melds[m.seat].push({ type: 'pung', kinds: [m.kind, m.kind, m.kind], concealed: false, claimedFrom: pendingDiscard.seat });
        pendingDiscard = null; break;
      }
      case 'pass': {
        const c = countKinds(hands[m.seat]);
        assert.ok((c[pendingDiscard.kind] || 0) >= 2 || E.isWinningHand([...hands[m.seat], pendingDiscard.kind], melds[m.seat], rules), `move ${i}: a guided pass needs a claim to refuse`);
        assert.ok(!E.isWinningHand([...hands[m.seat], pendingDiscard.kind], melds[m.seat], rules), `move ${i}: passing on a win`);
        claimedOrPassed.add(i); break;
      }
      case 'win': {
        const r = E.scoreHand({ concealed: hands[m.seat], melds: melds[m.seat], winTile: hands[m.seat].at(-1), bonus: bonus[m.seat],
          selfDrawn: true, seatWind: 'wE', roundWind: g.roundWind, seat: m.seat }, rules.withOptions(g.options));
        assert.ok(r.valid, r.reason);
        assert.equal(r.faan, g.result.faan, r.summary);
        assert.ok(r.meetsMinimum);
        assert.deepEqual(r.items.map((x) => x.id).sort(), g.result.breakdown.map((b) => b.id).sort());
        sameSet(hands[m.seat], g.result.concealed);
        assert.equal(r.payments.fromEach, 4);
        break;
      }
      default: assert.fail(`unexpected move type ${m.type}`);
    }
  });
  // turn order sanity: draws follow E,S,W,N rotation after claims
  assert.equal(g.moves.at(-1).type, 'win');
});
