// Profile & rank: name, avatar, dan/kyu ladder, stats, lesson progress, game history.
import { h, esc, toast } from '../dom.js';
import { avatarSVG, sealSVG } from '../decor.js';
import { MILESTONES } from '../../profile/milestones.js';
import { swapInArt } from '../art.js';
import { RANKS, rankInfo, rankName, rankProgress } from '../../profile/rank.js';
import { AVATARS } from '../../profile/store.js';
import { loadLearn } from '../engine.js';

const avatarEl = (id, size) => swapInArt(h('span.avatar', { html: avatarSVG(id, size), style: { width: `${size}px`, height: `${size}px` } }), `avatar-${id}`);

export async function render(main, _p, ctx) {
  ctx.setBar({ title: 'Profile & rank', zh: '段位', back: '#/' });
  const learn = await loadLearn();
  const draw = () => {
    const p = ctx.store.load();
    const r = rankInfo(p.rank.index);
    const prog = rankProgress(p.rank);
    const lessons = learn?.LESSONS || [];
    const done = lessons.filter((l) => p.lessons[l.id]?.done).length;
    const st = p.stats || {};
    const pl = st.placements || [0, 0, 0, 0];
    const nameIn = h('input', { type: 'text', value: p.name === 'Player' ? '' : p.name, placeholder: 'Type your name', maxlength: 24, 'aria-label': 'Your name' });
    nameIn.addEventListener('change', () => { ctx.store.update((q) => { q.name = nameIn.value.trim() || 'Player'; return q; }); toast('Name saved'); });

    const ladder = h('div.ladder', { role: 'list', 'aria-label': 'Rank ladder' }, RANKS.map((x) => h('div.rung', {
      role: 'listitem', class: `${x.tier}${x.index < p.rank.index ? ' passed' : ''}${x.index === p.rank.index ? ' current' : ''}`, title: rankName(x.index, { long: true }),
    }, h('span.zh', {}, x.zh), h('small', {}, x.tier === 'kyu' ? `${x.level} kyu` : `${x.level} dan`))));

    main.replaceChildren(h('div.grid', { style: { gap: '1rem', maxWidth: '900px', margin: '0 auto' } },
      h('section.card.lattice', {},
        h('div.prof-head', {}, avatarEl(p.avatar, 84),
          h('div', { style: { flex: 1 } }, h('div.field', { style: { margin: 0 } }, h('label', {}, 'Your name'), nameIn))),
        h('div.field', { style: { marginTop: '1rem' } }, h('span.field-label', {}, 'Choose an emblem'),
          h('div.avatars', {}, AVATARS.map((a) => h('button', { type: 'button', 'aria-pressed': String(p.avatar === a), 'aria-label': a, onclick: () => { ctx.store.update((q) => { q.avatar = a; return q; }); draw(); } },
            swapInArt(h('span', { html: avatarSVG(a, 58) }), `avatar-${a}`)))))),
      h('section.card', {},
        h('h2.panel-title', { html: 'Your rank <span class="zh">段位</span>' }),
        h('div.prof-head', {}, h('span.rank-badge', { class: r.tier }, r.zh),
          h('div', { style: { flex: 1 } },
            h('div', { style: { font: '700 1.3rem var(--font-display)' } }, rankName(r.index, { long: true })),
            r.target ? h('div.muted', {}, `${p.rank.points} / ${r.target} points to ${rankName(r.index + 1)}`) : h('div.muted', {}, 'The very top of the ladder!'),
            h('div.progress', { style: { marginTop: '.4rem' } }, h('i', { style: { width: `${prog * 100}%` } })),
            r.tier === 'kyu' ? h('div.small.muted', { style: { marginTop: '.3rem' } }, 'Beginner protection: in the kyu (級) ranks you can never lose points or drop a rank.') : h('div.small.muted', { style: { marginTop: '.3rem' } }, 'Dan (段) ranks: 4th place costs points, and below zero you drop a rank.'))),
        ladder,
        h('p.small', {}, 'Earn points by finishing games: 1st +60, 2nd +30, 3rd +10 (kyu). Harder opponents and full games are worth more. ',
          h('a', { href: 'docs/RANKING.md', target: '_blank' }, 'Full rules'))),
      h('section.card', {},
        h('h2.panel-title', { html: 'Stats <span class="zh">戰績</span>' }),
        h('div.stats', {},
          [['Games played', st.games || 0], ['1st places', pl[0]], ['Hands won', `${st.handsWon || 0} / ${st.handsPlayed || 0}`], ['Self-drawn wins', st.selfDrawn || 0],
            ['Dealt in', st.dealtIn || 0], ['Best hand', `${st.bestFaan || 0} faan`], ['Lessons done', `${done} / ${lessons.length || '–'}`], ['Puzzles right first time', st.puzzlesRight || 0],
          ].map(([a, b]) => h('div.stat', {}, h('b', {}, String(b)), h('span', {}, a)))),
        h('p', { style: { marginTop: '.8rem' } }, h('a.btn', { href: '#/progress', 'data-ui': 'progressLink' }, 'See my progress ›'))),
      h('section.card', {},
        h('h2.panel-title', { html: 'Milestones <span class="zh">印章</span>' }),
        h('p.small.muted', {}, 'Master Kong stamps a seal the first time you do each of these.'),
        h('div.ms-grid', {}, MILESTONES.map((m) => {
          const at = p.milestones?.[m.id];
          return h('div.ms-item', { class: at ? 'got' : '', title: at ? `Earned ${new Date(at).toLocaleDateString()}` : 'Not yet' },
            h('span.ms-seal', { html: sealSVG(m.seal, 44) }), h('b', {}, m.title), h('span.small', {}, m.text));
        }))),
      lessons.length ? h('section.card', {},
        h('h2.panel-title', { html: 'Lessons <span class="zh">課程</span>' }),
        h('div.progress', {}, h('i', { style: { width: `${(100 * done) / lessons.length}%` } })),
        h('ul', { style: { columns: window.innerWidth > 700 ? 2 : 1, paddingLeft: '1.2rem' } }, lessons.map((l) => h('li', {}, h('a', { href: `#/learn/${encodeURIComponent(l.id)}` }, `${l.number}. ${l.title}`), p.lessons[l.id]?.done ? ' ✓' : '')))) : null,
      h('section.card', {},
        h('h2.panel-title', { html: 'Game history <span class="zh">對局</span>' }),
        p.history.length ? h('table.history', {},
          h('thead', {}, h('tr', {}, h('th', {}, 'Date'), h('th', {}, 'Place'), h('th', {}, 'Opponents'), h('th', {}, 'Points'), h('th', {}, 'Rank after'))),
          h('tbody', {}, p.history.slice(0, 30).map((g) => h('tr', {},
            h('td', {}, new Date(g.date).toLocaleDateString()),
            h('td', {}, ['1st', '2nd', '3rd', '4th'][g.placement - 1]),
            h('td', {}, Array.isArray(g.difficulty) ? [...new Set(g.difficulty)].join('/') : g.difficulty),
            h('td.d', { class: g.delta > 0 ? 'up' : g.delta < 0 ? 'down' : '' }, `${g.delta > 0 ? '+' : ''}${g.delta}`),
            h('td', {}, `${rankInfo(g.rankAfter).zh}${g.promoted ? ' ▲' : g.demoted ? ' ▼' : ''}`)))))
          : h('p.muted', {}, 'No finished games yet — your results will appear here.'))));
    requestAnimationFrame(() => { const cur = main.querySelector('.rung.current'); if (cur) cur.parentNode.scrollLeft = cur.offsetLeft - cur.parentNode.clientWidth / 2 + 27; });
  };
  draw();
}
