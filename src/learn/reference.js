// "Scoring hands" reference page. Values come straight from the engine's HK ruleset
// (src/engine/rules/hk.js) so the page can never disagree with the scorer.
import { HK_SCORING_ITEMS, POINTS_TABLES, HK_DEFAULT_OPTIONS } from '../engine/rules/hk.js';
import { parseKinds } from '../engine/tiles.js';

const JYUTPING = {
  selfDrawn: 'zi6 mo1', concealedHand: 'mun4 cin4 cing1', lastTile: 'hoi2 dai2 laau4 jyut6', kongReplacement: 'gong3 soeng6 hoi1 faa1',
  doubleKong: 'gong3 soeng6 gong3', robbingKong: 'coeng2 gong3', allChows: 'ping4 wu4', allPungs: 'deoi3 deoi3 wu4',
  mixedOneSuit: 'wan6 jat1 sik1', allOneSuit: 'cing1 jat1 sik1', mixedOrphans: 'wan6 jiu1 gau2', sevenPairs: 'cat1 deoi3 zi2',
  dragonPung: 'saam1 jyun4 paai4', seatWind: 'mun4 fung1', roundWind: 'hyun1 fung1', smallThreeDragons: 'siu2 saam1 jyun4',
  greatThreeDragons: 'daai6 saam1 jyun4', smallFourWinds: 'siu2 sei3 hei2', noFlowers: 'mou4 faa1', ownFlower: 'zing3 faa1',
  ownSeason: 'zing3 faa1', flowerSet: 'jat1 toi4 faa1', allHonours: 'zi6 jat1 sik1', allTerminals: 'cing1 jiu1 gau2',
  fourConcealedPungs: 'ham2 ham2 wu4', nineGates: 'gau2 lin4 bou2 dang1', greatFourWinds: 'daai6 sei3 hei2',
  fourKongs: 'sap6 baat3 lo4 hon3', thirteenOrphans: 'sap6 saam1 jiu1', heavenly: 'tin1 wu4', earthly: 'dei6 wu4',
  eightFlowers: 'baat3 sin1 gwo3 hoi2', chicken: 'gai1 wu4',
};

const SECTION_ORDER = ['How you won', 'Flowers and seasons', 'Honour tiles', 'Hand patterns', 'Limit hands'];
const SECTION_INTRO = {
  'How you won': 'Faan for the way your winning tile arrived.',
  'Flowers and seasons': 'Faan from your bonus tiles.',
  'Honour tiles': 'Faan for pungs (or kongs) of dragons and winds.',
  'Hand patterns': 'Faan for the shape of the whole hand.',
  'Limit hands': `Rare hands that score the maximum (${HK_DEFAULT_OPTIONS.maxFaan} faan in this app).`,
};

const exampleKinds = (it) => {
  try { return parseKinds(it.hand || ''); } catch { return []; }
};

export const SCORING_REFERENCE = {
  title: 'Scoring hands — Hong Kong Old Style',
  intro: [
    'Add up every item that applies to your winning hand. The total is your faan 番.',
    `You need at least ${HK_DEFAULT_OPTIONS.minFaan} faan to win (三番起糊) — you can change this in Settings.`,
    `Faan are capped at the limit, ${HK_DEFAULT_OPTIONS.maxFaan} faan. Limit hands score the limit on their own.`,
  ],
  sections: SECTION_ORDER.map((group) => ({
    title: group,
    intro: SECTION_INTRO[group],
    items: HK_SCORING_ITEMS.filter((it) => it.group === group && !(it.optional && !HK_DEFAULT_OPTIONS[it.optional]))
      .map((it) => ({ id: it.id, name: it.name, zh: it.zh, jyutping: JYUTPING[it.id] || '',
        faan: it.limit ? 'limit' : it.faan, explain: it.explain, definition: it.definition,
        example: exampleKinds(it), exampleMelds: (it.exampleInput?.melds || []).map((m) => m.kinds) })),
  })),
  points: {
    intro: 'Faan become points with the "half-spicy" table (半辣). The points below are the base amount P.',
    table: POINTS_TABLES.halfSpicy.slice(0, HK_DEFAULT_OPTIONS.maxFaan + 1).map((points, faan) => ({ faan, points })),
    payments: [
      'Won on a discard: the player who discarded the winning tile pays all P points.',
      'Self-drawn: each of the other three players pays P ÷ 2 (so the winner collects 1½ × P).',
      'A draw (wall runs out): nobody pays. The same dealer deals again.',
    ],
  },
  notes: [
    'Small three dragons (5) and great three dragons (8) already include their dragon pungs.',
    'Small four winds (6) already includes the seat/round wind pungs.',
    'East player in the East round: a pung of East is seat wind + round wind = 2 faan.',
    'Seven pairs is not part of classic Hong Kong rules; it is an optional house rule in Settings.',
  ],
};
export default SCORING_REFERENCE;
