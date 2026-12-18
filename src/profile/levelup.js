// Gentle level-ups: after a few good games Master Kong suggests the next step, once at a time.
// Steps: Easy → Normal opponents, Normal → Hard, then the real Hong Kong minimum of 3 faan.
// A "not yet" snoozes that suggestion for 3 more ranked games.

const NEXT_DIFF = { easy: 'normal', normal: 'hard' };
const DIFF_NAME = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };
const mainDiff = (d) => (Array.isArray(d) ? d[0] : d) || 'easy';

/**
 * Returns null or { id, text, apply: { setting, value }, label }.
 * profile: the stored profile (history newest first, stats, settings, levelUps).
 */
export function levelUpSuggestion(p) {
  const s = p.settings || {};
  const hist = p.history || [];
  const st = p.stats || {};
  const lu = p.levelUps || {};
  const games = st.games || hist.length;
  const snoozed = (id) => lu[id] && (lu[id].done || games < (lu[id].until || 0));
  const cur = s.difficulty || 'easy';

  // 1. harder opponents: the last 3 ranked games at the current level, averaging 2nd place or better
  const next = NEXT_DIFF[cur];
  if (next && !snoozed(`diff-${next}`)) {
    const recent = hist.filter((g) => mainDiff(g.difficulty) === cur).slice(0, 3);
    const avg = recent.reduce((a, g) => a + g.placement, 0) / (recent.length || 1);
    if (recent.length === 3 && avg <= 2) {
      return {
        id: `diff-${next}`,
        label: `Try ${DIFF_NAME[next]} opponents`,
        apply: { setting: 'difficulty', value: next },
        text: `You have done very well against ${DIFF_NAME[cur]} opponents: your last three games averaged **${avg <= 1.5 ? 'better than second' : 'second'} place**. Shall we try **${DIFF_NAME[next]}** opponents? They make fewer mistakes, so every win means more, and harder games earn more rank points.`,
      };
    }
  }

  // 2. a real Hong Kong table: 3 faan minimum, once you have won a few hands and scored 3 faan
  if ((s.minFaan ?? 1) < 3 && !snoozed('faan3') && (st.handsWon || 0) >= 8 && (st.bestFaan || 0) >= 3) {
    return {
      id: 'faan3',
      label: 'Play with a 3 faan minimum',
      apply: { setting: 'minFaan', value: 3 },
      text: `You have won **${st.handsWon} hands** and scored **${st.bestFaan} faan** in one. You are ready for a real Hong Kong table: a hand needs **at least 3 faan** to win. Plan for a valuable hand, such as one suit, all pungs or dragon pungs, rather than any quick win.`,
    };
  }
  return null;
}

/** Record the answer: accepted suggestions never return; "not yet" waits 3 more games. */
export function answerLevelUp(store, id, accepted) {
  store.update((p) => {
    p.levelUps ||= {};
    const games = p.stats?.games || 0;
    p.levelUps[id] = accepted ? { done: true } : { until: games + 3 };
    return p;
  });
}

/** Win rate (0-1) over a list of hand records { w: 1|0 }. */
export const winRate = (hands) => (hands.length ? hands.filter((x) => x.w).length / hands.length : 0);
