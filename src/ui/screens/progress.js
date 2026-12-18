// My progress (#/progress): how your play is improving. Recent games, hands won, drills, and
// Master Kong's suggestion for the next step.
import { h, richText } from '../dom.js';
import { meiSays } from '../teacher.js';
import { levelUpSuggestion, answerLevelUp, winRate } from '../../profile/levelup.js';

const PLACE = ['1st', '2nd', '3rd', '4th'];
const pct = (x) => `${Math.round(x * 100)}%`;

export function render(main, _p, ctx) {
  ctx.setBar({ title: 'My progress', zh: '進度', back: '#/profile' });
  const draw = () => {
    const p = ctx.store.load();
    const st = p.stats || {};
    const hands = p.handLog || [];
    const recent = hands.slice(0, 20), earlier = hands.slice(20, 60);
    const games = (p.history || []).slice(0, 10).reverse(); // oldest → newest, left → right
    const s = p.settings || {};

    // Master Kong's headline
    let head;
    if (!hands.length && !games.length) head = 'Play a game or two and I will show you here how you are improving.';
    else if (earlier.length >= 10 && winRate(recent) > winRate(earlier)) head = `You are getting better! You have won **${pct(winRate(recent))}** of your last ${recent.length} hands, up from **${pct(winRate(earlier))}** before that.`;
    else if (recent.length) head = `You have won **${recent.filter((x) => x.w).length} of your last ${recent.length} hands**. Against three players, winning one hand in four is already a fair share!`;
    else head = 'Keep playing: each game teaches you something.';

    // recent games: one bar per game, taller for a better place
    const chart = games.length ? h('figure.pg-chart', {},
      h('div.pg-bars', { role: 'img', 'aria-label': `Your last ${games.length} ranked games: ${games.map((g) => PLACE[g.placement - 1]).join(', ')}` },
        games.map((g) => h('div.pg-bar', { title: `${new Date(g.date).toLocaleDateString()}: ${PLACE[g.placement - 1]} place` },
          h('i', { style: { height: `${(5 - g.placement) * 25}%` }, class: g.placement === 1 ? 'first' : '' }),
          h('span', {}, PLACE[g.placement - 1])))),
      h('figcaption.small.muted', {}, 'Your last ranked games, oldest on the left. Taller is better.')) : h('p.muted', {}, 'No ranked games yet.');

    const drills = p.drills || {};
    const sug = levelUpSuggestion(p);
    main.replaceChildren(h('div.grid.progress-page', { style: { gap: '1rem', maxWidth: '760px', margin: '0 auto' } },
      meiSays(head, { pose: 'smile', size: 92, compact: true }),
      h('section.card', {}, h('h2.panel-title', { html: 'Recent games <span class="zh">對局</span>' }), chart),
      h('section.card', {}, h('h2.panel-title', { html: 'Hands <span class="zh">牌</span>' }),
        h('div.stats', {},
          [['Won, last 20 hands', recent.length ? pct(winRate(recent)) : '–'],
            ['Won, all time', st.handsPlayed ? pct((st.handsWon || 0) / st.handsPlayed) : '–'],
            ['Paid for someone\'s win', st.handsPlayed ? pct((st.dealtIn || 0) / st.handsPlayed) : '–'],
            ['Best hand', `${st.bestFaan || 0} faan`]].map(([a, b]) => h('div.stat', {}, h('b', {}, b), h('span', {}, a)))),
        h('p.small.muted', {}, 'Fewer hands paid for means you are choosing safer tiles to throw.')),
      h('section.card', {}, h('h2.panel-title', { html: 'Drills <span class="zh">習</span>' }),
        h('div.stats', {},
          [['Which tile wins: best', drills.win ? `${drills.win.best} right` : '–'], ['Longest streak', drills.win ? String(drills.win.bestStreak) : '–'],
            ['Which to throw: best', drills.throw ? `${drills.throw.best} right` : '–'], ['Longest streak', drills.throw ? String(drills.throw.bestStreak) : '–']]
            .map(([a, b]) => h('div.stat', {}, h('b', {}, b), h('span', {}, a)))),
        h('p', {}, h('a.btn', { href: '#/drills' }, 'Practise with a drill ›'))),
      h('section.card', {}, h('h2.panel-title', { html: 'Next step <span class="zh">學</span>' }),
        h('p', { html: richText(`You play against **${(s.difficulty || 'easy').replace(/^./, (c) => c.toUpperCase())}** opponents, and a hand needs **${s.minFaan ?? 1} faan** to win.`) }),
        sug ? h('div.levelup', {}, meiSays(sug.text, { pose: 'wink', size: 72, compact: true }),
          h('div.btn-row', {},
            h('button.btn.btn-primary', { type: 'button', onclick: () => {
              const { setting, value } = sug.apply;
              ctx.store.update((q) => { q.settings[setting] = value; if (setting === 'difficulty') q.settings.difficulties = [value, value, value]; return q; });
              answerLevelUp(ctx.store, sug.id, true); draw();
            } }, `${sug.label} ›`),
            h('button.btn', { type: 'button', onclick: () => { answerLevelUp(ctx.store, sug.id, false); draw(); } }, 'Not yet')))
          : h('p.small.muted', {}, 'Master Kong will suggest a next step here when you are ready for one: harder opponents, then a real Hong Kong table with a 3 faan minimum.'))));
  };
  draw();
}
