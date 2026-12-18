// Quick drills (#/drills): two-minute rounds of "Which tile wins?" or "Which tile should you throw?",
// with a streak counter. Best scores and streaks are kept on the profile as p.drills[mode].
import { h, richText } from '../dom.js';
import { tileSVG } from '../tiles-svg.js';
import { meiSays } from '../teacher.js';
import { sound } from '../sound.js';
import { winDrill, throwDrill, throwFeedback, nameDrill, readingTip } from '../../learn/drills.js';
import { markPracticeDay } from '../../profile/streak.js';
import { nameOf } from '../../engine/tiles.js';

const ROUND_MS = 120000;
const MODES = {
  name: { title: 'Name that tile', zh: '牌', blurb: 'One tile, four names. The quickest way to learn to read the tiles, Chinese characters and all.' },
  win: { title: 'Which tile wins?', zh: '聽', blurb: 'A hand that is one tile from winning. Pick the tile that completes it: four sets and a pair.' },
  throw: { title: 'Which tile should you throw?', zh: '打', blurb: 'You have 14 tiles and must throw one. Pick the throw that keeps you closest to winning.' },
};

export function render(main, params, ctx) {
  ctx.setBar({ title: 'Quick drills', zh: '學習', back: '#/' });
  let timer = null;
  const stop = () => { if (timer) clearInterval(timer); timer = null; };

  function menu() {
    stop();
    const d = ctx.store.load().drills || {};
    main.replaceChildren(h('div.drills', {},
      meiSays('Two minutes, as many as you can. Every right answer in a row adds to your **streak**. Don\'t rush: a long streak beats a fast miss!', { pose: 'wink', size: 92, compact: true }),
      ...Object.entries(MODES).map(([id, m]) => h('section.card.drill-pick', {},
        h('h2.panel-title', { html: `${m.title} <span class="zh">${m.zh}</span>` }),
        h('p', {}, m.blurb),
        d[id] ? h('p.small.muted', {}, `Your best: ${d[id].best || 0} right in a round · longest streak ${d[id].bestStreak || 0}`) : null,
        h('button.btn.btn-primary.btn-big', { type: 'button', 'data-ui': `drill-${id}`, onclick: () => round(id) }, 'Start ›')))));
  }

  function round(mode) {
    stop();
    const end = Date.now() + ROUND_MS;
    let right = 0, total = 0, streak = 0, bestStreak = 0, seed = Date.now(), q = null, locked = false;
    const clock = h('div.drill-clock', {}, h('i'));
    const stats = h('div.drill-stats');
    const stage = h('div.drill-stage');
    const fb = h('div.drill-fb', { 'aria-live': 'polite' });
    const nextBtn = h('button.btn.btn-primary.hidden', { type: 'button', 'data-ui': 'drillNext', onclick: () => ask() }, 'Next ›');
    main.replaceChildren(h('div.drills', {},
      h('div.drill-head', {}, h('h2.panel-title', { html: `${MODES[mode].title} <span class="zh">${MODES[mode].zh}</span>` }), stats),
      clock, stage, fb, h('div.btn-row', {}, nextBtn, h('span.grow'), h('button.btn.btn-quiet', { type: 'button', onclick: finish }, 'Stop'))));
    const showStats = () => stats.replaceChildren(
      h('span.drill-stat', {}, h('b', {}, String(right)), ' right'),
      h('span.drill-stat.streak', { class: streak >= 3 ? 'hot' : '' }, h('b', {}, String(streak)), ' streak'));
    const size = () => Math.max(30, Math.min(52, Math.floor((Math.min(window.innerWidth, 720) - 48) / 7.4)));

    function ask() {
      if (Date.now() >= end) { finish(); return; }
      locked = false;
      nextBtn.classList.add('hidden');
      fb.replaceChildren();
      q = mode === 'win' ? winDrill(seed++) : mode === 'name' ? nameDrill(seed++) : throwDrill(seed++);
      const ts = size();
      if (mode === 'name') {
        stage.replaceChildren(
          h('p.drill-q', {}, 'What is this tile called?'),
          h('div.drill-hand', { html: `<span class="tile">${tileSVG(q.kind, { size: 84, labels: false })}</span>` }),
          h('div.drill-names', {}, q.options.map((k) => h('button.btn.drill-opt.drill-name', { type: 'button', 'data-kind': k, onclick: (e) => answer(k, e.currentTarget) }, nameOf(k)))));
      } else if (mode === 'win') {
        stage.replaceChildren(
          h('p.drill-q', {}, 'Which tile completes this hand?'),
          h('div.drill-hand', { html: q.hand.map((k) => `<span class="tile">${tileSVG(k, { size: ts })}</span>`).join('') }),
          h('div.drill-options', {}, q.options.map((k) => h('button.drill-opt', { type: 'button', 'data-kind': k, 'aria-label': nameOf(k), onclick: (e) => answer(k, e.currentTarget), html: tileSVG(k, { size: ts + 6 }) }))));
      } else {
        stage.replaceChildren(
          h('p.drill-q', {}, 'Tap the tile you would throw.'),
          h('div.drill-hand.pickable', {}, q.hand.map((k) => h('button.drill-opt', { type: 'button', 'data-kind': k, 'aria-label': nameOf(k), onclick: (e) => answer(k, e.currentTarget), html: tileSVG(k, { size: ts }) }))));
      }
      showStats();
    }

    function answer(k, btn) {
      if (locked) return;
      locked = true;
      total++;
      const ok = mode === 'throw' ? q.good.includes(k) : k === q.answer;
      btn.classList.add(ok ? 'right' : 'wrong');
      const goodKinds = mode === 'throw' ? q.good : [q.answer];
      stage.querySelectorAll('.drill-opt').forEach((b) => { if (goodKinds.includes(b.dataset.kind) && b !== btn) b.classList.add('answer'); });
      let text;
      if (mode === 'name') text = `${ok ? 'It is' : 'This is'} the **${nameOf(q.answer)}**. ${readingTip(q.answer)}`;
      else if (mode === 'win') {
        const others = q.waits.filter((w) => w !== q.answer);
        text = ok ? `Yes: the ${nameOf(q.answer)} [[${q.answer}]] completes it.` : `The ${nameOf(q.answer)} [[${q.answer}]] completes it, not the ${nameOf(k)}.`;
        if (others.length) text += ` This hand would also win with ${others.map((w) => `[[${w}]]`).join('')}.`;
      } else text = throwFeedback(q, k);
      if (ok) { right++; streak++; bestStreak = Math.max(bestStreak, streak); sound.good?.(); } else { streak = 0; sound.bad?.(); }
      fb.replaceChildren(h('div.feedback', { class: ok ? 'good' : 'bad', html: `<span class="fb-icon" aria-hidden="true">${ok ? '✓' : '✗'}</span><div>${richText(`**${ok ? (streak >= 3 ? `Right! ${streak} in a row!` : 'Right!') : 'Not quite.'}** ${text}`, { tileSize: 22 })}</div>` }));
      showStats();
      if (ok) setTimeout(() => { if (q && locked && timer) ask(); }, mode === 'throw' ? 2200 : 1400);
      else nextBtn.classList.remove('hidden');
    }

    function finish() {
      stop();
      const before = ctx.store.load().drills?.[mode] || {};
      const newBest = right > (before.best || 0), newStreak = bestStreak > (before.bestStreak || 0);
      ctx.store.update((p) => {
        p.drills ||= {};
        const m = p.drills[mode] || {};
        p.drills[mode] = { best: Math.max(m.best || 0, right), bestStreak: Math.max(m.bestStreak || 0, bestStreak), rounds: (m.rounds || 0) + 1, last: new Date().toISOString() };
        return p;
      });
      q = null;
      if (total) markPracticeDay(ctx.store);
      main.replaceChildren(h('div.drills', {},
        meiSays(`Time! You got **${right} of ${total}** right, with a longest streak of **${bestStreak}**.${newBest || newStreak ? ' That is a **new best**. 好!' : ''} ${right >= total * 0.8 && total >= 5 ? 'Your eye for tiles is getting sharp.' : 'Every round trains your eye. Try another?'}`, { pose: newBest ? 'cheer' : 'smile', size: 92, compact: true, speak: true }),
        h('div.btn-row', { style: { marginTop: '1rem' } },
          h('button.btn.btn-primary.btn-big', { type: 'button', 'data-ui': 'drillAgain', onclick: () => round(mode) }, 'Go again ›'),
          h('button.btn', { type: 'button', onclick: menu }, 'Other drill'),
          h('a.btn.btn-quiet', { href: '#/progress' }, 'My progress'))));
    }

    timer = setInterval(() => {
      const left = Math.max(0, end - Date.now());
      clock.firstChild.style.width = `${(100 * left) / ROUND_MS}%`;
      clock.dataset.left = `${Math.ceil(left / 1000)}s`;
      if (!left && !locked) finish();
      else if (!left && locked && nextBtn.classList.contains('hidden') === false) { nextBtn.textContent = 'See results ›'; }
    }, 250);
    ask();
  }

  if (MODES[params[0]]) round(params[0]); else menu();
  return stop;
}
