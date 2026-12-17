// Rank ladder: 10級 (10 kyu) … 1級, then 初段 (shodan) … 十段 (10 dan).
// Pure functions only — no storage, no DOM. Rules are documented in docs/RANKING.md.

const KYU_ZH = ['十', '九', '八', '七', '六', '五', '四', '三', '二', '一'];
const DAN_ZH = ['初', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
const DAN_JA = ['Shodan', 'Nidan', 'Sandan', 'Yondan', 'Godan', 'Rokudan', 'Nanadan', 'Hachidan', 'Kudan', 'Jūdan'];
const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th'];
// points needed inside each rank to promote (index 0 = 10 kyu … 19 = 10 dan; the top rank has no ceiling)
const KYU_TARGET = [20, 20, 20, 40, 40, 60, 60, 80, 100, 100];
const DAN_TARGET = [400, 800, 1200, 1600, 2000, 2400, 2800, 3200, 3600, null];

/** The full ladder, lowest first. */
export const RANKS = [
  ...KYU_ZH.map((zh, i) => ({
    index: i, tier: 'kyu', level: 10 - i, zh: `${zh}級`, en: `${10 - i} Kyu`, reading: `${10 - i}-kyū`,
    target: KYU_TARGET[i], start: 0, canDemote: false,
  })),
  ...DAN_ZH.map((zh, i) => ({
    index: 10 + i, tier: 'dan', level: i + 1, zh: `${zh}段`, en: `${ORD[i]} Dan`, reading: DAN_JA[i],
    target: DAN_TARGET[i], start: DAN_TARGET[i] ? DAN_TARGET[i] / 2 : 1800, canDemote: true,
  })),
];
export const TOP_RANK = RANKS.length - 1;

export const rankInfo = (index) => RANKS[Math.max(0, Math.min(TOP_RANK, index | 0))];
/** e.g. "初段 Shodan (1st Dan)" or "10級 10 Kyu" */
export function rankName(index, { long = false } = {}) {
  const r = rankInfo(index);
  if (r.tier === 'kyu') return `${r.zh} ${r.en}`;
  return long ? `${r.zh} ${r.reading} (${r.en})` : `${r.zh} ${r.reading}`;
}

export const DIFFICULTY_GAIN = { easy: 0.5, normal: 1, hard: 1.5 };
export const DIFFICULTY_LOSS = { easy: 1.25, normal: 1, hard: 0.75 };
export const LENGTH_MULT = { east: 1, full: 2 };

function avgMult(difficulty, table) {
  const list = Array.isArray(difficulty) ? difficulty : [difficulty ?? 'normal'];
  const vals = list.map((d) => table[d] ?? 1);
  return vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
}

/** Raw placement points before multipliers, for a player at `rankIndex`. */
export function basePoints(placement, rankIndex) {
  const r = rankInfo(rankIndex);
  if (r.tier === 'kyu') return [60, 30, 10, 0][placement - 1];
  const penalty = Math.min(120, 20 + 10 * r.level); // 初段 30, 二段 40 … capped
  return [60, 30, 0, -penalty][placement - 1];
}

/** Points this game is worth (rounded), given placement 1..4, difficulty (string or array per opponent), length. */
export function pointsFor({ placement, difficulty = 'normal', length = 'east' }, rankIndex) {
  if (![1, 2, 3, 4].includes(placement)) throw new Error(`placement must be 1..4, got ${placement}`);
  const base = basePoints(placement, rankIndex);
  const lm = LENGTH_MULT[length] ?? 1;
  const dm = base >= 0 ? avgMult(difficulty, DIFFICULTY_GAIN) : avgMult(difficulty, DIFFICULTY_LOSS);
  return Math.round(base * lm * dm);
}

export const defaultRank = () => ({ index: 0, points: 0, peak: 0 });

/**
 * Apply one finished game to a profile (pure: returns a new profile).
 * @returns {{ profile, change: { before, after, delta }, promoted: boolean, demoted: boolean }}
 */
export function applyGameResult(profile, result) {
  const before = { ...defaultRank(), ...(profile?.rank || {}) };
  const r = rankInfo(before.index);
  const delta = pointsFor(result, before.index);
  let index = before.index, points = before.points + delta, promoted = false, demoted = false;

  if (r.target != null && points >= r.target) {
    index = before.index + 1; points = rankInfo(index).start; promoted = true;
  } else if (points < 0) {
    if (r.canDemote) {
      index = before.index - 1; points = rankInfo(index).start; demoted = true;
    } else points = 0; // beginner protection: kyu ranks never drop
  }
  const after = { index, points, peak: Math.max(before.peak ?? 0, index) };
  const entry = {
    date: result.date ?? new Date().toISOString(), placement: result.placement,
    difficulty: result.difficulty ?? 'normal', length: result.length ?? 'east',
    score: result.score ?? null, delta, rankBefore: before.index, rankAfter: index, promoted, demoted,
  };
  const history = [entry, ...((profile && profile.history) || [])].slice(0, 200);
  const stats = { ...((profile && profile.stats) || {}) };
  stats.games = (stats.games || 0) + 1;
  stats.placements = [...(stats.placements || [0, 0, 0, 0])];
  stats.placements[result.placement - 1]++;
  return {
    profile: { ...(profile || {}), rank: after, history, stats },
    change: { before, after, delta },
    promoted, demoted,
  };
}

/** 0..1 progress through the current rank (for the ladder bar). */
export function rankProgress(rank) {
  const r = rankInfo(rank.index);
  if (r.target == null) return 1;
  return Math.max(0, Math.min(1, rank.points / r.target));
}
