// @ts-nocheck
// Tile model shared by every part of the app (engine, AI, lessons, UI).
// DO NOT change kind codes without updating CONTRACT.md — everything depends on them.
//
// A *kind* is a tile face, e.g. 'm5' (five of characters). There are 42 kinds.
// A *tile* is one physical tile: { id: 0..143, kind }. 4 copies of each of the
// 34 playing kinds (136) + 8 bonus tiles (4 flowers, 4 seasons) = 144.

export const SUITS = ['m', 'p', 's']; // m = characters 萬, p = dots 筒, s = bamboo 索

export const SUIT_INFO = {
  m: { en: 'Characters', alt: 'Craks / Wan', zh: '萬', jyutping: 'maan6', pinyin: 'wàn', meaning: 'ten thousand (a unit of money)' },
  p: { en: 'Dots', alt: 'Circles / Coins', zh: '筒', jyutping: 'tung4', pinyin: 'tǒng', meaning: 'tube / cylinder (originally strings of coins seen end-on)' },
  s: { en: 'Bamboo', alt: 'Bams / Sticks', zh: '索', jyutping: 'sok3', pinyin: 'suǒ', meaning: 'rope (strings of coins); also called 條 "strip"' },
};

// Chinese numerals used on Characters tiles (and for teaching numbers).
export const NUMERALS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
export const NUMERAL_INFO = [null,
  { zh: '一', en: 'one', jyutping: 'jat1', pinyin: 'yī' },
  { zh: '二', en: 'two', jyutping: 'ji6', pinyin: 'èr' },
  { zh: '三', en: 'three', jyutping: 'saam1', pinyin: 'sān' },
  { zh: '四', en: 'four', jyutping: 'sei3', pinyin: 'sì' },
  { zh: '五', en: 'five', jyutping: 'ng5', pinyin: 'wǔ' },
  { zh: '六', en: 'six', jyutping: 'luk6', pinyin: 'liù' },
  { zh: '七', en: 'seven', jyutping: 'cat1', pinyin: 'qī' },
  { zh: '八', en: 'eight', jyutping: 'baat3', pinyin: 'bā' },
  { zh: '九', en: 'nine', jyutping: 'gau2', pinyin: 'jiǔ' },
];

export const WINDS = ['wE', 'wS', 'wW', 'wN']; // seat / round order East, South, West, North
export const DRAGONS = ['dR', 'dG', 'dW'];     // Red 中, Green 發, White 白
export const FLOWERS = ['f1', 'f2', 'f3', 'f4']; // Plum, Orchid, Chrysanthemum, Bamboo
export const SEASONS = ['n1', 'n2', 'n3', 'n4']; // Spring, Summer, Autumn, Winter

export const HONOR_INFO = {
  wE: { en: 'East Wind', zh: '東', jyutping: 'dung1', pinyin: 'dōng', meaning: 'east' },
  wS: { en: 'South Wind', zh: '南', jyutping: 'naam4', pinyin: 'nán', meaning: 'south' },
  wW: { en: 'West Wind', zh: '西', jyutping: 'sai1', pinyin: 'xī', meaning: 'west' },
  wN: { en: 'North Wind', zh: '北', jyutping: 'bak1', pinyin: 'běi', meaning: 'north' },
  dR: { en: 'Red Dragon', zh: '中', jyutping: 'zung1', pinyin: 'zhōng', meaning: 'centre / to hit the target' },
  dG: { en: 'Green Dragon', zh: '發', jyutping: 'faat3', pinyin: 'fā', meaning: 'prosper / get rich (from 發財)' },
  dW: { en: 'White Dragon', zh: '白', jyutping: 'baak6', pinyin: 'bái', meaning: 'white / blank (usually drawn as an empty frame)' },
};

export const BONUS_INFO = {
  f1: { en: 'Plum', zh: '梅', jyutping: 'mui4', pinyin: 'méi', meaning: 'plum blossom', group: 'flower', seat: 0 },
  f2: { en: 'Orchid', zh: '蘭', jyutping: 'laan4', pinyin: 'lán', meaning: 'orchid', group: 'flower', seat: 1 },
  f3: { en: 'Chrysanthemum', zh: '菊', jyutping: 'guk1', pinyin: 'jú', meaning: 'chrysanthemum', group: 'flower', seat: 2 },
  f4: { en: 'Bamboo', zh: '竹', jyutping: 'zuk1', pinyin: 'zhú', meaning: 'bamboo plant', group: 'flower', seat: 3 },
  n1: { en: 'Spring', zh: '春', jyutping: 'ceon1', pinyin: 'chūn', meaning: 'spring', group: 'season', seat: 0 },
  n2: { en: 'Summer', zh: '夏', jyutping: 'haa6', pinyin: 'xià', meaning: 'summer', group: 'season', seat: 1 },
  n3: { en: 'Autumn', zh: '秋', jyutping: 'cau1', pinyin: 'qiū', meaning: 'autumn', group: 'season', seat: 2 },
  n4: { en: 'Winter', zh: '冬', jyutping: 'dung1', pinyin: 'dōng', meaning: 'winter', group: 'season', seat: 3 },
};

