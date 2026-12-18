import { h, richText } from '../dom.js';
import { meiSays } from '../teacher.js';
import { tileSVG, tilesRowHTML } from '../tiles-svg.js';
import { ICONS, cloudSVG, plumBranchSVG, inkMountainsSVG, sealDividerSVG, lessonArtSVG } from '../decor.js';
import { applyArt, swapInArt } from '../art.js';
import { rankName, rankInfo } from '../../profile/rank.js';
import { loadLearn } from '../engine.js';
import { SAYINGS } from '../../learn/sayings.js';
import { loadSavedGame } from '../saved-game.js';
import { currentStreak, markPracticeDay } from '../../profile/streak.js';
const LOTUS = '<svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><g fill="none" stroke="#8e2318" stroke-width="2" stroke-linejoin="round"><path d="M24 10c-5 6-6 13 0 22 6-9 5-16 0-22z" fill="#f3b6c3"/><path d="M24 32c-9-2-15-8-16-16 7 1 12 6 16 16z" fill="#f6c9d2"/><path d="M24 32c9-2 15-8 16-16-7 1-12 6-16 16z" fill="#f6c9d2"/><path d="M6 36c8 4 28 4 36 0" stroke="#3f6f5a"/><path d="M10 40c6 2 22 2 28 0" stroke="#3f6f5a" opacity=".6"/></g></svg>';

/** A family table this phone was at in the last few hours (see screens/family.js). */
function familyTable() {
  const get = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
  const recent = (x) => x && Date.now() - new Date(x.savedAt || x.at || 0).getTime() < 3 * 3600 * 1000;
  const j = get('mahjong.family.join.v1'), hst = get('mahjong.family.host.v1');
  if (recent(j) && j.code) return { href: `#/family/join/${j.code}`, title: `Back to the family table ${j.code}`, zh: '家', sub: 'Sit back down at the game you were playing on this phone.', alt: { href: '#/family', text: 'Something else' } };
  if (recent(hst) && hst.code && hst.started) return { href: '#/family/host/resume', title: `Re-open your family table ${hst.code}`, zh: '家', sub: 'Everyone else\'s phones reconnect once it\'s open.', alt: { href: '#/family', text: 'Something else' } };
  return null;
}

/** The one thing to do next, at the top of the screen: carry on a game, start learning, or play. */
function nextStep(p, learn) {
  const fam = familyTable();
  if (fam) return fam;
  const saved = loadSavedGame();
  if (saved) return { href: '#/play', title: 'Continue your game', zh: '對局', sub: `Hand ${saved.hand || 1} · ${saved.cfg?.length === 'full' ? 'full game' : 'East round'} · it was saved on this device`, alt: null };
  const L = p.lessons || {};
  const quickDone = L['l00-quick']?.done, guidedDone = L['l12-first-game']?.done;
  const anyDone = Object.values(L).some((l) => l.done);
  if (!quickDone && !anyDone) {
    return { href: `#/learn/l00-quick${L['l00-quick']?.at ? `/${L['l00-quick'].at}` : ''}`, title: L['l00-quick']?.at ? 'Carry on: quick start' : 'New to mahjong? Start here', zh: '開始',
      sub: 'About 20 minutes with Master Kong, ending with a guided game. Then you\'re ready to play.',
      alt: { href: '#/play', text: 'I know the rules — play now' } };
  }
  if (!guidedDone && learn?.LESSONS?.some((l) => l.id === 'l12-first-game')) {
    return { href: '#/learn/l12-first-game', title: 'Next: your guided game', zh: '開枱', sub: 'Play a whole hand with Master Kong telling you every move.', alt: { href: '#/play', text: 'Skip it — play a game' } };
  }
  if (!L['l13-second-game']?.done && !p.stats?.games && learn?.LESSONS?.some((l) => l.id === 'l13-second-game')) {
    return { href: '#/learn/l13-second-game', title: 'Next: a second guided game', zh: '二局', sub: 'Chow, kong, and what happens when your discard lets someone win.', alt: { href: '#/play/first', text: 'Skip it — play a real game' } };
  }
  if (!p.stats?.games) return { href: '#/play/first', title: 'Play your first real game', zh: '開局', sub: 'An easy table, with Master Kong marking his suggested move. Tap Hint any time.', alt: { href: '#/learn', text: 'More lessons' } };
  return { href: '#/play', title: 'Play a game', zh: '開局', sub: 'Three computer players are waiting. Tap Hint any time.', alt: { href: '#/learn', text: 'More lessons' } };
}

/**
 * Puzzle of the day: one choice puzzle a day, drawn from the lessons you have finished, so the rules
 * stick between games. Answered inline; the result is kept for the day.
 */
