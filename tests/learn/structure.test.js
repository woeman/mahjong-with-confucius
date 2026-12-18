import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS, QUICK_START, GLOSSARY, TEACHER, POSES, SCRIPTS, SCORING_REFERENCE, checkAnswer, diagnoseSet, getLesson, getStep } from '../../src/learn/index.js';
import { STEP_TYPES, INTERACTIVE_TYPES, DIAGRAMS, UI_TARGETS, CLAIM_ACTIONS, BUILD_GOALS, FROM } from '../../src/learn/schema.js';
import { ALL_KINDS, isBonus, sortKinds, countKinds, isSuited, suitOf, rankOf, offset } from '../../src/engine/tiles.js';

const allSteps = () => [QUICK_START, ...LESSONS].flatMap((l) => [...l.steps, ...l.practice].map((s) => ({ lesson: l, s })));
const isKindArr = (a) => Array.isArray(a) && a.every((k) => ALL_KINDS.includes(k));
const meldTiles = (ms = []) => ms.flatMap((m) => m.kinds);
const nonEmpty = (x) => typeof x === 'string' && x.trim().length > 0;
const where = (l, s) => `${l.id} ${s.id} (${s.type})`;

function assertPhysical(kinds, msg) {
  for (const [k, n] of Object.entries(countKinds(kinds))) assert.ok(n <= (isBonus(k) ? 1 : 4), `${msg}: ${n}× ${k}`);
}
function collectStrings(obj, out = []) {
  if (typeof obj === 'string') out.push(obj);
  else if (Array.isArray(obj)) obj.forEach((x) => collectStrings(x, out));
  else if (obj && typeof obj === 'object') Object.values(obj).forEach((x) => collectStrings(x, out));
  return out;
}

test('12 lessons in order, with the required metadata', () => {
  assert.equal(LESSONS.length, 12);
  LESSONS.forEach((l, i) => {
    assert.equal(l.number, i + 1);
    for (const f of ['id', 'title', 'summary']) assert.ok(nonEmpty(l[f]), `${l.id} ${f}`);
    assert.ok(l.objectives.length >= 2 && l.objectives.every(nonEmpty), `${l.id} objectives`);
    assert.ok(l.recap.length >= 3 && l.recap.every(nonEmpty), `${l.id} recap`);
    assert.ok(l.minutes > 0);
    assert.ok(l.steps.length >= 8 && l.steps.length <= 16, `${l.id} has ${l.steps.length} steps`);
    assert.ok(l.practice.length >= 4 && l.practice.length <= 8, `${l.id} has ${l.practice.length} puzzles`);
    assert.ok(l.practice.every((s) => INTERACTIVE_TYPES.includes(s.type)), `${l.id} practice must be interactive`);
  });
  assert.equal(getLesson(3).id, 'l03-honours');
  // the quick start is a short lesson of its own, outside the numbered course
  assert.ok(QUICK_START.steps.length >= 8 && QUICK_START.practice.length >= 4 && QUICK_START.practice.every((s) => INTERACTIVE_TYPES.includes(s.type)));
  assert.equal(getLesson('l00-quick'), QUICK_START);
  assert.equal(getLesson('l05-sets').number, 5);
});

test('lesson and step ids are unique', () => {
  const lids = LESSONS.map((l) => l.id);
  assert.equal(new Set(lids).size, lids.length);
  const sids = allSteps().map(({ s }) => s.id);
  assert.equal(new Set(sids).size, sids.length);
  assert.equal(getStep(sids[7]).step.id, sids[7]);
});

test('every step has a valid type, pose, text, diagram and ui target', () => {
  for (const { lesson: l, s } of allSteps()) {
    assert.ok(STEP_TYPES.includes(s.type), where(l, s));
    assert.ok(POSES.includes(s.pose), `${where(l, s)} pose ${s.pose}`);
    if (s.poseRight) assert.ok(POSES.includes(s.poseRight));
    if (s.poseWrong) assert.ok(POSES.includes(s.poseWrong));
    assert.ok(nonEmpty(s.text), where(l, s));
    assert.ok(s.text.length <= 300, `${where(l, s)} bubble too long (${s.text.length})`);
    if (s.diagram) assert.ok(DIAGRAMS.includes(s.diagram), `${where(l, s)} diagram ${s.diagram}`);
    if (s.ui) assert.ok(UI_TARGETS.includes(s.ui.point), `${where(l, s)} ui ${s.ui.point}`);
    if (s.type === 'show') assert.ok(s.groups?.length, `${where(l, s)} show needs groups`);
    if (s.type === 'game') assert.ok(SCRIPTS[s.script], `${where(l, s)} script`);
    if (INTERACTIVE_TYPES.includes(s.type)) assert.ok(nonEmpty(s.hint), `${where(l, s)} needs a hint`);
  }
});

