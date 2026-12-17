// Public engine API (see CONTRACT.md and docs/ENGINE.md).
export * from './tiles.js';
export { decompose, isWinningHand, isWinningCounts, isStandardComplete, waits, shanten, shantenCounts, shantenStandard,
  shantenThirteenOrphans, shantenSevenPairs, ukeire, discardOptions, bestPartialSplit, toCounts, fromCounts,
  KIND_INDEX, INDEX_KIND, N_KINDS, ORPHAN_INDICES, meldSetCount, concealedSizeForWin, standardSplits,
  isThirteenOrphansCounts, isSevenPairsCounts, SPECIAL_SHAPES } from './hand.js';
export { scoreHand, analyseHand, evaluateItems, normaliseInput } from './scoring.js';
export { createGame, Game } from './game.js';
export { HK_RULES, HK_SCORING_ITEMS, HK_DEFAULT_OPTIONS, POINTS_TABLES } from './rules/hk.js';
