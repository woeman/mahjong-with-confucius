// Lesson 12: a fully scripted first hand. Deterministic deal + wall order + move list.
// The lead/UI wires this to the engine (see NOTES-C.md "Guided game wiring").
//
// Seats: 0 East (the human, dealer), 1 South (human's right), 2 West (across), 3 North (human's left).
// Round wind East. Minimum faan 3. Every claim opportunity NOT listed in `moves` is a pass.
//
// hands[s]: the tiles dealt to seat s, BEFORE flower replacement (East has 14 as dealer).
// wall: the undealt tiles. wall[0] is the next tile drawn from the front of the wall;
// replacement tiles (flowers, kongs) are taken from the END: wall[wall.length - 1] first.
import { parseKinds as P, PLAY_KINDS, BONUS_KINDS, buildTileSet, rng, shuffle, countKinds } from '../../engine/tiles.js';

const hands = [
  P('123m 45p 789s RR 55s N f1'), // East (you) — 14 tiles incl. the Plum flower
  P('R 5s 9m 5m 12p W S G 13s 7p 7m'), // South
  P('2468m 38p 28s E W N G Wh'), // West
  P('349m 169p 168s S W Wh G'), // North
];
const frontDraws = P('E 4m 9s Wh W 1s 2p 5p 6p'); // in draw order (South, South, West, North, East, South, West, North, East)
const backDraws = P('9p'); // replacement for East's flower

function buildWall() {
  const used = countKinds([...hands.flat(), ...frontDraws, ...backDraws]);
  const rest = [];
  for (const k of [...PLAY_KINDS, ...BONUS_KINDS]) {
    const total = BONUS_KINDS.includes(k) ? 1 : 4;
    for (let i = (used[k] || 0); i < total; i++) rest.push(k);
  }
  const filler = shuffle(rest, rng(20241129));
  return [...frontDraws, ...filler, ...[...backDraws].reverse()];
}

const wall = buildWall();

/** Map the kinds to physical tiles { id, kind } from the standard 144-tile set (stable ids). */
export function scriptedTiles() {
  const pool = {};
  for (const t of buildTileSet({ bonus: true })) (pool[t.kind] ||= []).push(t);
  const take = (k) => { const t = pool[k].shift(); if (!t) throw new Error(`too many ${k}`); return t; };
  return { hands: hands.map((h) => h.map(take)), wall: wall.map(take) };
}

/** The full 144-tile order such that the engine's deal (13 rounds of one tile to each seat starting
 *  with the dealer, then one extra tile to the dealer, front of the wall first) produces `hands`, and
 *  the rest is `wall`. Use it as a preset wall: `createGame({ ..., options: { presetWall: engineWallOrder() } })`. */
export function engineWallOrder() {
  const { hands: hs, wall: w } = scriptedTiles();
  const out = [];
  for (let r = 0; r < 13; r++) for (let i = 0; i < 4; i++) out.push(hs[i][r]);
  out.push(hs[0][13]);
  return [...out, ...w];
}

