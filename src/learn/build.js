// Authoring helpers: lesson files write tiles in compact parseKinds notation; the builder turns
// every tile field into arrays of kind strings and assigns step ids. Output follows FORMAT.md.
import { parseKinds, WINDS } from '../engine/tiles.js';

export const T = (s) => (Array.isArray(s) ? [...s] : parseKinds(s));
const K = (s) => (typeof s === 'string' ? T(s)[0] : s);

/** Meld helper: M('pung', 'RRR') or M('chow', '345p', { concealed: true }) */
export const M = (type, tiles, extra = {}) => ({ type, kinds: T(tiles), concealed: false, ...extra });

function normMelds(ms) { return (ms || []).map((m) => ({ concealed: false, ...m, kinds: T(m.kinds) })); }

function normStep(s) {
  const o = { ...s };
  if (o.tiles != null) o.tiles = T(o.tiles);
  if (o.hand != null && o.type !== 'score') o.hand = T(o.hand);
  if (o.pool != null) o.pool = T(o.pool);
  if (o.best != null) o.best = T(o.best);
  if (o.discard != null) o.discard = K(o.discard);
  if (o.melds != null) o.melds = normMelds(o.melds);
  if (o.answers) o.answers = o.answers.map(T);
  if (o.groups) o.groups = o.groups.map((g) => ({ ...g, tiles: T(g.tiles) }));
  if (o.choices) o.choices = o.choices.map((c) => ({ ...c, ...(c.tiles != null ? { tiles: T(c.tiles) } : {}),
    ...(c.kinds != null ? { kinds: T(c.kinds) } : {}) }));
  if (o.type === 'score') {
    const h = o.hand;
    o.hand = { selfDrawn: false, seatWind: 'wE', roundWind: 'wE', bonus: [], melds: [], ...h,
      concealed: T(h.concealed), melds: normMelds(h.melds), winTile: K(h.winTile), bonus: T(h.bonus || []) };
    o.hand.seat = WINDS.indexOf(o.hand.seatWind);
  }
  if (!o.pose) o.pose = 'explain';
  return o;
}

export function lesson(meta, steps, practice) {
  const n = String(meta.number).padStart(2, '0');
  const mk = (arr, letter) => arr.map((s, i) => ({ id: `l${n}-${letter}${String(i + 1).padStart(2, '0')}`, ...normStep(s) }));
  return { ...meta, steps: mk(steps, 's'), practice: mk(practice, 'p') };
}
