// @ts-nocheck
// Hong Kong Old Style (香港麻雀 / 廣東牌) ruleset. Everything HK-specific lives here:
// tile set, claim rules, special shapes, scoring items (data + detectors), faan → points table,
// payments, options, dealer rotation and game length. See docs/RULES-HK.md for sources.

import { buildTileSet, isBonus, isDragon, isWind, isHonor, isTerminal, suitOf, rankOf, WINDS, BONUS_INFO,
  nameOf, describe } from '../tiles.js';

// ---------------------------------------------------------------------------
// Options

export const HK_DEFAULT_OPTIONS = Object.freeze({
  minFaan: 3,               // 三番起糊. Family games may use 0 or 1.
  maxFaan: 10,              // the limit (爆棚 / 滿糊). 10 is the most common cap; 13 is also used; 8 in some homes.
  pointsTable: 'halfSpicy', // 'halfSpicy' (半辣, default) | 'fullSpicy' (全辣, 2^faan) | array of points by faan
  payment: 'discarderPaysAll', // 'discarderPaysAll' (全銃, 包) | 'halfShared' (半銃: discarder pays half, others a quarter each)
  sevenPairs: false,        // 七對子 is not part of classic HK Old Style; Wikipedia lists it as a 4-faan variant.
  sevenPairsFaan: 4,
  eightFlowersWin: true,    // 八仙過海: collecting all 8 bonus tiles is an instant limit win.
  flowerReplacementWin: true, // 槓上開花 also when the winning tile is a replacement for a flower (Wikipedia)
  dealerRepeatOnDraw: true, // 和局連莊: after an exhaustive draw the dealer deals again
  deadWall: 0,              // tiles kept back at the end of the wall (0 = play until the wall is empty)
  length: 'east',           // 'east' (東風圈 only) | 'full' (four rounds)
  startingScore: 0,
  maxHands: 0,              // safety cap on hands per game (0 = no cap)
});

// ---------------------------------------------------------------------------
// Points tables (faan → base points). Source: Wikipedia, Hong Kong mahjong scoring rules.
export const POINTS_TABLES = Object.freeze({
  halfSpicy: [1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128, 192, 256, 384],
  fullSpicy: [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096, 8192],
});

// ---------------------------------------------------------------------------
// Scoring helpers on the context built by scoring.js
const isPungish = (m) => m.type === 'pung' || m.type === 'kong';
const pungsOf = (ctx) => ctx.melds.filter(isPungish);
const pungKinds = (ctx) => pungsOf(ctx).map((m) => m.kinds[0]);
const standard = (ctx) => ctx.shape === 'standard';
const tileList = (kinds) => kinds.map((k) => `${nameOf(k)} (${describe(k).zh})`).join(', ');
const windName = (w) => nameOf(w).replace(' Wind', '');

/** suits used (set of 'm','p','s') and whether honours appear, over every tile of the hand. */
const suitsUsed = (ctx) => new Set(ctx.allKinds.filter((k) => suitOf(k)).map(suitOf));
const hasHonours = (ctx) => ctx.allKinds.some(isHonor);
const ownBonus = (ctx, group) => ctx.bonus.filter((b) => BONUS_INFO[b]?.group === group && BONUS_INFO[b].seat === ctx.seat);
const groupComplete = (ctx, group) => ctx.bonus.filter((b) => BONUS_INFO[b]?.group === group).length === 4;

// Example helper: a scoreHand input for the item's example.
const ex = (hand, extra = {}) => ({ hand, input: { seatWind: 'wE', roundWind: 'wE', seat: 0, selfDrawn: false, bonus: [], ...extra } });

// ---------------------------------------------------------------------------
// Scoring items. `detect(ctx)` returns false/0 (absent), true (once), a number (times) or an
// array of notes (one instance each). `excludes`: ids removed when this item applies.
// `limit: true` items are limit hands: only the single highest limit item is scored.