/** The 34 kinds that are played with (4 copies each), in canonical sort order. */
export const PLAY_KINDS = [
  ...SUITS.flatMap((s) => [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `${s}${n}`)),
  ...WINDS,
  ...DRAGONS,
];
export const BONUS_KINDS = [...FLOWERS, ...SEASONS];
export const ALL_KINDS = [...PLAY_KINDS, ...BONUS_KINDS];
const ORDER = Object.fromEntries(ALL_KINDS.map((k, i) => [k, i]));

export const isSuited = (k) => k.length === 2 && SUITS.includes(k[0]) && k[1] >= '1' && k[1] <= '9';
export const suitOf = (k) => (isSuited(k) ? k[0] : null);
export const rankOf = (k) => (isSuited(k) ? Number(k[1]) : null);
export const isWind = (k) => WINDS.includes(k);
export const isDragon = (k) => DRAGONS.includes(k);
export const isHonor = (k) => isWind(k) || isDragon(k);
export const isBonus = (k) => BONUS_KINDS.includes(k);
export const isTerminal = (k) => isSuited(k) && (rankOf(k) === 1 || rankOf(k) === 9);
export const isTerminalOrHonor = (k) => isTerminal(k) || isHonor(k);
export const isSimple = (k) => isSuited(k) && !isTerminal(k);
/** kind + delta in the same suit, or null (e.g. next('m8', 1) = 'm9', next('m9',1) = null). */
export const offset = (k, d) => {
  if (!isSuited(k)) return null;
  const r = rankOf(k) + d;
  return r >= 1 && r <= 9 ? `${k[0]}${r}` : null;
};
export const kindOrder = (k) => ORDER[k];
export const compareKinds = (a, b) => ORDER[a] - ORDER[b];
export const sortKinds = (kinds) => [...kinds].sort(compareKinds);
export const sortTiles = (tiles) => [...tiles].sort((a, b) => ORDER[a.kind] - ORDER[b.kind] || a.id - b.id);

/** Human description of a kind, for every part of the UI and teaching text. */
export function describe(k) {
  if (isSuited(k)) {
    const s = SUIT_INFO[k[0]], n = rankOf(k);
    const zh = k[0] === 'm' ? `${NUMERALS[n]}萬` : `${NUMERALS[n]}${s.zh}`;
    return { kind: k, name: `${n} ${s.en}`, short: `${n}${s.en[0]}`, zh, suit: k[0], rank: n,
      category: 'suited', info: s, numeral: NUMERAL_INFO[n] };
  }
  if (HONOR_INFO[k]) return { kind: k, name: HONOR_INFO[k].en, short: HONOR_INFO[k].en.split(' ')[0], zh: HONOR_INFO[k].zh,
    category: isWind(k) ? 'wind' : 'dragon', info: HONOR_INFO[k] };
  if (BONUS_INFO[k]) return { kind: k, name: `${BONUS_INFO[k].en} (${BONUS_INFO[k].group} ${BONUS_INFO[k].seat + 1})`,
    short: BONUS_INFO[k].en, zh: BONUS_INFO[k].zh, category: BONUS_INFO[k].group, info: BONUS_INFO[k] };
  throw new Error(`Unknown tile kind: ${k}`);
}
export const nameOf = (k) => describe(k).name;

/** Build the full 144-tile set. ids are stable: id = index in this list. */
export function buildTileSet({ bonus = true } = {}) {
  const tiles = [];
  for (const kind of PLAY_KINDS) for (let c = 0; c < 4; c++) tiles.push({ id: tiles.length, kind });
  if (bonus) for (const kind of BONUS_KINDS) tiles.push({ id: tiles.length, kind });
  return tiles;
}

/** Count kinds: returns { kind: count }. Accepts kinds or tiles. */
export function countKinds(items) {
  const c = {};
  for (const it of items) { const k = typeof it === 'string' ? it : it.kind; c[k] = (c[k] || 0) + 1; }
  return c;
}

/** Deterministic PRNG (mulberry32) so games, puzzles and tests are reproducible from a seed. */
export function rng(seed = Date.now()) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle(arr, rand) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Parse a compact hand string like "123m 456p 789s EE RRR" or "m1 m2 m3 wE wE".
 *  Shorthand: digits followed by suit letter (m/p/s); honours E S W N (winds), R G Wh (dragons) — 'P' also = White.
 *  Bonus: f1..f4, n1..n4. Used by tests, puzzles and the scoring helper. Returns kinds. */
export function parseKinds(str) {
  const out = [];
  const tokens = str.trim().split(/[\s,]+/).filter(Boolean);
  for (const t of tokens) {
    if (/^[mps][1-9]$/.test(t) || ALL_KINDS.includes(t)) { out.push(t); continue; }
    const m = t.match(/^([1-9]+)([mps])$/);
    if (m) { for (const d of m[1]) out.push(`${m[2]}${d}`); continue; }
    if (/^(Wh|[ESWNRGP])+$/.test(t)) {
      for (const h of t.match(/Wh|[ESWNRGP]/g)) out.push({ E: 'wE', S: 'wS', W: 'wW', N: 'wN', R: 'dR', G: 'dG', Wh: 'dW', P: 'dW' }[h]);
      continue;
    }
    throw new Error(`Cannot parse tile token "${t}"`);
  }
  return out;
}
