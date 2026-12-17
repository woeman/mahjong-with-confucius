// @ts-nocheck
// A small, honest opponent: win when legal, kong to free a set, claim only when
// the hand gets closer to ready, otherwise throw the discard that lowers shanten.
import { shanten } from "./engine/hand.js";

function dropKinds(kinds, drop) {
  const left = kinds.slice();
  for (const k of drop) {
    const i = left.indexOf(k);
    if (i >= 0) left.splice(i, 1);
  }
  return left;
}

function honor(kind) {
  return kind[0] === "w" || kind[0] === "d";
}

export function bestDiscard(game, p, legal) {
  const discards = (legal || game.legalActions(p)).filter((a) => a.type === "discard");
  const hand = game.state.hands[p];
  const melds = game.state.melds[p];
  let best = discards[0] || null;
  let bestS = 99;
  for (const d of discards) {
    const kinds = hand.filter((t) => t.id !== d.tileId).map((t) => t.kind);
    const s = shanten(kinds, melds, game.rules);
    const better =
      s < bestS ||
      (s === bestS && best && honor(d.kind) && !honor(best.kind));
    if (better) {
      bestS = s;
      best = d;
    }
  }
  return best;
}

export function botAction(game, p) {
  const legal = game.legalActions(p);
  if (!legal.length) return null;
  const win = legal.find((a) => a.type === "win");
  if (win) return win;
  const phase = game.state.phase;
  if (phase === "handEnd" || phase === "gameEnd") return legal.find((a) => a.type === "next") || legal[0];
  if (phase === "claim") {
    const claim = game.state.claim;
    const melds = game.state.melds[p];
    const kinds = game.state.hands[p].map((t) => t.kind);
    const base = shanten(kinds, melds, game.rules);
    let best = legal.find((a) => a.type === "pass");
    let bestS = base;
    for (const a of legal) {
      if (a.type !== "pung" && a.type !== "kong" && a.type !== "chow") continue;
      let need = [];
      if (a.type === "chow") {
        const counts = {};
        for (const k of a.kinds) counts[k] = (counts[k] || 0) + 1;
        counts[claim.tile.kind] -= 1;
        for (const [k, n] of Object.entries(counts)) for (let i = 0; i < n; i++) need.push(k);
      } else need = Array(a.type === "kong" ? 3 : 2).fill(claim.tile.kind);
      const s = shanten(dropKinds(kinds, need), [...melds, { type: a.type }], game.rules);
      if (s < bestS) {
        bestS = s;
        best = a;
      }
    }
    return best;
  }
  const kong = legal.find((a) => a.type === "kong");
  if (kong) return kong;
  return bestDiscard(game, p, legal);
}
