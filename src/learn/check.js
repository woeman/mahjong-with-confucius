// Pure answer checking for interactive lesson steps (see FORMAT.md "checkAnswer").
import { sortKinds, isSuited, isHonor, suitOf, rankOf } from '../engine/tiles.js';

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Why is this group of kinds not a valid set of the wanted shape? Returns a reason key or null. */
export function diagnoseSet(kinds, goal) {
  const k = sortKinds(kinds);
  const allSame = k.every((x) => x === k[0]);
  if (goal === 'pair') return k.length !== 2 ? 'wrongCount' : allSame ? null : 'notSame';
  if (goal === 'pung') return k.length !== 3 ? 'wrongCount' : allSame ? null : 'notSame';
  if (goal === 'kong') return k.length !== 4 ? 'wrongCount' : allSame ? null : 'notSame';
  if (goal === 'chow' || goal === 'set') {
    if (k.length !== 3) return 'wrongCount';
    if (goal === 'set' && allSame) return null;
    if (k.some(isHonor)) return 'honourChow';
    if (!k.every(isSuited) || new Set(k.map(suitOf)).size !== 1) return 'notSameSuit';
    const r = k.map(rankOf);
    return r[1] === r[0] + 1 && r[2] === r[1] + 1 ? null : 'notConsecutive';
  }
  return null;
}

const RIGHT_POSE = (s) => s.poseRight || 'proud';
const WRONG_POSE = (s) => s.poseWrong || 'thinking';

export function checkAnswer(step, answer) {
  const ok = (feedback) => ({ correct: true, feedback, pose: RIGHT_POSE(step) });
  const no = (feedback, reveal) => ({ correct: false, feedback, pose: WRONG_POSE(step), reveal });
  switch (step.type) {
    case 'quiz': case 'claim': case 'score': {
      const correctIdx = step.choices.findIndex((c) => c.correct);
      const c = step.choices[answer];
      if (!c) return no('Choose one of the answers.', correctIdx);
      return c.correct ? ok(c.feedback) : no(c.feedback, correctIdx);
    }
    case 'pick': {
      const sel = [...new Set(answer)].sort((a, b) => a - b);
      const want = [...step.answer].sort((a, b) => a - b);
      if (same(sel, want)) return ok(step.feedback.right);
      const extra = sel.find((i) => !want.includes(i));
      const tileWhy = extra != null && step.feedback.tiles && step.feedback.tiles[extra];
      const missing = want.length - sel.filter((i) => want.includes(i)).length;
      let msg = tileWhy || step.feedback.wrong;
      if (!tileWhy && extra == null && missing > 0) msg = `${step.feedback.wrong} (You still need ${missing} more.)`;
      return no(msg, want);
    }
    case 'build': {
      const kinds = sortKinds(answer.map((i) => step.pool[i]));
      if (step.answers.some((a) => same(sortKinds(a), kinds))) return ok(step.feedback.right);
      const goal = step.goal === 'hand' ? null : step.goal;
      const reason = kinds.length !== step.size ? 'wrongCount' : goal ? diagnoseSet(kinds, goal) : 'notWinning';
      const reasons = step.feedback.reasons || {};
      return no((reason && reasons[reason]) || step.feedback.wrong, step.answers[0]);
    }
    case 'discard': {
      const kind = typeof answer === 'number' ? step.hand[answer] : answer;
      if (step.best.includes(kind)) return ok(step.feedback.right);
      return no((step.feedback.kinds && step.feedback.kinds[kind]) || step.feedback.wrong, step.best);
    }
    default:
      return { correct: true, feedback: '', pose: step.pose };
  }
}