export const HK_SCORING_ITEMS = [
  // --- winning conditions -------------------------------------------------
  {
    id: 'selfDrawn', name: 'Self-drawn', zh: '自摸', faan: 1, group: 'How you won',
    definition: 'The winning tile was drawn from the wall by the winner (including a replacement tile).',
    explain: 'You drew your winning tile yourself instead of taking someone\'s discard. Everyone else pays you.',
    detect: (ctx) => !!ctx.selfDrawn,
    ...ex('123m 456m 789p 234s 55s', { selfDrawn: true, winTile: 's5' }),
  },
  {
    id: 'concealedHand', name: 'Concealed hand', zh: '門前清', faan: 1, group: 'How you won',
    definition: 'No melds were exposed by claiming discards before the win (concealed kongs are allowed). Not awarded to hands that are concealed by definition (limit hands, seven pairs).',
    explain: 'You built your whole hand yourself without calling "pung" or "chow" on anyone\'s discards.',
    detect: (ctx) => ctx.concealedHand && standard(ctx),
    ...ex('123m 456m 789p 234s 55s', { winTile: 's5' }),
  },
  {
    id: 'lastTile', name: 'Win on the last tile', zh: '海底撈月', faan: 1, group: 'How you won',
    definition: 'The winning tile is the last tile of the wall, or the discard made after the last tile was drawn.',
    explain: '"Fishing the moon from the bottom of the sea": you won with the very last tile of the game.',
    detect: (ctx) => !!ctx.lastTile,
    ...ex('123m 456m 789p 234s 55s', { lastTile: true, winTile: 's5' }),
  },
  {
    id: 'kongReplacement', name: 'Win on a replacement tile', zh: '槓上開花', faan: 1, group: 'How you won',
    definition: 'Self-drawn win on the replacement tile taken after declaring a kong (or, by default, after setting aside a flower). Also scores self-drawn.',
    explain: '"Flower blooming on the kong": after a kong (or a flower) you draw a spare tile from the back of the wall, and it is the one you needed.',
    detect: (ctx) => !!ctx.kongReplacement || (!!ctx.flowerReplacement && ctx.options.flowerReplacementWin),
    hand: '123m 456p 789s 55s',
    input: { seatWind: 'wE', roundWind: 'wE', seat: 0, selfDrawn: true, kongReplacement: true, winTile: 's5', bonus: [],
      melds: [{ type: 'kong', kinds: ['s2', 's2', 's2', 's2'], concealed: true }] },
  },
  {
    id: 'doubleKong', name: 'Win on a kong after a kong', zh: '槓上槓', faan: 8, group: 'How you won',
    excludes: ['kongReplacement'],
    definition: 'Self-drawn win on a replacement tile, where the kong before it was itself made with a replacement tile (two kongs in a row).',
    explain: 'You declared a kong, the spare tile let you declare another kong, and that second spare tile won the hand. Very rare!',
    detect: (ctx) => !!ctx.kongOnKong,
    hand: '456p 789s 55s',
    input: { seatWind: 'wE', roundWind: 'wE', seat: 0, selfDrawn: true, kongReplacement: true, kongOnKong: true, winTile: 's5', bonus: [],
      melds: [{ type: 'kong', kinds: ['s2', 's2', 's2', 's2'], concealed: true }, { type: 'kong', kinds: ['m3', 'm3', 'm3', 'm3'], concealed: true }] },
  },
  {
    id: 'robbingKong', name: 'Robbing the kong', zh: '搶槓', faan: 1, group: 'How you won',
    definition: 'Winning on the tile another player adds to their exposed pung to make a kong.',
    explain: 'Someone tried to turn their pung into a kong with the very tile you needed, so you "robbed" it to win.',
    detect: (ctx) => !!ctx.robbingKong,
    ...ex('123m 456m 789p 234s 55s', { robbingKong: true, winTile: 'm2' }),
  },
  // --- hand patterns --------------------------------------------------------
  {
    id: 'allChows', name: 'All chows', zh: '平糊', faan: 1, group: 'Hand patterns',
    definition: 'All four sets are chows (runs). The pair may be anything.',
    explain: 'Every set in your hand is a run of three in a row, like 3-4-5.',
    detect: (ctx) => standard(ctx) && ctx.melds.every((m) => m.type === 'chow'),
    ...ex('123m 456m 789p 234s 55s', { winTile: 's5' }),
  },
  {
    id: 'allPungs', name: 'All pungs', zh: '對對糊', faan: 3, group: 'Hand patterns',
    definition: 'All four sets are pungs or kongs (three or four of a kind), plus a pair.',
    explain: 'Every set in your hand is three (or four) of the same tile — no runs at all.',
    detect: (ctx) => standard(ctx) && ctx.melds.every(isPungish),
    hand: '999p 555s SSS RR',
    input: { seatWind: 'wE', roundWind: 'wE', seat: 0, selfDrawn: false, winTile: 'dR', bonus: [],
      melds: [{ type: 'pung', kinds: ['m2', 'm2', 'm2'], concealed: false }] },
  },
  {
    id: 'mixedOneSuit', name: 'Mixed one suit', zh: '混一色', faan: 3, group: 'Hand patterns',
    definition: 'Tiles from only one suit plus honour tiles (winds/dragons), with at least one honour.',
    explain: 'Your hand uses just one of the three suits, mixed with some winds or dragons.',
    detect: (ctx) => suitsUsed(ctx).size === 1 && hasHonours(ctx),
    ...ex('123m 456m 789m 222m SS', { winTile: 'wS' }),
  },
  {
    id: 'allOneSuit', name: 'All one suit', zh: '清一色', faan: 7, group: 'Hand patterns', excludes: ['mixedOneSuit'],
    definition: 'Every tile is from one suit; no honours.',
    explain: 'Your whole hand is one suit — for example only Dots. A beautiful, valuable hand.',
    detect: (ctx) => suitsUsed(ctx).size === 1 && !hasHonours(ctx),
    ...ex('123p 345p 567p 789p 99p', { winTile: 'p9' }),
  },
  {
    id: 'mixedOrphans', name: 'Mixed terminals and honours', zh: '混么九', faan: 1, group: 'Hand patterns',
    definition: 'Every set and the pair is made of 1s, 9s and honours only, with both terminals and honours present. This is always also All pungs (+3), so it is worth 4 in total.',
    explain: 'Your hand has only 1s, 9s, winds and dragons, all in pungs and a pair.',
    detect: (ctx) => standard(ctx) && ctx.allKinds.every((k) => isTerminal(k) || isHonor(k)) && hasHonours(ctx) && ctx.allKinds.some(isTerminal),
    hand: '999p SSS NNN 99s',
    input: { seatWind: 'wE', roundWind: 'wE', seat: 0, selfDrawn: false, winTile: 's9', bonus: [],
      melds: [{ type: 'pung', kinds: ['m1', 'm1', 'm1'], concealed: false }] },
  },
  {
    id: 'sevenPairs', name: 'Seven pairs', zh: '七對子', faan: 4, group: 'Hand patterns', optional: 'sevenPairs',
    definition: 'Seven different pairs (four of a kind does not count as two pairs). Only when the "seven pairs" option is on; not part of classic HK Old Style.',
    explain: 'Instead of sets, you collected seven pairs. (A house rule — only if your table plays it.)',
    detect: (ctx) => ctx.shape === 'sevenPairs',
    faanOf: (ctx) => ctx.options.sevenPairsFaan,
    ...ex('11m 33m 55p 77p 99s EE RR', { winTile: 'dR' }),
    exampleOptions: { sevenPairs: true },
  },
  // --- honours ---------------------------------------------------------------
  {
    id: 'dragonPung', name: 'Dragon pung', zh: '三元牌 (番子)', faan: 1, group: 'Honour tiles',
    definition: 'Each pung or kong of a dragon (Red 中, Green 發, White 白) scores 1 faan.',
    explain: 'Three of the same dragon are always worth 1 faan, whoever you are.',
    detect: (ctx) => standard(ctx) && pungKinds(ctx).filter(isDragon).map((k) => `${nameOf(k)} ${describe(k).zh}`),
    ...ex('123m 456p 789s RRR 55s', { winTile: 's5' }),
  },
  {
    id: 'seatWind', name: 'Seat wind pung', zh: '門風', faan: 1, group: 'Honour tiles',
    definition: 'A pung or kong of your own seat wind.',
    explain: 'Three of the wind that matches your seat (e.g. South Wind when you sit South). Worth 1 faan.',
    detect: (ctx) => standard(ctx) && pungKinds(ctx).includes(ctx.seatWind) && windName(ctx.seatWind),
    ...ex('123m 456p 789s SSS 55s', { seatWind: 'wS', seat: 1, winTile: 's5' }),
  },
  {
    id: 'roundWind', name: 'Prevailing wind pung', zh: '圈風', faan: 1, group: 'Honour tiles',
    definition: 'A pung or kong of the prevailing (round) wind. If it is also your seat wind, both items score (2 faan, "double wind").',
    explain: 'Three of the wind of the current round (East in the first round). Worth 1 faan for anyone.',
    detect: (ctx) => standard(ctx) && pungKinds(ctx).includes(ctx.roundWind) && windName(ctx.roundWind),
    ...ex('123m 456p 789s EEE 55s', { seatWind: 'wS', seat: 1, winTile: 's5' }),
  },
  {
    id: 'smallThreeDragons', name: 'Small three dragons', zh: '小三元', faan: 5, group: 'Honour tiles', excludes: ['dragonPung'],
    definition: 'Pungs/kongs of two dragons and a pair of the third. Worth 5 in total (includes the two dragon pungs).',
    explain: 'You have two dragon pungs and a pair of the third dragon.',
    detect: (ctx) => standard(ctx) && pungKinds(ctx).filter(isDragon).length === 2 && isDragon(ctx.pair),
    ...ex('RRR GGG WhWh 123m 456m', { winTile: 'm6' }),
  },
  {
    id: 'greatThreeDragons', name: 'Great three dragons', zh: '大三元', faan: 8, group: 'Honour tiles',
    excludes: ['dragonPung', 'smallThreeDragons'],
    definition: 'Pungs/kongs of all three dragons. Worth 8 in total (includes the dragon pungs).',
    explain: 'All three dragons — Red, Green and White — each as a pung. A big hand!',
    detect: (ctx) => standard(ctx) && pungKinds(ctx).filter(isDragon).length === 3,
    ...ex('RRR GGG WhWhWh 123m 55p', { winTile: 'p5' }),
  },
  {
    id: 'smallFourWinds', name: 'Small four winds', zh: '小四喜', faan: 6, group: 'Honour tiles',
    excludes: ['seatWind', 'roundWind'],
    definition: 'Pungs/kongs of three winds and a pair of the fourth. Seat/prevailing wind pungs are not scored separately.',
    explain: 'Three wind pungs plus a pair of the last wind.',
    detect: (ctx) => standard(ctx) && pungKinds(ctx).filter(isWind).length === 3 && isWind(ctx.pair),
    ...ex('EEE SSS WWW NN 123m', { winTile: 'm3' }),
  },
  // --- bonus tiles ------------------------------------------------------------
  {
    id: 'noFlowers', name: 'No flowers', zh: '無花', faan: 1, group: 'Flowers and seasons',
    definition: 'The winner has no flower or season tiles at all.',
    explain: 'You never drew a single flower or season tile, which earns a bonus faan.',
    detect: (ctx) => ctx.bonus.length === 0,
    ...ex('123m 456m 789p 234s 55s', { winTile: 's5' }),
  },
  {
    id: 'ownFlower', name: 'Own flower', zh: '正花', faan: 1, group: 'Flowers and seasons',
    definition: 'The flower numbered for your seat (East 1 梅, South 2 蘭, West 3 菊, North 4 竹). Not scored if you hold all four flowers (that scores Set of flowers instead).',
    explain: 'Each seat has its own flower. If you have yours, it is worth 1 faan.',
    detect: (ctx) => !groupComplete(ctx, 'flower') && ownBonus(ctx, 'flower').map((b) => `${BONUS_INFO[b].en} ${BONUS_INFO[b].zh}`),
    ...ex('123m 456m 789p 234s 55s', { winTile: 's5', bonus: ['f1'] }),
  },
  {
    id: 'ownSeason', name: 'Own season', zh: '正花', faan: 1, group: 'Flowers and seasons',
    definition: 'The season numbered for your seat (East 1 春, South 2 夏, West 3 秋, North 4 冬). Not scored if you hold all four seasons.',
    explain: 'Each seat also has its own season. Having yours is worth 1 faan.',
    detect: (ctx) => !groupComplete(ctx, 'season') && ownBonus(ctx, 'season').map((b) => `${BONUS_INFO[b].en} ${BONUS_INFO[b].zh}`),
    ...ex('123m 456m 789p 234s 55s', { winTile: 's5', bonus: ['n1'] }),
  },
  {
    id: 'flowerSet', name: 'Set of four flowers or seasons', zh: '一台花', faan: 2, group: 'Flowers and seasons',
    definition: 'All four flowers, or all four seasons. Scores instead of the own flower/season of that set.',
    explain: 'You collected all four flowers (or all four seasons) — a full "table of flowers".',
    detect: (ctx) => [groupComplete(ctx, 'flower') && 'flowers', groupComplete(ctx, 'season') && 'seasons'].filter(Boolean),
    ...ex('123m 456m 789p 234s 55s', { winTile: 's5', bonus: ['f1', 'f2', 'f3', 'f4'] }),
  },
  // --- limit hands --------------------------------------------------------------
  {
    id: 'allHonours', name: 'All honours', zh: '字一色', faan: 10, limit: true, group: 'Limit hands',
    definition: 'Every tile is a wind or dragon.',
    explain: 'No numbered tiles at all — only winds and dragons. A limit hand.',
    detect: (ctx) => ctx.allKinds.every(isHonor),
    ...ex('EEE SSS NNN GGG RR', { winTile: 'dR' }),
  },
  {
    id: 'allTerminals', name: 'All terminals', zh: '清么九', faan: 10, limit: true, group: 'Limit hands',
    definition: 'Every tile is a 1 or a 9 (pungs/kongs of terminals and a terminal pair).',
    explain: 'Only 1s and 9s, in pungs and a pair. A limit hand.',
    detect: (ctx) => standard(ctx) && ctx.allKinds.every(isTerminal),
    ...ex('111m 999m 111p 999s 11s', { winTile: 's1' }),
  },
  {
    id: 'fourConcealedPungs', name: 'Four concealed pungs', zh: '坎坎糊 (四暗刻)', faan: 10, limit: true, group: 'Limit hands',
    definition: 'Four pungs/kongs all made from your own drawn tiles. If you win on a discard, that discard must complete your pair, not a pung.',
    explain: 'Four sets of three-of-a-kind that you built entirely yourself. A limit hand.',
    detect: (ctx) => standard(ctx) && ctx.melds.length === 4 && ctx.melds.every((m) => isPungish(m) && m.concealed && !m.byDiscard),
    ...ex('111m 333p 555s 777s EE', { selfDrawn: true, winTile: 's7' }),
  },
  {
    id: 'nineGates', name: 'Nine gates', zh: '九蓮寶燈 (九子連環)', faan: 10, limit: true, group: 'Limit hands',
    definition: 'Fully concealed one-suit hand: 1112345678999 waiting on (and winning with) any tile of that suit.',
    explain: 'The famous "nine lanterns": 1-1-1-2-3-4-5-6-7-8-9-9-9 in one suit, which can win on any tile of that suit.',
    detect: (ctx) => ctx.nineGates,
    ...ex('1112345678999m 5m', { selfDrawn: true, winTile: 'm5' }),
  },
  {
    id: 'greatFourWinds', name: 'Great four winds', zh: '大四喜', faan: 13, limit: true, group: 'Limit hands',
    definition: 'Pungs/kongs of all four winds.',
    explain: 'All four winds — East, South, West and North — each as a pung. A limit hand.',
    detect: (ctx) => standard(ctx) && pungKinds(ctx).filter(isWind).length === 4,
    ...ex('EEE SSS WWW NNN 55m', { winTile: 'm5' }),
  },
  {
    id: 'fourKongs', name: 'Four kongs', zh: '十八羅漢', faan: 13, limit: true, group: 'Limit hands',
    definition: 'Four kongs and a pair ("eighteen arhats" — 18 tiles).',
    explain: 'You declared four kongs. With your pair that is 18 tiles, like the 18 Buddhist saints. A limit hand.',
    detect: (ctx) => standard(ctx) && ctx.melds.filter((m) => m.type === 'kong').length === 4,
    hand: 'EE',
    input: { seatWind: 'wE', roundWind: 'wE', seat: 0, selfDrawn: true, winTile: 'wE', bonus: [],
      melds: ['m2', 'p5', 's7', 'dG'].map((k) => ({ type: 'kong', kinds: [k, k, k, k], concealed: false })) },
  },
  {
    id: 'thirteenOrphans', name: 'Thirteen orphans', zh: '十三么', faan: 13, limit: true, group: 'Limit hands',
    definition: 'One of each 1 and 9 of every suit and one of each wind and dragon, plus one duplicate of any of them.',
    explain: 'One of every "end" tile — all the 1s, 9s, winds and dragons — plus one extra of any of them. A limit hand.',
    detect: (ctx) => ctx.shape === 'thirteenOrphans',
    ...ex('19m 19p 19s ESWN RGWh 1m', { winTile: 'm1' }),
  },
  {
    id: 'heavenly', name: 'Heavenly hand', zh: '天糊', faan: 13, limit: true, group: 'Limit hands',
    definition: 'The dealer (East) wins with the 14 tiles dealt, before any discard.',
    explain: 'As dealer, your starting tiles were already a complete hand! A limit hand.',
    detect: (ctx) => !!ctx.heavenly,
    ...ex('123m 456p 789s 234s 55s', { selfDrawn: true, heavenly: true, winTile: 's5' }),
  },
  {
    id: 'earthly', name: 'Earthly hand', zh: '地糊', faan: 13, limit: true, group: 'Limit hands',
    definition: 'A non-dealer wins on the dealer\'s very first discard (before any other claim).',
    explain: 'The dealer\'s very first discard completed your starting hand. A limit hand.',
    detect: (ctx) => !!ctx.earthly,
    ...ex('123m 456p 789s 234s 55s', { seatWind: 'wS', seat: 1, earthly: true, winTile: 's5' }),
  },
  {
    id: 'eightFlowers', name: 'All eight flowers', zh: '八仙過海', faan: 13, limit: true, group: 'Limit hands', optional: 'eightFlowersWin',
    definition: 'Holding all eight bonus tiles (four flowers and four seasons) is an immediate self-drawn win, whatever the rest of the hand is.',
    explain: '"Eight immortals cross the sea": you collected every flower and season, so you win at once!',
    detect: (ctx) => !!ctx.options.eightFlowersWin && ctx.bonus.length === 8,
    hand: '139m 258p 47s ESN RG',
    input: { seatWind: 'wE', roundWind: 'wE', seat: 0, selfDrawn: true, bonusWin: true, bonus: ['f1', 'f2', 'f3', 'f4', 'n1', 'n2', 'n3', 'n4'] },
  },
  {
    id: 'chicken', name: 'Chicken hand', zh: '雞糊', faan: 0, group: 'Hand patterns', fallback: true,
    definition: 'A complete hand that scores no faan at all. Only a legal win when the minimum faan is 0.',
    explain: 'A "chicken hand" is complete but scores nothing special. Many tables need at least 3 faan to win.',
    detect: () => false, // added by the scorer when nothing else applies
    hand: '456p 789s 111s 55s',
    input: { seatWind: 'wE', roundWind: 'wE', seat: 0, selfDrawn: false, winTile: 's5', bonus: ['f2'],
      melds: [{ type: 'chow', kinds: ['m1', 'm2', 'm3'], concealed: false }] },
  },
];
// Provide a printable example string ("123m 456p ...") on every item, including declared melds.
for (const it of HK_SCORING_ITEMS) {
  const melds = (it.input.melds || []).map((m) => compact(m.kinds));
  it.example = [it.hand, ...melds].join(' | ');
  it.exampleInput = { ...it.input, concealed: it.hand, melds: it.input.melds || [] };
  delete it.input;
}
function compact(kinds) {
  const s = suitOf(kinds[0]);
  if (s && kinds.every((k) => suitOf(k) === s)) return kinds.map(rankOf).join('') + s;
  return kinds.map((k) => ({ wE: 'E', wS: 'S', wW: 'W', wN: 'N', dR: 'R', dG: 'G', dW: 'Wh' }[k] || k)).join('');
}

