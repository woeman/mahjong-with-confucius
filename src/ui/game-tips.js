// End-of-game "What to work on": Master Kong looks back over the whole game (his review moments
// and how hands ended) and picks up to three things to practise, each with somewhere to practise it.

/**
 * moments: review moments ({ claim?, missedWin?, chosen, best }); g: { hands, won, dealtIn }.
 * Returns [{ text, href, label }] (lesson markup in text), best first.
 */
export function gameTips(moments = [], g = { hands: 0, won: 0, dealtIn: 0 }) {
  const tips = [];
  const missed = moments.filter((m) => m.missedWin).length;
  const claimMiss = moments.filter((m) => m.claim && !m.missedWin);
  const passedBad = claimMiss.filter((m) => m.chosen?.type === 'pass').length;
  const claimedBad = claimMiss.filter((m) => m.chosen?.type !== 'pass').length;
  const throws = moments.filter((m) => !m.claim && !m.missedWin && m.chosen?.type === 'discard').length;

  if (missed) tips.push({ text: `You missed **${missed === 1 ? 'a win' : `${missed} wins`}**. Whenever the gold **Win** button lights up, tap it!`, href: '#/drills/win', label: 'Practise spotting wins' });
  if (g.hands >= 2 && g.dealtIn / g.hands >= 0.3) tips.push({ text: `Your discards won the hand for someone else **${g.dealtIn} times**. Late in a hand, throw tiles that others have just thrown: those are the safest.`, href: '#/learn', label: 'Revisit the lessons' });
  if (passedBad >= 2) tips.push({ text: `You passed on **${passedBad} good claims**. Claiming a pung or chow builds your hand faster, so look at the Pung and Chow buttons when they appear.`, href: '#/learn', label: 'Revisit claiming' });
  if (claimedBad >= 2) tips.push({ text: `You claimed **${claimedBad} tiles** that I would have passed on. A claim shows your set to everyone and can break a hidden hand, so only claim when it helps you.`, href: '#/learn', label: 'Revisit claiming' });
  if (throws >= 3) tips.push({ text: `I would have thrown a different tile **${throws} times**. Throw lonely tiles first: honours you have only one of, and numbers with no neighbours.`, href: '#/drills/throw', label: 'Practise choosing throws' });
  if (!tips.length) {
    tips.push(g.won ? { text: 'I saw very little to correct this game. You are ready for something harder!', href: '#/progress', label: 'See your progress' }
      : { text: 'You played sensibly. Wins will come: keep your hand flexible and watch for the Win button.', href: '#/drills', label: 'Try a quick drill' });
  }
  return tips.slice(0, 3);
}