test('every tile field holds valid kinds, physically possible counts', () => {
  for (const { lesson: l, s } of allSteps()) {
    const w = where(l, s);
    if (s.tiles) { assert.ok(isKindArr(s.tiles), w); assertPhysical(s.tiles, w); }
    if (s.highlight) assert.ok(s.highlight.every((i) => i >= 0 && i < s.tiles.length), `${w} highlight`);
    for (const g of s.groups || []) { assert.ok(isKindArr(g.tiles) && g.tiles.length, w); }
    for (const c of s.choices || []) { if (c.tiles) assert.ok(isKindArr(c.tiles), w); if (c.kinds) assert.ok(isKindArr(c.kinds), w); }
    for (const m of s.melds || []) assert.ok(isKindArr(m.kinds), w);
    if (s.hand && s.type !== 'score') { assert.ok(isKindArr(s.hand), w); assertPhysical([...s.hand, ...meldTiles(s.melds), ...(s.discard ? [s.discard] : [])], w); }
    if (s.pool) { assert.ok(isKindArr(s.pool), w); assertPhysical(s.pool, w); }
    if (s.type === 'score') {
      const h = s.hand;
      assert.ok(isKindArr(h.concealed) && isKindArr(h.bonus) && ALL_KINDS.includes(h.winTile), w);
      assertPhysical([...h.concealed, ...meldTiles(h.melds), ...h.bonus], w);
    }
    // inline [[kind]] markup anywhere in the step's strings
    for (const str of collectStrings(s)) for (const m of str.matchAll(/\[\[([^\]]+)\]\]/g)) assert.ok(ALL_KINDS.includes(m[1]), `${w} inline ${m[1]}`);
  }
});

test('choice steps (quiz, claim, score) have exactly one correct answer and feedback on every choice', () => {
  for (const { lesson: l, s } of allSteps()) {
    if (!['quiz', 'claim', 'score'].includes(s.type)) continue;
    const w = where(l, s);
    assert.ok(s.choices.length >= 2, w);
    assert.equal(s.choices.filter((c) => c.correct).length, 1, `${w} must have exactly one correct choice`);
    for (const c of s.choices) { assert.ok(nonEmpty(c.text), w); assert.ok(nonEmpty(c.feedback), `${w} feedback`); }
    s.choices.forEach((c, i) => assert.equal(checkAnswer(s, i).correct, !!c.correct, w));
  }
});

test('pick steps: valid answer indices and feedback', () => {
  for (const { lesson: l, s } of allSteps()) {
    if (s.type !== 'pick') continue;
    const w = where(l, s);
    assert.ok(s.answer.length >= 1 && new Set(s.answer).size === s.answer.length, w);
    assert.ok(s.answer.every((i) => Number.isInteger(i) && i >= 0 && i < s.hand.length), w);
    assert.ok(nonEmpty(s.feedback.right) && nonEmpty(s.feedback.wrong), w);
    for (const i of Object.keys(s.feedback.tiles || {})) assert.ok(!s.answer.includes(Number(i)) && Number(i) < s.hand.length, `${w} tile note ${i}`);
    assert.equal(checkAnswer(s, s.answer).correct, true, w);
    assert.equal(checkAnswer(s, [...s.answer].reverse()).correct, true, w);
    const wrongIdx = s.hand.findIndex((_, i) => !s.answer.includes(i));
    if (wrongIdx >= 0) assert.equal(checkAnswer(s, [...s.answer, wrongIdx]).correct, false, w);
    if (s.answer.length > 1) assert.equal(checkAnswer(s, s.answer.slice(1)).correct, false, w);
  }
});

/** all multisets of `size` tiles from pool */
function subsets(pool, size) {
  const out = new Set();
  const rec = (start, acc) => {
    if (acc.length === size) { out.add(sortKinds(acc).join(',')); return; }
    for (let i = start; i < pool.length; i++) rec(i + 1, [...acc, pool[i]]);
  };
  rec(0, []);
  return [...out].map((x) => x.split(','));
}

