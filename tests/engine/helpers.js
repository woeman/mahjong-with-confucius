// Shared test helpers: a simple shanten-greedy bot for driving games.
import { rng, discardOptions, shanten, toCounts } from '../../src/engine/index.js';

/** Returns a function (game) => performs one action for whichever player must act; false if none. */
export function makeDriver(seed = 1, { greedy = true, claimRate = 0.5, kongRate = 0.7 } = {}) {
  const r = rng(seed);
  return function step(game) {
    for (let p = 0; p < 4; p++) {
      const la = game.legalActions(p);
      if (!la.length) continue;
      game.act(p, choose(game, p, la));
      return true;
    }
    return false;
  };
  function choose(game, p, la) {
    const win = la.find((a) => a.type === 'win');
    if (win) return win;
    if (la[0].type === 'next') return la[0];
    const kong = la.find((a) => a.type === 'kong');
    if (kong && r() < kongRate) return kong;
    const claims = la.filter((a) => a.type === 'pung' || a.type === 'chow');
    if (claims.length) {
      if (r() < claimRate) return claims[Math.floor(r() * claims.length)];
      return la.find((a) => a.type === 'pass');
    }
    if (la.some((a) => a.type === 'pass')) return la.find((a) => a.type === 'pass');
    const discards = la.filter((a) => a.type === 'discard');
    if (!greedy || r() < 0.1) return discards[Math.floor(r() * discards.length)];
    const st = game.state;
    const opts = discardOptions(st.hands[p].map((t) => t.kind), st.melds[p]);
    const bestKind = opts[0].kind;
    return discards.find((a) => a.kind === bestKind) || discards[0];
  }
}

export function playToEnd(game, step, maxSteps = 200000) {
  let n = 0;
  while (game.state.phase !== 'gameEnd') {
    if (++n > maxSteps) throw new Error('game did not finish');
    if (!step(game)) throw new Error(`no player can act in phase ${game.state.phase}`);
  }
  return n;
}

import { parseKinds, buildTileSet } from '../../src/engine/index.js';

/**
 * Put a game into a chosen position while keeping all 144 tiles accounted for.
 * spec: { hands: [str|null x4], melds: {p: [{type, kinds: str, concealed}]}, bonus: {p: str},
 *         front: str (next wall draws, in order), back: str (next replacement draws, in order),
 *         wallSize: n (live wall length; spare tiles go into discard piles), turn, drew: bool,
 *         firstTurn: bool (leave discardCount 0 / no calls so heavenly/earthly can happen) }
 */
export function rig(game, spec) {
  const s = game.state;
  const pool = buildTileSet();
  const take = (kind) => {
    const i = pool.findIndex((t) => t.kind === kind);
    if (i < 0) throw new Error(`rig: no tile ${kind} left`);
    return pool.splice(i, 1)[0];
  };
  s.hands = [[], [], [], []]; s.melds = [[], [], [], []]; s.bonus = [[], [], [], []]; s.discards = [[], [], [], []];
  for (let p = 0; p < 4; p++) {
    for (const m of spec.melds?.[p] || []) {
      const tiles = parseKinds(m.kinds).map(take);
      s.melds[p].push({ type: m.type, kinds: tiles.map((t) => t.kind), tiles: tiles.map((t) => t.id), concealed: !!m.concealed });
    }
    s.bonus[p] = parseKinds(spec.bonus?.[p] || '').map(take);
  }
  for (let p = 0; p < 4; p++) if (spec.hands[p]) s.hands[p] = parseKinds(spec.hands[p]).map(take);
  const front = parseKinds(spec.front || '').map(take);
  const back = parseKinds(spec.back || '').map(take);
  // fill unspecified hands with tiles nobody needs (prefer kinds not mentioned)
  for (let p = 0; p < 4; p++) {
    if (spec.hands[p]) continue;
    const need = 13 - 3 * s.melds[p].length;
    while (s.hands[p].length < need) {
      const i = pool.findIndex((t) => !t.kind.startsWith('f') && !t.kind.startsWith('n'));
      s.hands[p].push(pool.splice(i, 1)[0]);
    }
  }
  // remaining pool: bonus tiles must not end up in the wall unless asked → put them in discard pile? No:
  // flowers can't be discarded, so give spare bonus tiles to bonus areas of player 3 unless the spec placed them.
  const spareBonus = pool.filter((t) => t.kind[0] === 'f' || t.kind[0] === 'n');
  const spare = pool.filter((t) => !(t.kind[0] === 'f' || t.kind[0] === 'n'));
  const wallSize = spec.wallSize ?? (front.length + back.length + spare.length);
  const middleCount = Math.max(0, wallSize - front.length - back.length);
  const middle = spare.splice(0, middleCount);
  s.wall = [...front, ...middle, ...back.reverse()];
  // leftovers go to discard piles (round robin) so the count stays 144
  spare.forEach((t, i) => s.discards[i % 4].push(t));
  if (spec.keepBonusInWall) s.wall.splice(front.length, 0, ...spareBonus);
  else spareBonus.forEach((t) => s.bonus[spec.spareBonusTo ?? 3].push(t));
  s.turn = spec.turn ?? s.dealer;
  s.phase = 'turn';
  s.claim = null; s.result = null; s.lastDiscard = null;
  s.discardCount = spec.firstTurn ? 0 : 5;
  s.callsMade = !spec.firstTurn;
  const drew = spec.drew ?? true;
  s.drawn = drew ? s.hands[s.turn][s.hands[s.turn].length - 1] : null;
  s.turnInfo = { drew, replacement: null, kongChain: 0, lastTile: false };
  if (game.tileCount() !== 144) throw new Error(`rig: ${game.tileCount()} tiles`);
  return game;
}

/** Discard the first tile of the given kind for player p. */
export function discardKind(game, p, kind) {
  const t = game.state.hands[p].find((x) => x.kind === kind);
  if (!t) throw new Error(`player ${p} has no ${kind}`);
  return game.act(p, { type: 'discard', tileId: t.id });
}
export const passAll = (game) => {
  for (let p = 0; p < 4; p++) if (game.legalActions(p).some((a) => a.type === 'pass')) game.act(p, { type: 'pass' });
};
