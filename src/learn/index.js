// Lessons package (agent C). Pure data + one pure helper. See FORMAT.md.
import l01 from './lessons/01-welcome.js';
import l02 from './lessons/02-suits.js';
import l03 from './lessons/03-honours.js';
import l04 from './lessons/04-bonus.js';
import l05 from './lessons/05-sets.js';
import l06 from './lessons/06-winning.js';
import l07 from './lessons/07-turns.js';
import l08 from './lessons/08-claiming.js';
import l09 from './lessons/09-scoring.js';
import l10 from './lessons/10-big-hands.js';
import l11 from './lessons/11-strategy.js';
import l12 from './lessons/12-first-game.js';
import l13 from './lessons/13-second-game.js';
import QUICK_START, { QUICK_START_NEXT } from './quick-start.js';
import { FIRST_GAME, scriptedTiles, engineWallOrder } from './scripts/first-game.js';
import { SECOND_GAME } from './scripts/second-game.js';

export { TEACHER, POSES } from './teacher.js';
export { GLOSSARY } from './glossary.js';
export { SCORING_REFERENCE } from './reference.js';
export { checkAnswer, diagnoseSet } from './check.js';
export { scriptedTiles, engineWallOrder, QUICK_START, QUICK_START_NEXT };

export const LESSONS = [l01, l02, l03, l04, l05, l06, l07, l08, l09, l10, l11, l12, l13];
export const SCRIPTS = { 'first-game': FIRST_GAME, 'second-game': SECOND_GAME };

export const getLesson = (idOrNumber) => LESSONS.find((l) => l.id === idOrNumber || l.number === idOrNumber) || (idOrNumber === QUICK_START.id ? QUICK_START : null);
export function getStep(stepId) {
  for (const l of [QUICK_START, ...LESSONS]) for (const s of [...l.steps, ...l.practice]) if (s.id === stepId) return { lesson: l, step: s };
  return null;
}
export * from './schema.js';
