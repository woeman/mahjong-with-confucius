// "Read my hand": Master Kong sorts your tiles into finished sets, almost-sets (and what each needs),
// a pair, and loose tiles, in plain words. Pure: returns lesson markup (**bold**, [[m5]]).
import { bestPartialSplit } from '../engine/hand.js';
import { nameOf, offset, isSuited } from '../engine/tiles.js';

const t = (ks) => ks.map((k) => `[[${k}]]`).join('');
const or = (ks) => (ks.length === 1 ? `the ${nameOf(ks[0])} ${t(ks)}` : `${ks.slice(0, -1).map((k) => `the ${nameOf(k)}`).join(', ')} or the ${nameOf(ks[ks.length - 1])} ${t(ks)}`);

/** What tiles finish a two-tile partial set. */
export function partialNeeds([a, b]) {
  if (a === b) return [a];
  if (!isSuited(a)) return [];
  const gap = Number(b[1]) - Number(a[1]);
  if (gap === 2) return [offset(a, 1)];
  return [offset(a, -1), offset(b, 1)].filter(Boolean);
}

/** kinds: your concealed tiles; melds: your claimed sets ({ type, kinds }). Returns markup lines. */
export function readHand(kinds, melds = []) {
  const s = bestPartialSplit(kinds, melds) || { sets: [], partials: [], pair: null, loose: [...kinds] };
  const lines = [];
  const done = [...melds.map((m) => m.kinds.slice(0, 3)), ...s.sets];
  const need = 4 - done.length;
  lines.push(done.length ? `**Finished sets (${done.length} of 4):** ${done.map(t).join(' · ')}` : '**Finished sets:** none yet. You need four sets and a pair.');
  if (s.partials.length) {
    lines.push(`**Almost sets:** ${s.partials.map((p) => {
      const n = partialNeeds(p);
      if (p[0] === p[1]) return `${t(p)} needs one more ${nameOf(p[0])} for a pung`;
      return `${t(p)} needs ${n.length ? or(n) : 'one more tile'}`;
    }).join('; ')}.`);
  }
  lines.push(s.pair ? `**Pair:** ${t(s.pair)}. Every winning hand needs exactly one pair.` : '**Pair:** not yet. Keep any two matching tiles as your pair.');
  if (s.loose.length) lines.push(`**Loose tiles:** ${t(s.loose)}. They don't belong to anything yet, so throw these first${s.loose.some((k) => !isSuited(k)) ? ' (lonely honour tiles especially)' : ''}.`);
  const plan = need <= 0 ? 'You have all four sets: just find the pair!'
    : `You still need **${need} more set${need === 1 ? '' : 's'}**${s.partials.length ? ', and your almost-sets are the place to start' : ''}.`;
  lines.push(plan);
  return lines;
}