function dailyPuzzle(p, learn, ctx) {
  if (!learn?.checkAnswer) return null;
  const lessons = [learn.QUICK_START, ...(learn.LESSONS || [])].filter((l) => l && p.lessons?.[l.id]?.done);
  const pool = lessons.flatMap((l) => (l.practice || []).filter((s) => s.type === 'quiz' && s.choices?.length).map((s) => ({ l, s })));
  if (!pool.length) return null;
  const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
  const { l, s: step } = pool[(day * 7919) % pool.length];
  const done = p.daily?.day === day ? p.daily : null;
  const fb = h('div.fb-host', { 'aria-live': 'polite' });
  const btns = step.choices.map((c, i) => h('button.btn.choice', { type: 'button', disabled: !!done, onclick: () => {
    const res = learn.checkAnswer(step, i);
    btns.forEach((b, j) => { b.disabled = true; if (step.choices[j].correct) b.classList.add('right'); });
    if (!res.correct) btns[i].classList.add('wrong');
    fb.replaceChildren(h('div.feedback', { class: res.correct ? 'good' : 'bad', html: `<span class="fb-icon" aria-hidden="true">${res.correct ? '✓' : '✗'}</span><div>${richText(`**${res.correct ? 'Correct!' : 'Not quite.'}** ${res.feedback || ''}`)}<div class="small">Come back tomorrow for another puzzle.</div></div>` }));
    ctx.sound?.[res.correct ? 'good' : 'bad']?.();
    markPracticeDay(ctx.store);
    ctx.store.update((q) => { q.daily = { day, right: res.correct }; if (res.correct) q.stats.puzzlesRight = (q.stats.puzzlesRight || 0) + 1; return q; });
  } }, h('span', { html: richText(c.text) }), c.tiles?.length ? h('span', { html: tilesRowHTML(c.tiles, { size: 26 }) }) : null));
  if (done) {
    btns.forEach((b, j) => { if (step.choices[j].correct) b.classList.add('right'); });
    fb.append(h('p.small.muted', {}, done.right ? 'You solved today\'s puzzle. Come back tomorrow for another!' : 'Today\'s answer is marked. Come back tomorrow for another!'));
  }
  return h('section.card.lattice.daily-puzzle', {},
    h('h2.panel-title', { html: 'Puzzle of the day <span class="zh">日課</span>' }),
    h('p.small.muted', {}, `From ${l.number ? `Lesson ${l.number}` : 'the quick start'}: ${l.title}`),
    step.tiles?.length ? h('div.dp-tiles', { html: tilesRowHTML(step.tiles, { size: 34 }) }) : null,
    h('p.dp-q', { html: richText(step.text) }),
    h('div.choices', {}, btns), fb);
}

function greeting(p, lessonsDone, total) {
  const hr = new Date().getHours();
  const hello = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  const name = p.name && p.name !== 'Player' ? `, ${p.name}` : '';
  if (!lessonsDone) return { pose: 'smile', text: `${hello}${name}! I am **Master Kong**, Confucius. Never played mahjong before? Wonderful. We will start from the very first tile. Tap **Start here**, and welcome to my garden.` };
  if (total && lessonsDone >= total) return { pose: 'cheer', text: `${hello}${name}! You've finished every lesson — now let's see you win a few hands. Tap **Play** when you're ready.` };
  return { pose: 'explain', text: `${hello}${name}! You've done **${lessonsDone}** lesson${lessonsDone === 1 ? '' : 's'} so far. Shall we carry on, or play a friendly game?` };
}