test('build steps: answers are valid, reachable, sorted, and complete', () => {
  for (const { lesson: l, s } of allSteps()) {
    if (s.type !== 'build') continue;
    const w = where(l, s);
    assert.ok(BUILD_GOALS.includes(s.goal), w);
    assert.ok(nonEmpty(s.feedback.right) && nonEmpty(s.feedback.wrong), w);
    for (const a of s.answers) {
      assert.equal(a.length, s.size, w);
      assert.deepEqual(a, sortKinds(a), `${w} answers must be sorted`);
      const pc = countKinds(s.pool);
      for (const [k, n] of Object.entries(countKinds(a))) assert.ok((pc[k] || 0) >= n, `${w} answer not in pool`);
      if (s.goal !== 'hand') assert.equal(diagnoseSet(a, s.goal), null, `${w} answer is not a ${s.goal}`);
    }
    if (s.goal !== 'hand') {
      const valid = subsets(s.pool, s.size).filter((sub) => diagnoseSet(sub, s.goal) === null).map((x) => x.join(','));
      assert.deepEqual(valid.sort(), s.answers.map((a) => a.join(',')).sort(), `${w}: answers must list every valid ${s.goal}`);
    }
    // checkAnswer accepts pool indices of the first answer
    const used = new Set();
    const idx = s.answers[0].map((k) => { const i = s.pool.findIndex((p, j) => p === k && !used.has(j)); used.add(i); return i; });
    assert.equal(checkAnswer(s, idx).correct, true, w);
  }
});

test('discard and claim steps are well formed', () => {
  for (const { lesson: l, s } of allSteps()) {
    const w = where(l, s);
    if (s.type === 'discard') {
      assert.equal(s.hand.length, 14 - 3 * (s.melds || []).length, `${w} hand size`);
      assert.ok(s.best.length >= 1 && s.best.every((k) => s.hand.includes(k)), w);
      assert.ok(nonEmpty(s.feedback.right) && nonEmpty(s.feedback.wrong), w);
      for (const k of Object.keys(s.feedback.kinds || {})) assert.ok(s.hand.includes(k) && !s.best.includes(k), `${w} note for ${k}`);
      assert.equal(checkAnswer(s, s.best[0]).correct, true);
      assert.equal(checkAnswer(s, s.hand.indexOf(s.best[0])).correct, true);
      const other = s.hand.find((k) => !s.best.includes(k));
      assert.equal(checkAnswer(s, other).correct, false);
    }
    if (s.type === 'claim') {
      assert.equal(s.hand.length, 13 - 3 * (s.melds || []).length, `${w} hand size`);
      assert.ok(FROM.includes(s.from) && ALL_KINDS.includes(s.discard), w);
      assert.ok(s.choices.some((c) => c.action === 'pass'), `${w} must offer pass`);
      const hc = countKinds(s.hand);
      for (const c of s.choices) {
        assert.ok(CLAIM_ACTIONS.includes(c.action), w);
        if (c.action === 'chow') {
          assert.equal(s.from, 'left', `${w}: chow only from the left`);
          const k = sortKinds(c.kinds);
          assert.equal(diagnoseSet(k, 'chow'), null, w);
          assert.ok(k.includes(s.discard), w);
          const rest = [...k]; rest.splice(rest.indexOf(s.discard), 1);
          for (const [kk, n] of Object.entries(countKinds(rest))) assert.ok((hc[kk] || 0) >= n, `${w} chow tiles not in hand`);
        }
        if (c.action === 'pung') assert.ok((hc[s.discard] || 0) >= 2, `${w} pung needs a pair in hand`);
        if (c.action === 'kong') assert.ok((hc[s.discard] || 0) >= 3, `${w} kong needs three in hand`);
      }
      // the claim bar must offer every legal chow/pung option (no "trick" omissions)
      if ((hc[s.discard] || 0) >= 2) assert.ok(s.choices.some((c) => c.action === 'pung'), `${w} pung is legal but not offered`);
      if (s.from === 'left' && isSuited(s.discard)) {
        const r = rankOf(s.discard);
        for (const d of [-2, -1, 0]) {
          const run = [0, 1, 2].map((j) => offset(s.discard, d + j));
          if (run.some((x) => !x)) continue;
          const need = run.filter((x) => x !== s.discard);
          if (need.every((x) => hc[x])) assert.ok(s.choices.some((c) => c.action === 'chow' && sortKinds(c.kinds).join() === run.join()), `${w} chow ${run} legal but not offered`);
        }
        void r; void suitOf;
      }
    }
  }
});

