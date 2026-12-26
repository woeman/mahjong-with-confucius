// Watch mode: one real hand of Hong Kong mahjong. The engine deals and rules, the game's own AI chooses for all four
// seats, and this file only decides how it looks: when a hand reaches out, how long a tile hovers, what the camera sees.
import { createGame, HK_RULES, shanten } from '../engine/index.js';
import { createAI } from '../ai/index.js';

export const NAMES = ['Confucius', 'Laozi', 'Zhuangzi', 'The Buddha'];
const CALL = { chow: ['上', 'Chow'], pung: ['碰', 'Pung'], kong: ['槓', 'Kong'], win: ['食糊', 'Mahjong'], self: ['自摸', 'Self-drawn'] };
const rnd = (seed) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** Build the walls (or wash the tiles first), then deal. */
export async function deal(S, H, cam, { wash = 0 } = {}) {
  const { tiles, wait } = S;
  const wall = tiles.newWall(H.seed), all = new Set(wall.map((_, i) => i));
  const built = () => new Map(wall.map((t) => [t.id, { ...tiles.wallPose(t.id, all), z: 'wall' }]));
  if (wash) {
    tiles.startWash(); let power = 1; const end = S.time + wash;
    S.tick = (dt) => { power = Math.min(1, Math.max(0, (end - S.time) / 0.9)); tiles.washStep(dt, power * 1.15); for (let p = 0; p < 4; p++) { const a = S.time * (2.2 + p * 0.3) + p * 1.7; if (power > 0.2) S.reach(p, tiles.at(p, Math.cos(a) * 0.12, 0.27 + Math.sin(a) * 0.09, 0.03).setY(S.TOP + 0.02), 0.3); } };
    cam?.wash?.(); await wait(wash); S.tick = null; tiles.endWash();
    const order = tiles.order(); tiles.settle(built(), (id) => { const i = order.get(id); return { delay: (i % 36) * 0.026 + (i % 2 ? 0 : 0.12), dur: 0.5, arc: 0.05 }; });
    for (let k = 0; k < 4; k++) S.reach(k, tiles.at(k, 0.1, 0.36, 0).setY(S.TOP + 0.05), 1.3);
    await wait(1.9);
  } else { tiles.settle(built(), { dur: 0 }); tiles.calm(); }
  const game = createGame({ rules: HK_RULES, seed: H.seed, players: NAMES.map((name) => ({ name, kind: 'ai' })), options: { minFaan: H.minFaan ?? 1, length: 'east' } });
  if (game.tileCount() !== 144) throw new Error('tiles missing');
  cam?.deal?.();
  await wait(0.7);
  // four at a time from the wall, dealer first, as at a real table
  const order = tiles.order(), poses = tiles.layout(game.state);
  tiles.settle(poses, (id, pose) => { const i = order.get(id); return pose.z === 'wall' ? { delay: 2.6, dur: 0.2, arc: 0 } : i > 60 ? { delay: 3.0, dur: 0.5 } : { delay: Math.floor(i / 4) * 0.19, dur: 0.46, arc: 0.07 }; });
  S.point(0);
  await wait(3.4);
  return game;
}