export async function render(main, _params, ctx) {
  ctx.hideBar();
  main.classList.add('home');
  const p = ctx.store.load();
  const learn = await loadLearn();
  const total = learn?.LESSONS?.length || 0;
  const done = (learn?.LESSONS || []).filter((l) => p.lessons?.[l.id]?.done).length;
  const g = greeting(p, done, total);
  const r = rankInfo(p.rank.index);

  const fan = (kinds) => `<span class="fan">${kinds.map((k, i) => `<span style="--i:${i - (kinds.length - 1) / 2}">${tileSVG(k, { size: 44, labels: false })}</span>`).join('')}</span>`;

  const items = [
    { href: '#/learn', cls: 'primary', title: 'Learn', zh: '學', sub: total ? `${done} of ${total} lessons done` : 'Step-by-step lessons', icon: ICONS.learn, art: 'menu-learn' },
    { href: '#/play', cls: '', title: 'Play', zh: '玩', sub: 'A friendly game against 3 computer players', icon: fan(['m5', 'dR', 'p5']), art: 'menu-play' },
    { href: '#/family', cls: '', title: 'Family Table', zh: '家', sub: 'Play together, each on your own phone', icon: fan(['wE', 'wS', 'wW', 'wN']), art: 'menu-family' },
    { href: '#/drills', cls: '', title: 'Quick Drills', zh: '習', sub: 'Two-minute rounds: which tile wins, which to throw', icon: fan(['p3', 'p4', 's5']), art: 'menu-drills' },
    { href: '#/scoring', cls: '', title: 'Scoring Helper', zh: '計', sub: 'Count the faan of any hand', icon: ICONS.scoring, art: 'menu-scoring' },
    { href: '#/profile', cls: '', title: 'Profile & Rank', zh: '段', sub: `${rankName(r.index)}`, icon: ICONS.profile, art: 'menu-profile' },
    { href: '#/garden', cls: 'slim', title: 'Sit in the Garden', zh: '靜', sub: 'Music, rain and lanterns, no game', icon: LOTUS, art: 'menu-garden' },
    { href: '#/settings', cls: 'slim', title: 'Settings', zh: '設', sub: 'Tile labels, speed, sound', icon: ICONS.settings, art: 'menu-settings' },
  ];

  const hero = h('section.home-hero', {},
    h('div.hero-plum', { html: plumBranchSVG({ width: 200, opacity: 0.9 }) }),
    h('div.hero-clouds', { html: cloudSVG({ color: 'var(--gold)', width: 140, opacity: 0.55 }) + cloudSVG({ color: 'var(--gold)', width: 110, opacity: 0.4 }) }),
    h('div.hero-seal', { html: '<span>麻</span><span>雀</span>' }),
    h('div.hero-text', {},
      h('h1.hero-title', {}, 'Mahjong'),
      h('p.hero-sub', { html: 'Hong Kong style · learn with <span class="zh">孔子</span>&nbsp;Confucius' })),
    h('div.hero-tiles', { html: ['wE', 'wS', 'wW', 'wN'].map((k) => tileSVG(k, { size: 40, labels: false })).join('') }));
  applyArt(hero, 'bg-home');

  const menu = h('nav.home-menu', { 'aria-label': 'Main menu' },
    items.map((it, i) => h('a.menu-card', { href: it.href, class: it.cls },
      h('span.menu-ink', { html: lessonArtSVG([2, 12, 8, 3, 9, 6, 4, 7][i] || 1, 92) }),
      swapInArt(h('span.menu-icon', { html: it.icon }), it.art),
      h('span.menu-text', {},
        h('span.menu-title', { html: `${it.title} <span class="zh">${it.zh}</span>` }),
        h('span.menu-sub', {}, it.sub)),
      h('span.menu-arrow', { 'aria-hidden': 'true' }, '›'))));

  const ns = nextStep(p, learn);
  const start = h('section.home-start', { 'aria-label': 'What to do next' },
    h('a.start-main', { href: ns.href },
      h('span.start-text', {},
        h('span.start-title', { html: `${ns.title} <span class="zh">${ns.zh}</span>` }),
        h('span.start-sub', {}, ns.sub)),
      h('span.start-arrow', { 'aria-hidden': 'true' }, '›')),
    ns.alt ? h('a.start-alt', { href: ns.alt.href }, `${ns.alt.text} ›`) : null);
  const streak = currentStreak(p.streak);
  if (streak || p.streak?.best) {
    start.append(h('div.home-streak', { 'data-ui': 'streak', title: `Best: ${p.streak.best} days` },
      h('span.streak-num', {}, String(streak)),
      h('span', {}, streak >= 2 ? `days in a row! ${p.streak.day === Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000) ? 'See you tomorrow.' : 'Play a hand, a drill or the puzzle today to keep it going.'}`
        : streak === 1 ? 'day of practice. Come back tomorrow to start a streak!' : `Your best streak was ${p.streak.best} days. Practise today to start a new one.`)));
  }

  const day = Math.floor(Date.now() / 86400000), say = SAYINGS[day % SAYINGS.length];
  main.append(hero,
    start,
    h('div.home-greet', {}, meiSays(g.text, { pose: g.pose, size: 104 })),
    dailyPuzzle(p, learn, ctx),
    menu,
    h('figure.home-saying', {}, h('div.ink-foot', { html: inkMountainsSVG({ height: 70 }) }), h('p.zh', {}, say.zh), h('p', {}, say.en), h('figcaption', {}, `Saying of the day · ${say.who}, ${say.src}`)),
    h('div.ink-divider', { html: sealDividerSVG('和') }),
    h('footer.home-foot', {},
      h('a', { href: '#/tiles' }, 'Tile gallery 牌'), ' · ',
      h('a', { href: '#/scoring/reference' }, 'All scoring hands'), ' · ',
      h('span.muted', {}, 'Works offline once loaded')));
}
