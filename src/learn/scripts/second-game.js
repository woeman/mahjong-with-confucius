// Lesson 13: a second scripted hand. The player chows, makes a kong, gets ready, and then pays for a
// discard that lets Zhuangzi win. Same conventions as first-game.js (see FORMAT.md "Guided game").
//
// Seats: 0 East (the human, dealer), 1 South (Laozi, on your right), 2 West (Zhuangzi, opposite),
// 3 North (the Buddha, on your left). Round wind East. Minimum faan 1. Every claim not listed is a pass.
// No flowers are dealt or drawn, so the deal is exactly `hands`.
import { parseKinds as P, PLAY_KINDS, BONUS_KINDS, buildTileSet, rng, shuffle, countKinds } from '../../engine/tiles.js';

const hands = [
  P('777m 46s 234p 99p N Wh 1m 9s'),     // East (you), 14 tiles
  P('28s 368m 157p S N W G Wh'),          // South: discards only what it draws
  P('RR 55m 345m 678p 111p'),             // West: already ready, waiting on a Red Dragon or a 5 Characters
  P('157s 2469m 39p E S N Wh'),           // North: throws the 5 Bamboo you chow
];
const frontDraws = P('G 9m S 7m E 1s W R'); // South, West, North, South (after your chow), South, West, North, you
const backDraws = P('2m');                  // your replacement tile after the kong

function buildWall() {
  const used = countKinds([...hands.flat(), ...frontDraws, ...backDraws]);
  const rest = [];
  for (const k of [...PLAY_KINDS, ...BONUS_KINDS]) {
    const total = BONUS_KINDS.includes(k) ? 1 : 4;
    for (let i = (used[k] || 0); i < total; i++) rest.push(k);
  }
  const filler = shuffle(rest, rng(20261218));
  return [...frontDraws, ...filler, ...[...backDraws].reverse()];
}
const wall = buildWall();

/** The 144 physical tiles in the order the engine deals from (see first-game.js). */
export function engineWallOrder() {
  const pool = {};
  for (const t of buildTileSet({ bonus: true })) (pool[t.kind] ||= []).push(t);
  const take = (k) => { const t = pool[k].shift(); if (!t) throw new Error(`too many ${k}`); return t; };
  const hs = hands.map((h) => h.map(take));
  const w = wall.map(take);
  const out = [];
  for (let r = 0; r < 13; r++) for (let i = 0; i < 4; i++) out.push(hs[i][r]);
  out.push(hs[0][13]);
  return [...out, ...w];
}

const moves = [
  { seat: 0, type: 'discard', kind: 'wN', guided: true, pose: 'point', ui: { point: 'discardButton' },
    say: 'Welcome back! You\'re East again, with 14 tiles. The North Wind is alone and isn\'t your wind. Throw it: tap it, then Discard.',
    wrong: 'Let\'s start with the lonely North Wind 北. Tap it, then Discard.' },
  { seat: 1, type: 'draw', kind: 'dG' },
  { seat: 1, type: 'discard', kind: 'dG', say: 'Laozi throws a Green Dragon. You don\'t have any, so nothing to do.' },
  { seat: 2, type: 'draw', kind: 'm9' },
  { seat: 2, type: 'discard', kind: 'm9' },
  { seat: 3, type: 'draw', kind: 'wS' },
  { seat: 3, type: 'discard', kind: 's5' },
  { seat: 0, type: 'chow', kinds: P('456s'), guided: true, pose: 'surprised', ui: { point: 'chowButton' },
    say: 'The Buddha, on your **left**, threw a 5 Bamboo. With your 4 and 6 Bamboo that makes the run 4-5-6. Only the player on your left can be chowed. Tap **Chow**!',
    wrong: 'That 5 Bamboo fills the gap between your 4 and 6. Tap Chow.' },
  { seat: 0, type: 'discard', kind: 'dW', guided: true, pose: 'explain', ui: { point: 'meldArea' },
    say: 'Your chow is face up. After a claim you discard, as usual. The White Dragon is alone: throw it.',
    wrong: 'Throw the lonely White Dragon 白 this time.' },
  { seat: 1, type: 'draw', kind: 'm7' },
  { seat: 1, type: 'discard', kind: 'm7' },
  { seat: 0, type: 'kong', kind: 'm7', guided: true, pose: 'cheer', ui: { point: 'kongButton' },
    say: 'Laozi threw a 7 Characters, and you hold the other three! Four of a kind is a **kong** 槓. It counts as one set, and you draw a spare tile. Tap **Kong**.',
    wrong: 'Pung would work, but with all four you can make a kong. Tap Kong.' },
  { seat: 0, type: 'draw', kind: 'm2', pose: 'explain',
    say: 'A kong has four tiles, so you draw a replacement from the back of the wall: a 2 Characters.' },
  { seat: 0, type: 'discard', kind: 's9', guided: true, pose: 'proud', ui: { point: 'hand' },
    say: 'Now throw the 9 Bamboo. Then you are **ready**: 1-2 Characters waits for a 3 Characters, and the 9 Dots are your pair.',
    wrong: 'Keep the 1 and 2 Characters together and throw the lonely 9 Bamboo.' },
  { seat: 1, type: 'draw', kind: 'wE' },
  { seat: 1, type: 'discard', kind: 'wE' },
  { seat: 2, type: 'draw', kind: 's1' },
  { seat: 2, type: 'discard', kind: 's1' },
  { seat: 3, type: 'draw', kind: 'wW' },
  { seat: 3, type: 'discard', kind: 'wW', say: 'Fingers crossed for a 3 Characters…' },
  { seat: 0, type: 'draw', kind: 'dR', pose: 'thinking',
    say: 'A Red Dragon. It doesn\'t help, and keeping your ready hand matters more. But nobody has thrown a Red Dragon yet, so someone may be waiting for it…' },
  { seat: 0, type: 'discard', kind: 'dR', guided: true, pose: 'thinking', ui: { point: 'discardButton' },
    say: 'Let\'s be brave and throw the Red Dragon, and see what happens.',
    wrong: 'For this lesson, throw the Red Dragon you just drew.' },
  { seat: 2, type: 'win', pose: 'surprised',
    say: 'Oh! Zhuangzi was waiting for exactly that Red Dragon. Your discard completed his hand, so he wins.' },
];

export const SECOND_GAME = {
  id: 'second-game',
  title: 'Your second game',
  human: 0,
  dealer: 0,
  roundWind: 'wE',
  options: { minFaan: 1, length: 'east' },
  players: [
    { seat: 0, name: 'You', kind: 'human' },
    { seat: 1, name: 'Laozi', kind: 'ai' },
    { seat: 2, name: 'Zhuangzi', kind: 'ai' },
    { seat: 3, name: 'The Buddha', kind: 'ai' },
  ],
  hands,
  wall,
  moves,
  wallOrder: engineWallOrder,
  result: {
    winner: 2, selfDrawn: false, from: 0, winTile: 'dR',
    say: 'Zhuangzi won with **your** discard, so you pay for the whole hand. The others pay nothing. It happens to everyone! That is why good players watch which tiles have not been thrown yet.',
  },
};
export default SECOND_GAME;
