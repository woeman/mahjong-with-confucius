// "How did they win?" A step-by-step walk through another player's winning hand, in lesson markup
// (**bold**, [[m5]] tiles). Pure: takes the hand result and the player names, returns the steps.
import { nameOf, suitOf, isDragon, isWind } from '../engine/tiles.js';

const SUIT_NAME = { m: 'Characters', p: 'Dots', s: 'Bamboo' };
const tiles = (ks) => ks.map((k) => `[[${k}]]`).join('');

function setLine(m) {
  const shown = m.exposed || m.concealed === false ? ' (claimed, so it was on show)' : '';
  if (m.type === 'chow') return `${tiles(m.kinds)} a **chow**: a run of three in one suit${shown}.`;
  if (m.type === 'kong') return `${tiles(m.kinds)} a **kong**: four ${nameOf(m.kinds[0])} tiles${shown}.`;
  return `${tiles(m.kinds)} a **pung**: three ${nameOf(m.kinds[0])} tiles${shown}.`;
}

/**
 * r: the engine's hand result (type 'win'); names: player names by seat; human: your seat.
 * Returns [{ title, text }].
 */
export function winWalkthrough(r, names, human = 0) {
  if (r?.type !== 'win' || !r.score) return [];
  const w = r.winner, who = names[w];
  const d = r.score.decomposition || {};
  const steps = [];

  // 1. the shape
  if (d.shape === 'standard') {
    const lines = (d.melds || []).map(setLine);
    if (d.pair) lines.push(`${tiles([d.pair, d.pair])} and the **pair**: two ${nameOf(d.pair)} tiles.`);
    steps.push({ title: 'Four sets and a pair', text: `Every winning hand splits into four sets and a pair. ${who}'s hand split like this:\n${lines.map((l) => `• ${l}`).join('\n')}` });
  } else {
    steps.push({ title: 'A special hand', text: `${who} won with a special hand that doesn't need four sets and a pair: **${r.score.items.map((i) => i.name).join(', ')}**.` });
  }

  // 2. the winning tile
  const wt = r.winTile ? `the ${nameOf(r.winTile)} [[${r.winTile}]]` : 'the last tile';
  steps.push({
    title: 'The winning tile',
    text: r.selfDrawn ? `The last tile they needed was ${wt}, and they **drew it themselves** from the wall. That is called self-drawn, so everyone pays.`
      : r.from === human ? `The last tile they needed was ${wt}, and **you threw it**. Whoever throws the winning tile pays for the whole hand.`
        : `The last tile they needed was ${wt}, thrown by ${names[r.from]}. ${names[r.from]} pays for the whole hand.`,
  });

  // 3. the faan
  const items = r.score.items || [];
  const faanLines = items.map((i) => `• **${i.name.replace(/\s*[\u3400-\u9fff]+/g, '')}**, ${i.faan} faan. ${i.explain || ''}`.trim());
  steps.push({
    title: `Counting the faan: ${r.score.faan}`,
    text: items.length ? `Faan are points for special things about a hand. Theirs came from:\n${faanLines.join('\n')}\nThat makes **${r.score.faan} faan**, worth **${r.score.basePoints} points**.`
      : `This hand had no special features (a "chicken hand"), so it was worth very little: **${r.score.basePoints} points**.`,
  });

  // 4. what you could have spotted
  const shown = (r.melds?.[w] || []).filter((m) => !m.concealed);
  const tips = [];
  const ids = new Set(items.map((i) => i.id));
  const shownSuits = new Set(shown.map((m) => suitOf(m.kinds[0])).filter(Boolean));
  if (ids.has('allOneSuit') || ids.has('mixedOneSuit')) {
    const s = shownSuits.size === 1 ? SUIT_NAME[[...shownSuits][0]] : 'one suit';
    tips.push(shown.length ? `Their sets on show were all **${s}**. When someone's claimed sets are all one suit, they are probably collecting it, so **hold back tiles of that suit**.`
      : `They collected just **${s}**. Their sets were hidden, but if a player throws away every other suit, they are collecting the one they keep.`);
  }
  if (ids.has('allPungs')) tips.push('They made **all pungs**. A player who claims pung after pung wants pairs: be careful throwing a tile when you can see only one or two of it.');
  if (shown.some((m) => isDragon(m.kinds[0]) || isWind(m.kinds[0]))) tips.push('They had an **honour pung** on show, which is worth faan. Honour pungs make a hand valuable quickly.');
  if (!r.selfDrawn && r.from === human) tips.push(`Your ${nameOf(r.winTile)} was the tile they needed. Late in a hand, the **safest tiles to throw** are ones the other players have just thrown themselves.`);
  if (!shown.length && !tips.length) tips.push('Their whole hand was hidden, so there was little to spot. In that case simply **keep building your own hand**.');
  if (!tips.length) tips.push(`Watch the sets each player has on show: they tell you what that player is collecting. ${who}'s claimed sets were a clue.`);
  steps.push({ title: 'What you could have spotted', text: tips.join('\n') });
  return steps;
}