// ---------------------------------------------------------------------------
// The ruleset object

function makeRules(options) {
  const opts = Object.freeze({ ...HK_DEFAULT_OPTIONS, ...options });
  const rules = {
    id: 'hk',
    name: 'Hong Kong Old Style',
    zh: '香港麻雀 (廣東牌)',
    options: opts,
    defaultOptions: HK_DEFAULT_OPTIONS,
    /** Return a copy of this ruleset with some options changed. */
    withOptions: (o = {}) => makeRules({ ...opts, ...o }),

    // --- tiles & dealing ---
    tileSet: () => buildTileSet({ bonus: true }),
    handSize: 13,
    isBonusTile: (kind) => isBonus(kind),
    deadWall: opts.deadWall,
    /** shapes other than 4 sets + pair that count as complete */
    specialShapes: () => (opts.sevenPairs ? ['thirteenOrphans', 'sevenPairs'] : ['thirteenOrphans']),

    // --- claims ---
    claims: {
      chow: 'previous',     // only the next player in turn order may chow
      pung: true, kong: true, // from anyone
      winOnDiscard: true,
      robKong: true,          // rob an add-to-pung kong
      robConcealedKong: false,
      claimOnLastDiscard: 'winOnly', // when the wall is empty only a win may be claimed
    },
    claimPriority: { win: 3, kong: 2, pung: 2, chow: 1 },
    multipleWin: 'headBump', // 截糊: the first winner in turn order after the discarder takes it

    // --- scoring ---
    scoringItems: HK_SCORING_ITEMS.filter((it) => !it.optional || opts[it.optional]),
    allScoringItems: HK_SCORING_ITEMS,
    minFaan: opts.minFaan,
    maxFaan: opts.maxFaan,
    pointsTable: Array.isArray(opts.pointsTable) ? opts.pointsTable : POINTS_TABLES[opts.pointsTable] || POINTS_TABLES.halfSpicy,
    /** faan → base points (capped at the limit). */
    basePoints(faan) {
      const t = this.pointsTable;
      const f = Math.max(0, Math.min(faan, opts.maxFaan, t.length - 1));
      return t[f];
    },
    /** total faan from applied items (after exclusions); handles limit hands and the cap. */
    totalFaan(items) {
      const raw = items.reduce((s, it) => s + it.faan, 0);
      const capped = Math.min(raw, opts.maxFaan);
      return { raw, faan: capped, limit: capped >= opts.maxFaan };
    },
    /** Payments for a win. Returns { fromDiscarder, fromEach, total }. fromEach = each non-discarding loser. */
    payments(faan, { selfDrawn }) {
      const P = this.basePoints(faan);
      if (selfDrawn) return { fromDiscarder: 0, fromEach: P / 2, total: (3 * P) / 2, base: P };
      if (opts.payment === 'halfShared') return { fromDiscarder: P / 2, fromEach: P / 4, total: P, base: P };
      return { fromDiscarder: P, fromEach: 0, total: P, base: P };
    },
    paymentText(pay, selfDrawn) {
      if (selfDrawn) return `Self-drawn: each of the other three players pays ${fmt(pay.fromEach)} (total ${fmt(pay.total)}).`;
      if (pay.fromEach) return `The discarder pays ${fmt(pay.fromDiscarder)} and the other two pay ${fmt(pay.fromEach)} each (total ${fmt(pay.total)}).`;
      return `The player who discarded the winning tile pays all ${fmt(pay.total)} points.`;
    },
    /** All 8 bonus tiles → instant win (八仙過海) */
    bonusInstantWin: (bonusKinds) => !!opts.eightFlowersWin && bonusKinds.length === 8,

    // --- dealer rotation & game length ---
    /**
     * After a hand: who deals next and whether the game is over.
     * state: { dealer, roundWind, startDealer, handNumber }; result: { type: 'win'|'draw', winner }
     */
    nextDealer(state, result) {
      const dealerStays = (result.type === 'win' && result.winner === state.dealer)
        || (result.type === 'draw' && opts.dealerRepeatOnDraw);
      let dealer = state.dealer, roundWind = state.roundWind, gameOver = false;
      if (!dealerStays) {
        dealer = (state.dealer + 1) % 4;
        if (dealer === state.startDealer) {
          const ri = WINDS.indexOf(roundWind);
          if (opts.length === 'east' || ri === 3) gameOver = true;
          else roundWind = WINDS[ri + 1];
        }
      }
      if (opts.maxHands && state.handNumber >= opts.maxHands) gameOver = true;
      return { dealer, roundWind, dealerStays, gameOver };
    },
  };
  return rules;
}
const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, ''));

export const HK_RULES = makeRules({});
export default HK_RULES;