test('score steps: totals match breakdown and the correct choice', () => {
  for (const { lesson: l, s } of allSteps()) {
    if (s.type !== 'score') continue;
    const w = where(l, s);
    assert.equal(s.breakdown.reduce((a, b) => a + b.faan, 0), s.faan, `${w} breakdown sum`);
    assert.equal(s.choices.find((c) => c.correct).value, s.faan, w);
    assert.equal(new Set(s.choices.map((c) => c.value)).size, s.choices.length, `${w} duplicate choice values`);
    const h = s.hand;
    assert.ok(h.concealed.includes(h.winTile), `${w} concealed must include the winning tile`);
    assert.equal(h.concealed.length, 14 - 3 * h.melds.length, `${w} hand size`);
    assert.ok(['wE', 'wS', 'wW', 'wN'].includes(h.seatWind) && ['wE', 'wS', 'wW', 'wN'].includes(h.roundWind));
    assert.ok(h.seat >= 0 && h.seat <= 3);
  }
});

test('teacher, glossary and scoring reference', () => {
  assert.equal(TEACHER.zh, '孔子');
  for (const p of POSES) assert.ok(nonEmpty(TEACHER.poses[p].label) && nonEmpty(TEACHER.poses[p].clip));
  const used = new Set(allSteps().map(({ s }) => s.pose));
  for (const p of used) assert.ok(POSES.includes(p));
  const ids = GLOSSARY.map((g) => g.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(GLOSSARY.length >= 30);
  for (const g of GLOSSARY) {
    assert.ok(nonEmpty(g.en) && nonEmpty(g.meaning), g.id);
    if (g.tiles) assert.ok(isKindArr(g.tiles), g.id);
    if (g.lesson) assert.ok(getLesson(g.lesson), g.id);
  }
  const sorted = [...GLOSSARY].sort((a, b) => a.en.localeCompare(b.en));
  assert.deepEqual(GLOSSARY.map((g) => g.id), sorted.map((g) => g.id));
  assert.ok(SCORING_REFERENCE.sections.length >= 4);
  for (const sec of SCORING_REFERENCE.sections) {
    assert.ok(sec.items.length > 0, sec.title);
    for (const it of sec.items) { assert.ok(nonEmpty(it.name) && nonEmpty(it.explain)); assert.ok(isKindArr(it.example)); }
  }
  assert.deepEqual(SCORING_REFERENCE.points.table.slice(0, 4).map((r) => r.points), [1, 2, 4, 8]);
});

test('guided game script is a complete, physically valid deal', () => {
  const g = SCRIPTS['first-game'];
  assert.deepEqual(g.hands.map((h) => h.length), [14, 13, 13, 13]);
  const all = [...g.hands.flat(), ...g.wall];
  assert.equal(all.length, 144);
  assertPhysical(all, 'first game');
  for (const m of g.moves) {
    assert.ok(m.seat >= 0 && m.seat <= 3);
    if (m.guided) assert.equal(m.seat, g.human);
    if (m.pose) assert.ok(POSES.includes(m.pose));
    if (m.ui) assert.ok(UI_TARGETS.includes(m.ui.point));
    if (m.guided) assert.ok(nonEmpty(m.say) && nonEmpty(m.wrong), 'guided moves need say + wrong');
  }
});

test('engineWallOrder deals the scripted hands in the engine\'s dealing order', async () => {
  const { engineWallOrder } = await import('../../src/learn/index.js');
  const g = SCRIPTS['first-game'];
  const w = engineWallOrder();
  assert.equal(w.length, 144);
  assert.equal(new Set(w.map((t) => t.id)).size, 144);
  const hands = [[], [], [], []];
  for (let r = 0; r < 13; r++) for (let i = 0; i < 4; i++) hands[i].push(w.shift().kind);
  hands[0].push(w.shift().kind);
  hands.forEach((h, i) => assert.deepEqual(sortKinds(h), sortKinds(g.hands[i])));
  assert.deepEqual(w.map((t) => t.kind), g.wall);
});
