import { h } from '../dom.js';
import { meiSays } from '../teacher.js';
import { tileSVG } from '../tiles-svg.js';
import { ICONS, cloudSVG, plumBranchSVG, inkMountainsSVG, sealDividerSVG, lessonArtSVG } from '../decor.js';
import { applyArt, swapInArt } from '../art.js';
import { rankName, rankInfo } from '../../profile/rank.js';
import { loadLearn } from '../engine.js';
import { SAYINGS } from '../../learn/sayings.js';
const LOTUS = '<svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><g fill="none" stroke="#8e2318" stroke-width="2" stroke-linejoin="round"><path d="M24 10c-5 6-6 13 0 22 6-9 5-16 0-22z" fill="#f3b6c3"/><path d="M24 32c-9-2-15-8-16-16 7 1 12 6 16 16z" fill="#f6c9d2"/><path d="M24 32c9-2 15-8 16-16-7 1-12 6-16 16z" fill="#f6c9d2"/><path d="M6 36c8 4 28 4 36 0" stroke="#3f6f5a"/><path d="M10 40c6 2 22 2 28 0" stroke="#3f6f5a" opacity=".6"/></g></svg>';

function greeting(p, lessonsDone, total) {
  const hr = new Date().getHours();
  const hello = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  const name = p.name && p.name !== 'Player' ? `, ${p.name}` : '';
  if (!lessonsDone) return { pose: 'smile', text: `${hello}${name}! I am **Master Kong**, Confucius. Never played mahjong before? Wonderful. We will start from the very first tile. Tap **Learn**, and welcome to my garden.` };
  if (total && lessonsDone >= total) return { pose: 'cheer', text: `${hello}${name}! You've finished every lesson — now let's see you win a few hands. Tap **Play** when you're ready.` };
  return { pose: 'explain', text: `${hello}${name}! You've done **${lessonsDone}** lesson${lessonsDone === 1 ? '' : 's'} so far. Shall we carry on, or play a friendly game?` };
}

export async function render(main, _params, ctx) {
  ctx.hideBar();
  main.classList.add('home');
  const p = ctx.store.load();
  const learn = await loadLearn();
  const total = learn?.LESSONS?.length || 0;
  const done = Object.values(p.lessons || {}).filter((l) => l.done).length;
  const g = greeting(p, done, total);
  const r = rankInfo(p.rank.index);

  const fan = (kinds) => `<span class="fan">${kinds.map((k, i) => `<span style="--i:${i - (kinds.length - 1) / 2}">${tileSVG(k, { size: 44, labels: false })}</span>`).join('')}</span>`;

  const items = [
    { href: '#/learn', cls: 'primary', title: 'Learn', zh: '學', sub: total ? `${done} of ${total} lessons done` : 'Step-by-step lessons', icon: ICONS.learn, art: 'menu-learn' },
    { href: '#/play', cls: '', title: 'Play', zh: '玩', sub: 'A friendly game against 3 computer players', icon: fan(['m5', 'dR', 'p5']), art: 'menu-play' },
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
      h('p.hero-sub', { html: 'Hong Kong style · learn with <span class="zh">孔子</span> Confucius' })),
    h('div.hero-tiles', { html: ['wE', 'wS', 'wW', 'wN'].map((k) => tileSVG(k, { size: 40, labels: false })).join('') }));
  applyArt(hero, 'bg-home');

  const menu = h('nav.home-menu', { 'aria-label': 'Main menu' },
    items.map((it, i) => h('a.menu-card', { href: it.href, class: it.cls },
      h('span.menu-ink', { html: lessonArtSVG([2, 12, 9, 6, 4, 7][i] || 1, 92) }),
      swapInArt(h('span.menu-icon', { html: it.icon }), it.art),
      h('span.menu-text', {},
        h('span.menu-title', { html: `${it.title} <span class="zh">${it.zh}</span>` }),
        h('span.menu-sub', {}, it.sub)),
      h('span.menu-arrow', { 'aria-hidden': 'true' }, '›'))));

  const day = Math.floor(Date.now() / 86400000), say = SAYINGS[day % SAYINGS.length];
  main.append(hero,
    h('div.home-greet', {}, meiSays(g.text, { pose: g.pose, size: 104 })),
    h('figure.home-saying', {}, h('div.ink-foot', { html: inkMountainsSVG({ height: 70 }) }), h('p.zh', {}, say.zh), h('p', {}, say.en), h('figcaption', {}, `Saying of the day · ${say.who}, ${say.src}`)),
    menu,
    h('div.ink-divider', { html: sealDividerSVG('和') }),
    h('footer.home-foot', {},
      h('a', { href: '#/tiles' }, 'Tile gallery 牌'), ' · ',
      h('a', { href: '#/scoring/reference' }, 'All scoring hands'), ' · ',
      h('span.muted', {}, 'Works offline once loaded')));
}
