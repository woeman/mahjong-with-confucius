// First-time milestones: Master Kong stamps a red seal the first time you do each of these.
// Kept on the profile as { [id]: ISO date }. Guided games count too: a first pung is a first pung.
export const MILESTONES = [
  { id: 'pung', seal: '碰', title: 'First pung', text: 'Three of a kind, claimed from the table.' },
  { id: 'chow', seal: '上', title: 'First chow', text: 'A run of three, taken from the player on your left.' },
  { id: 'kong', seal: '槓', title: 'First kong', text: 'Four of a kind, and a spare tile from the back of the wall.' },
  { id: 'ready', seal: '聽', title: 'First ready hand', text: 'One tile away from winning.' },
  { id: 'win', seal: '糊', title: 'First win', text: 'Four sets and a pair: 食糊!' },
  { id: 'selfDrawn', seal: '摸', title: 'First self-drawn win', text: 'You drew the winning tile yourself.' },
  { id: 'threeFaan', seal: '番', title: 'Three faan', text: 'A win worth 3 faan or more, enough for a real Hong Kong table.' },
  { id: 'game', seal: '局', title: 'First full game', text: 'You played a game all the way to the final scores.' },
];

/** Record a milestone; returns its description when it is new, otherwise null. */
export function earnMilestone(store, id) {
  const m = MILESTONES.find((x) => x.id === id);
  if (!m) return null;
  let isNew = false;
  store.update((p) => {
    p.milestones ||= {};
    if (!p.milestones[id]) { p.milestones[id] = new Date().toISOString(); isNew = true; }
    return p;
  });
  return isNew ? m : null;
}