/** Play the hand out. cam = the director's callbacks; text = the caption and call-flash functions. */
export async function play(S, game, H, cam, text) {
  const { tiles, wait } = S, bots = [0, 1, 2, 3].map((i) => createAI(H.levels?.[i] || H.level || 'hard', { seed: H.seed + i + 1 }));
  const R = rnd(H.seed * 7 + 3), pace = H.pace ?? 1, st = () => game.state;
  const pick = (p) => { const legal = game.legalActions(p); return { legal, a: bots[p].chooseAction(game.view(p), legal, game.rules), ranked: bots[p].lastDecision?.ranked }; };
  let turns = 0, ready = false;
  const near = (p, id) => (st().discards[p].at(-1)?.id === id);
  const settle = (extra) => { const s = st(), dr = s.phase === 'turn' && s.drawn ? s.drawn.id : -1; tiles.settle(tiles.layout(s), (id, pose, t) => (id === dr ? { delay: 0.42 * pace, dur: 0.42, arc: 0.075 } : pose.z === 'hand' && t.zone === 'hand' ? { delay: 0.3 * pace, dur: 0.35, arc: 0 } : extra?.(id, pose, t) || {}));
    if (dr >= 0) { const p = s.turn, from = tiles.pos(dr); later(0.3 * pace, () => { S.reach(p, from, 0.45); S.point(p); }); } };
  const later = (s, fn) => { wait(s).then(fn); };
  for (let guard = 0; guard < 700; guard++) {
    const s = st();
    if (s.phase === 'handEnd' || s.phase === 'gameEnd') break;
    if (s.phase === 'claim') {
      const tile = s.claim.tile, before = game.events.length;
      for (let q = 0; q < 4 && st().phase === 'claim'; q++) if (game.legalActions(q).length) game.act(q, pick(q).a);
      const evs = game.events.slice(before), c = evs.find((e) => e.type === 'claim'), win = evs.find((e) => e.type === 'win');
      if (win) return finish(win);
      if (c) {
        const p = c.player;
        cam.claim?.(p, c.claim); S.figs[p].play(p ? 'point' : 'talk', 0.4); text.call(p, CALL[c.claim]);
        for (let q = 0; q < 4; q++) S.gaze(q, tiles.pos(tile.id), 1.6);
        tiles.lift(tile.id, 0.02); await wait(0.62); S.reach(p, tiles.pos(tile.id), 0.6); await wait(0.28); tiles.calm();
        settle((id, pose) => (pose.z === 'meld' ? { dur: 0.6, arc: 0.06, delay: id === tile.id ? 0 : 0.18 } : {}));
        if (c.claim === 'kong') await wait(0.35);
        S.point(p); await wait(0.95);
      } else { settle(); await wait(0.1); }
      continue;
    }
    // ---- somebody's turn: they have drawn (or just claimed) and now choose
    const p = s.turn, me = p === 0; turns++;
    cam.turn?.(p, turns, s);
    const { a, legal, ranked } = pick(p), drawn = s.drawn?.id;
    await wait((drawn != null ? 0.86 : 0.1) * pace);
    if (a.type === 'win') { game.act(p, a); return finish(game.events.findLast((e) => e.type === 'win')); }
    if (a.type === 'kong') {
      cam.claim?.(p, 'kong'); text.call(p, CALL.kong); S.figs[p].play('argue', 0.4); await wait(0.5);
      game.act(p, a); settle((id, pose) => (pose.z === 'meld' ? { dur: 0.6, arc: 0.06 } : {})); await wait(1.25); continue;
    }
    if (me) {
      // the AI's own second thoughts become the hover: it touches what it weighed up, then takes its choice
      const alts = []; for (const r of ranked || []) if (r.action.type === 'discard' && r.action.kind !== a.kind && !alts.some((x) => x.kind === r.action.kind)) alts.push(r.action);
      const close = ranked && alts[0] && ranked[0].score - ranked.find((r) => r.action === alts[0]).score < 0.35;
      const doubt = turns < 6 ? 2 : close ? 1 + (R() < 0.45 ? 1 : 0) : R() < 0.3 ? 1 : 0;
      for (const x of alts.slice(0, doubt).reverse()) { tiles.lift(x.tileId, 0.013); await wait((0.3 + R() * 0.22) * pace); if (R() < 0.35) { tiles.lift(x.tileId, 0.026); await wait(0.34 * pace); } tiles.calm(); await wait(0.1); }
      tiles.lift(a.tileId, 0.014); await wait(0.24 * pace); tiles.lift(a.tileId, 0.03, 0.012); await wait(0.24 * pace);
      if (!S.figs[0].root.visible) S.gaze(2, tiles.pos(a.tileId), 1.5);
    } else {
      const t = tiles.pos(a.tileId); S.gaze(p, t, 1.2); await wait((0.12 + R() * 0.55) * pace * (legal.length > 14 ? 1.3 : 1)); S.reach(p, t, 0.35); await wait(0.24 * pace);
    }
    game.act(p, a); tiles.calm();
    const land = tiles.layout(st()).get(a.tileId)?.p.clone().setY(S.TOP) || tiles.pos(a.tileId);
    if (p || S.figs[0].root.visible) S.reach(p, land, 0.4);
    settle((id) => (id === a.tileId ? { dur: 0.42, arc: 0.055 } : {}));
    for (let q = 0; q < 4; q++) if (q !== p && R() < 0.5) S.gaze(q, land, 1.2);
    await wait(0.36 * pace);
    if (me && !ready) {
      const m = st().melds[0].map((x) => ({ type: x.type, kinds: x.kinds, concealed: !!x.concealed }));
      if (shanten(st().hands[0].map((x) => x.kind), m, game.rules) === 0) { ready = true; cam.ready?.(); text.say('One tile from winning', 3.4); }
    }
  }
  return finish(null);

  async function finish(win) {
    const r = st().result; if (!win || !r || r.type !== 'win') { text.say('The wall is empty. Nobody wins.', 4); await wait(4); return r; }
    const w = r.winner;
    text.call(w, r.selfDrawn ? CALL.self : CALL.win, true); cam.win?.(w);
    const id = r.selfDrawn ? null : st().lastDiscard?.tile?.id;
    if (id != null) tiles.lift(id, 0.03);
    S.petals(); S.figs[w].play('cheer', 0.3); S.point(w); await wait(1.5); tiles.calm();
    // turn the winning hand face up; a claimed winning tile joins the end of the row
    const poses = tiles.layout(st(), { show: w }); let n = 0;
    tiles.settle(poses, (i, pose) => (pose.z === 'open' ? { dur: 0.5, arc: 0.045, delay: (n++) * 0.055 } : {}));
    for (let q = 0; q < 4; q++) if (q !== w) wait(0.8 + q * 0.35).then(() => S.figs[q].play(r.from === q ? 'hit' : 'bow', 0.5));
    await wait(1.2 + n * 0.05);
    // the reveal: each set rises in turn, then the score
    cam.reveal?.(w); await wait(0.9);
    const lift = (ids, h) => ids.forEach((i) => tiles.lift(i, h));
    const row = [...poses].filter(([, v]) => v.z === 'open').map(([i]) => i), sets = groups(r, row);
    for (const g of sets) { lift(g, 0.014); await wait(0.36); }
    await wait(0.25); tiles.calm();
    text.score(w, r); await wait(H.hold ?? 4.6);
    return r;
  }
  /** The engine's own split of the winning hand into sets and a pair, as tile ids. */
  function groups(r, row) {
    const D = r.score?.decomposition, left = row.slice(), out = [], take = (k) => { const i = left.findIndex((x) => tiles.T[x].kind === k); return i < 0 ? null : left.splice(i, 1)[0]; };
    for (const m of D?.melds || []) if (m.fromHand) out.push(m.kinds.map(take).filter((x) => x != null));
    if (D?.pair) out.push([take(D.pair.kind || D.pair.kinds?.[0] || D.pair), take(D.pair.kind || D.pair.kinds?.[0] || D.pair)].filter((x) => x != null));
    if (left.length) out.push(left);
    return out;
  }
}