// Each move: { seat, type, kind?, kinds?, guided?, say?, pose?, wrong?, ui? }
// type: 'flower' (auto: bonus set aside + replacement `replacement`), 'draw', 'discard', 'pung', 'chow', 'pass', 'win'.
// guided: true → the human must do exactly this; show `say` first (Master Kong), `wrong` if they try something else.
// Non-guided moves are played automatically by the script; `say` (if any) is shown as they happen.
const moves = [
  { seat: 0, type: 'flower', kind: 'f1', replacement: 'p9', pose: 'surprised', ui: { point: 'bonusArea' },
    say: 'Look — you were dealt the Plum flower, 梅, number 1! You\'re East, so it\'s your own flower, worth a faan. It hops to your bonus area and you get a replacement tile: 9 Dots.' },
  { seat: 0, type: 'discard', kind: 'wN', guided: true, pose: 'point', ui: { point: 'discardButton' },
    say: 'You\'re the dealer, so you have 14 tiles and go first — no draw needed. Look at the lonely North Wind 北: not your wind, no partner. Tap it, then tap Discard.',
    wrong: 'Let\'s keep that one for now. Find the North Wind 北, all on its own, tap it, then tap Discard.' },
  { seat: 1, type: 'draw', kind: 'wE', say: 'Now it\'s South\'s turn — the player on your right. They draw a tile…' },
  { seat: 1, type: 'discard', kind: 'dR', say: '…and throw away a Red Dragon!' },
  { seat: 0, type: 'pung', kind: 'dR', guided: true, pose: 'surprised', ui: { point: 'pungButton' },
    say: 'Ooh! You have two Red Dragons. Three makes a pung — worth 1 faan. Tap **Pung**!',
    wrong: 'Wait, my friend! That Red Dragon makes a pung with your two — a sure faan. Tap Pung.' },
  { seat: 0, type: 'discard', kind: 'p9', guided: true, pose: 'explain', ui: { point: 'meldArea' },
    say: 'See your pung, face-up? Now it\'s your turn, so you discard. The 9 Dots is lonely — tap it, then Discard.',
    wrong: 'That tile is helping you. Throw the lonely 9 Dots instead.' },
  { seat: 1, type: 'draw', kind: 'm4', pose: 'proud',
    say: 'Look at your hand: 1-2-3 Characters, 7-8-9 Bamboo, a pair of 5 Bamboo, and 4-5 Dots. You\'re **ready**! You need a 3 Dots or a 6 Dots to win.' },
  { seat: 1, type: 'discard', kind: 's5' },
  { seat: 0, type: 'pass', guided: true, pose: 'thinking', ui: { point: 'passButton' },
    say: 'South threw a 5 Bamboo. The app offers you a pung — but your two 5s are your eyes, the pair! If you pung them, you\'d lose your pair. Tap **Pass**.',
    wrong: 'Careful! Pung would use up your pair and break your ready hand. Tap Pass this time.' },
  { seat: 2, type: 'draw', kind: 's9' },
  { seat: 2, type: 'discard', kind: 'wN' },
  { seat: 3, type: 'draw', kind: 'dW' },
  { seat: 3, type: 'discard', kind: 'wS', say: 'North, on your left, throws a South Wind. Nobody needs it.' },
  { seat: 0, type: 'draw', kind: 'wW', pose: 'explain', say: 'Your turn! You drew a West Wind. It doesn\'t help.' },
  { seat: 0, type: 'discard', kind: 'wW', guided: true, pose: 'point',
    say: 'Throw the West Wind straight back out. Keep your ready hand exactly as it is.',
    wrong: 'Keep your ready hand together! Throw the West Wind you just drew.' },
  { seat: 1, type: 'draw', kind: 's1' },
  { seat: 1, type: 'discard', kind: 'm9' },
  { seat: 2, type: 'draw', kind: 'p2' },
  { seat: 2, type: 'discard', kind: 'm6' },
  { seat: 3, type: 'draw', kind: 'p5' },
  { seat: 3, type: 'discard', kind: 'dG', say: 'Fingers crossed for a 3 or 6 Dots…' },
  { seat: 0, type: 'draw', kind: 'p6', pose: 'cheer', say: 'You drew the 6 Dots! 4-5-6 Dots completes your hand!' },
  { seat: 0, type: 'win', guided: true, pose: 'cheer', ui: { point: 'winButton' },
    say: 'Don\'t discard — tap **Win**! 自摸, self-drawn!',
    wrong: 'Stop, stop! This is your winning tile. Tap Win!' },
];

export const FIRST_GAME = {
  id: 'first-game',
  title: 'Your first game',
  human: 0,
  dealer: 0,
  roundWind: 'wE',
  options: { minFaan: 3, length: 'east' },
  players: [
    { seat: 0, name: 'You', kind: 'human' },
    { seat: 1, name: 'Laozi', kind: 'ai' },
    { seat: 2, name: 'Zhuangzi', kind: 'ai' },
    { seat: 3, name: 'The Buddha', kind: 'ai' },
  ],
  hands,
  wall,
  moves,
  // Expected result, for tests and for the UI's final scoring screen.
  result: {
    winner: 0, selfDrawn: true, winTile: 'p6',
    concealed: P('123m 456p 789s 55s'),
    melds: [{ type: 'pung', kinds: P('RRR'), concealed: false, claimedFrom: 1 }],
    bonus: ['f1'],
    faan: 3,
    breakdown: [
      { id: 'selfDrawn', name: 'Self-drawn', zh: '自摸', faan: 1 },
      { id: 'dragonPung', name: 'Dragon pung', zh: '三元牌', faan: 1 },
      { id: 'ownFlower', name: 'Own flower', zh: '正花', faan: 1 },
    ],
    say: 'You won your very first hand! Self-drawn 1, Red Dragon pung 1, and your own flower, Plum, 1 — 3 faan, exactly enough. Each player pays you 4 points: 12 in all. I\'m so proud of you!',
  },
};
export default FIRST_GAME;
