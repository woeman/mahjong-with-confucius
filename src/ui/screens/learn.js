// Learn: lesson list (#/learn) and lesson player (#/learn/<lessonId>[/<stepNo>]).
// Renders agent C's step format (src/learn/FORMAT.md).
import { h, esc, richText, toast } from '../dom.js';
import * as garden from '../garden.js';
import { TEACHER } from '../../learn/teacher.js';
import { tileSVG, tileEl } from '../tiles-svg.js';
import { meiSays, teacherPortrait } from '../teacher.js';
import { enableMeaningTaps } from '../meaning.js';
import { diagramSVG } from '../diagrams.js';
import { loadLearn } from '../engine.js';
import { SAYINGS } from '../../learn/sayings.js';
import { ICONS, sealDividerSVG, lessonArtSVG, sealSVG, plumBranchSVG } from '../decor.js';
import { describe } from '../../engine/tiles.js';
import { markPracticeDay } from '../../profile/streak.js';

// ------------------------------------------------------------ helpers
const contentWidth = () => Math.min(900, window.innerWidth) - (window.innerWidth < 520 ? 68 : 80);

/** Size tiles so `n` of them fit the width; wrap to 2 rows on narrow screens when needed. */
export function fitTileSize(n, { max = 62, min = 30, width = contentWidth(), gap = 4 } = {}) {
  const per = (w, k) => Math.floor((w - gap * (k - 1)) / k);
  let s = per(width, n);
  if (s < 40 && n > 7) s = per(width, Math.ceil(n / 2));
  return Math.max(min, Math.min(max, s));
}

function tilesRow(kinds, { size, highlight = [], faceDown = false } = {}) {
  const s = size ?? fitTileSize(kinds.length);
  return h('div.tile-row', {}, kinds.map((k, i) => {
    const el = tileEl(k, { size: s, highlighted: highlight.includes(i), faceDown });
    if (highlight.includes(i)) el.classList.add('is-hl');
    return el;
  }));
}

function groupsEl(groups) {
  const total = groups.reduce((a, g) => a + g.tiles.length, 0) + groups.length;
  const size = fitTileSize(total, { max: 54, min: 28 });
  return h('div.groups', {}, groups.map((g) => h('div.group', {},
    tilesRow(g.tiles, { size, faceDown: g.faceDown }),
    g.caption ? h('div.caption', { html: richText(g.caption) }) : null,
    g.sub ? h('div.sub', { html: richText(g.sub) }) : null)));
}

function meldsEl(melds, size) {
  return melds.map((m) => h('span.meld', { class: m.concealed ? 'concealed' : '' },
    m.kinds.map((k, i) => tileEl(k, { size, faceDown: m.type === 'kong' && m.concealed && (i === 0 || i === 3) }))));
}

const UI_LABEL = {
  hand: 'your hand of tiles (bottom of the table)', discardButton: 'the Discard button', claimBar: 'the claim buttons that pop up when someone discards',
  pungButton: 'the Pung button', chowButton: 'the Chow button', kongButton: 'the Kong button', winButton: 'the Win! button',
  passButton: 'the Pass button', wall: 'the tiles-left counter in the middle', discardPool: 'the discards in the middle', meldArea: 'your exposed sets',
  bonusArea: 'your flowers and seasons', hintButton: 'the Hint button', nextButton: 'the Next button', scoreboard: 'the scores next to each player\'s name',
  windIndicator: 'the round wind marker', menu: 'the menu', lessonProgress: 'the lesson progress bar',
};
const UI_MOCK = {
  discardButton: '<span class="btn btn-primary btn-small">Discard</span>', pungButton: '<span class="btn btn-jade btn-small">Pung 碰</span>',
  chowButton: '<span class="btn btn-jade btn-small">Chow 上</span>', kongButton: '<span class="btn btn-jade btn-small">Kong 槓</span>',
  winButton: '<span class="btn btn-gold btn-small">Win! 食糊</span>', passButton: '<span class="btn btn-small">Pass</span>',
  hintButton: `<span class="btn btn-small">${ICONS.hint} Hint</span>`, nextButton: '<span class="btn btn-primary btn-small">Next ›</span>',
  windIndicator: '<span class="chip red"><span class="zh">東</span> East round</span>',
  claimBar: '<span class="btn btn-jade btn-small">Pung 碰</span> <span class="btn btn-jade btn-small">Chow 上</span> <span class="btn btn-small">Pass</span>',
  wall: '<span class="chip">76 left</span>',
};

// ------------------------------------------------------------ list
async function renderList(main, ctx, learn) {
  ctx.setBar({ title: 'Learn', zh: '學', back: '#/' });
  const p = ctx.store.load();
  const lessons = learn?.LESSONS || [];
  if (!lessons.length) {
    main.append(meiSays('My lessons are still being written — come back in a little while! Meanwhile you can look at the **tile gallery**.', { pose: 'tea' }),
      h('p.center', {}, h('a.btn', { href: '#/tiles' }, 'Tile gallery')));
    return;
  }
  const done = lessons.filter((l) => p.lessons[l.id]?.done).length;
  const nextIdx = lessons.findIndex((l) => !p.lessons[l.id]?.done);
  const Q = learn.QUICK_START;
  const qs = Q ? p.lessons[Q.id] || {} : {};
  const quick = Q ? h('a.lesson-card.quick-card', { href: `#/learn/${Q.id}`, class: qs.done ? 'done' : done === 0 ? 'next' : '' },
    h('span.lesson-ink', { html: lessonArtSVG(1, 78) }),
    h('span.lesson-num', { html: qs.done ? ICONS.tick : '★' }),
    h('div', {},
      h('h3', { html: `${esc(Q.title)} <span class="zh">${esc(Q.zh)}</span>` }),
      h('p', {}, Q.summary)),
    h('div.lesson-meta', {},
      h('div', {}, `${Q.minutes} min + game`),
      qs.done ? h('span.chip.jade', {}, 'Done') : qs.at ? h('span.chip', {}, 'Started') : h('span.chip.red', {}, 'Start here'))) : null;
  main.append(
    h('div.learn-head', {},
      meiSays(done === 0 ? (qs.done ? 'You\'ve done the quick start. Now play the **guided game** (Lesson 12), or take the full course from **Lesson 1** to learn every detail. Each lesson takes about ten minutes.'
        : 'New to mahjong? Try the **quick start**: about 20 minutes, including a guided game, and you\'re ready to play. Or take the full course from **Lesson 1**, about ten minutes a lesson.')
        : done === lessons.length ? 'Every lesson done — I\'m so proud! Repeat any lesson whenever you like, or go and **play**.'
          : `You've finished **${done}** of ${lessons.length} lessons. Next up: **${esc(lessons[nextIdx].title)}**.`, { pose: done ? 'proud' : 'smile', size: 92, compact: true })),
    quick ? h('div.lesson-list.quick-list', {}, quick) : null,
    quick ? h('h2.panel-title.course-title', { html: 'The full course <span class="zh">課程</span>' }) : null,
    h('div.lp-progress', { 'aria-label': `${done} of ${lessons.length} lessons complete` },
      h('span', {}, `${done} / ${lessons.length} done`), h('div.progress', {}, h('i', { style: { width: `${(100 * done) / lessons.length}%` } }))),
    h('div.lesson-list', {}, lessons.map((l, i) => {
      const st = p.lessons[l.id] || {};
      const cls = st.done ? 'done' : i === nextIdx ? 'next' : '';
      return h('a.lesson-card', { href: `#/learn/${encodeURIComponent(l.id)}`, class: cls },
        h('span.lesson-ink', { html: lessonArtSVG(l.number ?? i + 1, 78) }),
        h('span.lesson-num', { html: st.done ? ICONS.tick : String(l.number ?? i + 1) }),
        h('div', {},
          h('h3', { html: `${esc(l.title)}${l.zh ? ` <span class="zh">${esc(l.zh)}</span>` : ''}` }),
          h('p', {}, l.summary || '')),
        h('div.lesson-meta', {},
          h('div', {}, l.minutes ? `${l.minutes} min` : ''),
          st.done ? h('span.chip.jade', {}, 'Done') : st.at ? h('span.chip', {}, 'Started') : i === nextIdx ? h('span.chip.red', {}, 'Next') : null));
    })));
  if (learn.GLOSSARY?.length) main.append(h('div.ink-divider', { html: sealDividerSVG('學') }), glossaryEl(learn.GLOSSARY, { lessons: learn.LESSONS || [] }));
}

/** Words to know, with a search box: "pung", "碰", "faan"… */
function glossaryEl(list, { autofocus = false, lessons = [] } = {}) {
  const cards = list.map((g) => {
    const el = h('div.gloss', { id: `w-${g.id}` },
      h('b', {}, g.en), g.zh ? h('span.zh', {}, g.zh) : null,
      (g.jyutping || g.pinyin) ? h('div.py', {}, [g.jyutping && `Cantonese ${g.jyutping}`, g.pinyin && `Mandarin ${g.pinyin}`].filter(Boolean).join(' · ')) : null,
      h('p', { html: richText(g.meaning || '', { tileSize: 22 }) }),
      g.tiles?.length ? tilesRow(g.tiles, { size: 30 }) : null,
      (() => { const l = g.lesson && lessons.find((x) => x.number === g.lesson); return l ? h('a.small.gloss-lesson', { href: `#/learn/${encodeURIComponent(l.id)}` }, `Lesson ${l.number}: ${l.title} ›`) : null; })());
    el._text = `${g.en} ${g.zh || ''} ${g.jyutping || ''} ${g.pinyin || ''} ${g.meaning || ''}`.toLowerCase();
    return el;
  });
  const none = h('p.muted.hidden', {}, 'No word matches that. Try "pung", "faan" or "dragon".');
  const search = h('input.gloss-search', { type: 'search', placeholder: 'Search: pung, faan, 碰…', 'aria-label': 'Search the words' });
  search.addEventListener('input', () => {
    const q = search.value.trim().toLowerCase();
    let n = 0;
    for (const c of cards) { const show = !q || c._text.includes(q); c.classList.toggle('hidden', !show); if (show) n++; }
    none.classList.toggle('hidden', n > 0);
  });
  if (autofocus) setTimeout(() => search.focus(), 100);
  return h('section.glossary', {},
    h('h2.panel-title', { html: 'Words to know <span class="zh">詞彙</span>' }),
    search, none,
    h('div.gloss-grid', {}, cards));
}

// a saying to take away from each lesson (indexes into SAYINGS)
const LESSON_SAYING = [0, 1, 2, 9, 4, 10, 11, 8, 7, 5, 6, 3];

// ------------------------------------------------------------ player
async function renderLesson(main, ctx, learn, lessonId, startAt) {
  const lessons = learn?.LESSONS || [];
  const isQuick = !!learn?.QUICK_START && lessonId === learn.QUICK_START.id;
  const idx = isQuick ? -1 : lessons.findIndex((l) => l.id === lessonId);
  const lesson = isQuick ? learn.QUICK_START : lessons[idx];
  if (!lesson) { ctx.navigate('#/learn'); return; }
  main.classList.add('lesson');
  const lessonName = isQuick ? 'Quick start' : `Lesson ${lesson.number ?? idx + 1}`;
  const artNo = isQuick ? 1 : lesson.number ?? idx + 1;
  ctx.setBar({ title: lessonName, zh: lesson.zh?.split(' ')[0] || '', back: '#/learn' });

  // flat sequence: intro, steps…, practice divider, practice…, end
  const seq = [{ kind: 'intro' }, ...lesson.steps.map((s) => ({ kind: 'step', step: s })),
    ...(lesson.practice?.length ? [{ kind: 'practiceIntro' }, ...lesson.practice.map((s) => ({ kind: 'step', step: s, practice: true }))] : []),
    { kind: 'end' }];
  let pos = Math.max(0, Math.min(seq.length - 1, Number(startAt) || 0));
  const right = new Set();      // step ids answered correctly
  let firstTry = 0, puzzles = 0;

  const stage = h('div.lp-stage');
  const bar = h('div.progress', {}, h('i'));
  const counter = h('span');
  main.append(h('div.lp-progress', {}, counter, bar), stage);

  function save() {
    ctx.store.markLesson(lesson.id, { at: pos });
    try { history.replaceState(null, '', `#/learn/${encodeURIComponent(lesson.id)}/${pos}`); } catch { /* ignore */ }
  }
  function go(n) { pos = Math.max(0, Math.min(seq.length - 1, n)); save(); draw(); window.scrollTo({ top: 0, behavior: 'smooth' }); }

  function nav({ canNext = true, nextLabel = 'Next ›', onHint, extra } = {}) {
    const next = h('button.btn.btn-primary.btn-big', { type: 'button', onclick: () => go(pos + 1), disabled: !canNext }, nextLabel);
    const row = h('div.lp-actions', {},
      h('button.btn', { type: 'button', onclick: () => go(pos - 1), disabled: pos === 0 }, '‹ Back'),
      h('span.grow'),
      onHint ? h('button.btn', { type: 'button', onclick: onHint, html: `${ICONS.hint} Hint` }) : null,
      extra || null, next);
    return { row, next };
  }

  function draw() {
    const item = seq[pos];
    const nSteps = seq.length - 1;
    counter.textContent = item.kind === 'end' ? 'Finished!' : `${pos} / ${nSteps - 1}`;
    bar.firstChild.style.width = `${(100 * pos) / nSteps}%`;
    stage.replaceChildren();
    if (item.kind === 'intro') {
      stage.append(meiSays(`${isQuick ? '' : `${lessonName}: `}**${lesson.title}**. ${lesson.summary || ''}`, { pose: 'smile' }),
        h('div.card.lattice.lesson-intro', {},
          h('div.lesson-intro-ink', { html: lessonArtSVG(artNo, 110) }),
          h('h2', { html: `${esc(lesson.title)} ${lesson.zh ? `<span class="zh" style="color:var(--cinnabar)">${esc(lesson.zh)}</span>` : ''}` }),
          lesson.minutes ? h('p.muted', {}, `${isQuick ? `About ${lesson.minutes} minutes here, then the guided game (about 20 minutes in all)` : `About ${lesson.minutes} minutes`} · ${nSteps - 1} short steps, including ${lesson.practice?.length || 0} practice puzzles`) : null,
          lesson.objectives?.length ? h('div', {}, h('b', {}, 'In this lesson you will:'), h('ul', {}, lesson.objectives.map((o) => h('li', { html: richText(o) })))) : null),
        nav({ nextLabel: 'Start ›' }).row);
      return;
    }
    if (item.kind === 'practiceIntro') {
      stage.append(meiSays('**Practice time!** A few little puzzles to make it stick. Take your time — there\'s a Hint button if you need it, and you can try again as often as you like.', { pose: 'wink' }),
        nav({ nextLabel: 'Let\'s go ›' }).row);
      return;
    }
    if (item.kind === 'end') {
      const wasDone = ctx.store.load().lessons[lesson.id]?.done;
      markPracticeDay(ctx.store);
      ctx.store.markLesson(lesson.id, { done: true, at: 0, completedAt: new Date().toISOString(), score: puzzles ? `${firstTry}/${puzzles}` : undefined });
      if (puzzles) ctx.store.update((p) => { p.stats.puzzlesRight = (p.stats.puzzlesRight || 0) + firstTry; return p; });
      if (!wasDone) ctx.sound.win();
      const nextLesson = isQuick ? lessons.find((l) => l.id === learn.QUICK_START_NEXT) : lessons[idx + 1];
      stage.append(h('div.lesson-finish', {}, h('div.petals', { html: Array.from({ length: 14 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${(i * 0.37) % 3}s;--s:${0.7 + (i % 4) * 0.15}"></i>`).join('') }),
        h('div.lf-seal', { html: sealSVG('成', 72) }), h('div.lf-plum', { html: plumBranchSVG({ width: 220 }) }),
        h('div.lf-ink', { html: lessonArtSVG(artNo, 96) })),
        meiSays(`Well done — that's **${isQuick ? 'the quick start' : lessonName}** finished!${puzzles ? ` You got **${firstTry} of ${puzzles}** puzzles right first time.` : ''}`, { pose: 'cheer' }),
        lesson.recap?.length ? h('div.card.lattice.lesson-end', {}, h('h3', {}, 'Remember'), h('ul', {}, lesson.recap.map((r) => h('li', { html: richText(r) })))) : null,
        (() => { const sy = SAYINGS[LESSON_SAYING[artNo - 1] ?? 0]; return sy ? h('figure.home-saying.lesson-saying', {}, h('p.zh', {}, sy.zh), h('p', {}, sy.en), h('figcaption', {}, `${sy.who}, ${sy.src}`)) : null; })(),
        h('div.lp-actions', {},
          h('button.btn', { type: 'button', onclick: () => go(0) }, 'Repeat lesson'),
          h('span.grow'),
          h('a.btn', { href: '#/learn' }, 'All lessons'),
          nextLesson ? h('a.btn.btn-primary.btn-big', { href: `#/learn/${encodeURIComponent(nextLesson.id)}` }, `Next: ${isQuick ? 'play a guided game' : nextLesson.title} ›`)
            : h('a.btn.btn-primary.btn-big', { href: ctx.store.load().stats.games ? '#/play' : '#/play/first' }, ctx.store.load().stats.games ? 'Play a game ›' : 'Play your first real game ›')));
      return;
    }
    drawStep(item.step, item.practice);
  }

  function drawStep(step, practice) {
    const interactive = !['say', 'show'].includes(step.type);
    const solved = right.has(step.id);
    const bubbleHost = h('div');
    const setMei = (text, pose, note) => { bubbleHost.replaceChildren(meiSays(text, { pose, note, speak: true })); garden.teacher(TEACHER.poses[pose]?.clip || 'Talk_with_Hands_Open'); };
    setMei(step.text, step.pose || 'explain', step.note);
    const visual = h('div.lp-visual');
    enableMeaningTaps(visual);
    const fb = h('div.fb-host', { 'aria-live': 'polite' });
    let tries = 0;
    const { row, next } = nav({
      canNext: !interactive || solved,
      onHint: interactive && step.hint ? () => setMei(step.hint, 'wink') : null,
      nextLabel: pos === seq.length - 2 ? 'Finish ›' : 'Next ›',
    });
    stage.append(bubbleHost);

    // common visuals
    if (step.diagram) { const d = h('div.diagram', { html: diagramSVG(step.diagram) }); visual.classList.add('paper'); visual.append(d); }
    if (step.tiles?.length && !['pick', 'discard', 'claim'].includes(step.type)) visual.append(tilesRow(step.tiles, { highlight: step.highlight || [] }));
    if (step.groups?.length) visual.append(groupsEl(step.groups));
    if (step.ui?.point) {
      stage.append(h('div.ui-point', { html: `<span style="font-size:1.4rem">☞</span> <span class="ui-say">In a real game, look for ${esc(step.ui.label || UI_LABEL[step.ui.point] || step.ui.point)}.</span>${UI_MOCK[step.ui.point] ? `<span class="ui-mock">${UI_MOCK[step.ui.point]}</span>` : ''}` }));
    }

    const showFeedback = (res) => {
      fb.replaceChildren(h('div.feedback', { class: res.correct ? 'good' : 'bad' },
        h('span.fb-icon', { 'aria-hidden': 'true' }, res.correct ? '✓' : '✗'),
        h('div', {}, h('b', {}, res.correct ? (tries === 0 ? 'Correct — first time!' : 'Correct!') : tries >= 1 ? 'Not quite — I\'ve marked the answer for you.' : 'Not quite — have another go.'),
          h('div.small', {}, 'Master Kong explains above.'))));
      setMei(res.feedback || step.text, res.pose || (res.correct ? step.poseRight || 'proud' : step.poseWrong || 'thinking'));
      if (res.correct) {
        if (!right.has(step.id)) { puzzles++; if (tries === 0) firstTry++; }
        right.add(step.id); next.disabled = false; ctx.sound.good();
        next.focus({ preventScroll: true });
      } else { tries++; ctx.sound.bad(); }
    };
    // a gentle reminder that doesn't count as a wrong try (e.g. Check pressed with too few tiles)
    const nudge = (msg) => { fb.replaceChildren(h('div.feedback.nudge', {}, h('span.fb-icon', { 'aria-hidden': 'true' }, '☞'), h('div', {}, msg))); };
    const check = (answer) => {
      let res;
      try { res = learn.checkAnswer ? learn.checkAnswer(step, answer) : { correct: false, feedback: 'Checker not available.' }; } catch (e) { res = { correct: false, feedback: String(e.message) }; }
      showFeedback(res);
      return res;
    };

    const controls = h('div.controls');
    switch (step.type) {
      case 'say': case 'show': break;
      case 'quiz': case 'score': {
        if (step.type === 'score') visual.append(scoreHandEl(step.hand));
        const btns = step.choices.map((c, i) => h('button.btn.choice', { type: 'button', onclick: () => {
          if (right.has(step.id)) return;
          const res = check(i);
          btns.forEach((b) => b.classList.remove('wrong'));
          btns[i].classList.add(res.correct ? 'right' : 'wrong');
          if (!res.correct && tries >= 2 && res.reveal != null) btns[res.reveal]?.classList.add('right');
          if (res.correct && step.type === 'score' && step.breakdown) fb.append(billEl(step.breakdown, step.faan));
        } }, h('span', { html: richText(c.text) }), c.tiles?.length ? tilesRow(c.tiles, { size: 30 }) : null));
        controls.append(h('div.choices', {}, btns));
        break;
      }
      case 'pick': {
        const sel = new Set();
        const size = fitTileSize(step.hand.length, { max: 60 });
        const buttons = step.hand.map((k, i) => {
          const b = tileEl(k, { size, button: true });
          b.addEventListener('click', () => { if (right.has(step.id)) return; sel.has(i) ? sel.delete(i) : sel.add(i); b.classList.toggle('sel'); ctx.sound.tap(); });
          return b;
        });
        visual.append(h('div.pick-hand', {}, buttons));
        controls.append(h('div.btn-row.end', {}, h('span.muted', {}, `Pick ${step.answer.length} tile${step.answer.length === 1 ? '' : 's'}`),
          h('button.btn.btn-jade.btn-big', { type: 'button', onclick: () => {
            if (right.has(step.id)) return;
            if (sel.size !== step.answer.length) { nudge(`Pick ${step.answer.length} tile${step.answer.length === 1 ? '' : 's'}, then tap Check.`); return; }
            const res = check([...sel]);
            buttons.forEach((b) => b.classList.remove('wrongpick', 'reveal'));
            if (!res.correct) {
              [...sel].filter((i) => !step.answer.includes(i)).forEach((i) => buttons[i].classList.add('wrongpick'));
              const why = [...sel].map((i) => step.feedback?.tiles?.[i]).filter(Boolean)[0];
              if (why) fb.append(h('div.feedback.bad', { html: richText(why) }));
              if (tries >= 2) step.answer.forEach((i) => buttons[i].classList.add('reveal'));
            }
          } }, 'Check')));
        break;
      }
      case 'build': {
        const tray = [];
        const size = fitTileSize(Math.max(step.pool.length, step.size), { max: 68 });
        const trayEl = h('div.tray');
        const poolEl = h('div.pick-hand');
        const redraw = () => {
          trayEl.replaceChildren(...Array.from({ length: step.size }, (_, j) => {
            if (tray[j] == null) return h('span.slot', { style: { width: `${size}px`, height: `${size * 1.48}px` } });
            const b = tileEl(step.pool[tray[j]], { size, button: true });
            b.addEventListener('click', () => { if (right.has(step.id)) return; tray.splice(j, 1); ctx.sound.tap(); redraw(); });
            return b;
          }));
          poolEl.replaceChildren(...step.pool.map((k, i) => {
            const b = tileEl(k, { size, button: true });
            if (tray.includes(i)) { b.disabled = true; b.style.opacity = '.25'; }
            b.addEventListener('click', () => { if (right.has(step.id) || tray.length >= step.size) return; tray.push(i); ctx.sound.tap(); redraw(); });
            return b;
          }));
        };
        redraw();
        visual.append(h('div.caption', {}, `Your ${step.goal === 'hand' ? 'hand' : step.goal || 'set'} (${step.size} tiles)`), trayEl, h('div.sub', {}, 'Tap tiles below to add them; tap a tile above to take it back.'), poolEl);
        controls.append(h('div.btn-row.end', {}, h('button.btn', { type: 'button', onclick: () => { tray.length = 0; redraw(); } }, 'Clear'),
          h('button.btn.btn-jade.btn-big', { type: 'button', onclick: () => { if (right.has(step.id)) return; if (tray.length < step.size) { nudge(`Put ${step.size} tiles in the row, then tap Check.`); return; } check([...tray]); } }, 'Check')));
        break;
      }
      case 'discard': {
        let selected = null;
        const size = fitTileSize(step.hand.length + (step.melds?.length ? step.melds.length * 3.2 : 0), { max: 56 });
        const buttons = step.hand.map((k, i) => {
          const b = tileEl(k, { size, button: true });
          b.addEventListener('click', () => {
            if (right.has(step.id)) return;
            if (selected === i) { doDiscard(); return; }
            buttons.forEach((x) => x.classList.remove('sel')); selected = i; b.classList.add('sel'); discardBtn.disabled = false; ctx.sound.tap();
          });
          return b;
        });
        const doDiscard = () => {
          if (selected == null) return;
          const res = check(selected);
          if (!res.correct) {
            const why = step.feedback?.kinds?.[step.hand[selected]];
            if (why) fb.append(h('div.feedback.bad', { html: richText(why) }));
            if (tries >= 2) step.hand.forEach((k, i) => { if (step.best.includes(k)) buttons[i].classList.add('reveal'); });
          } else ctx.sound.discard();
        };
        const discardBtn = h('button.btn.btn-primary.btn-big', { type: 'button', disabled: true, onclick: doDiscard }, 'Discard');
        visual.append(h('div.pick-hand', {}, buttons, step.melds?.length ? meldsEl(step.melds, Math.round(size * 0.85)) : null));
        controls.append(h('div.btn-row.end', {}, h('span.muted', {}, 'Tap a tile, then Discard (or tap it twice)'), discardBtn));
        break;
      }
      case 'claim': {
        const fromTxt = { left: 'the player on your left (before you)', across: 'the player opposite', right: 'the player on your right' }[step.from] || step.from;
        const size = fitTileSize(step.hand.length + (step.melds?.length || 0) * 3.2, { max: 50 });
        visual.append(h('div.claim-sim', {},
          h('div.from', {}, `Discarded by ${fromTxt}:`),
          h('div', {}, tileEl(step.discard, { size: 64, highlighted: true })),
          h('div.caption', {}, 'Your hand:'),
          h('div.pick-hand', {}, step.hand.map((k) => tileEl(k, { size })), step.melds?.length ? meldsEl(step.melds, Math.round(size * 0.85)) : null)));
        const btns = step.choices.map((c, i) => h('button.btn.btn-big', {
          type: 'button', class: c.action === 'win' ? 'btn-gold' : c.action === 'pass' ? '' : 'btn-jade',
          onclick: () => {
            if (right.has(step.id)) return;
            const res = check(i);
            btns.forEach((b) => b.classList.remove('wrong'));
            if (!res.correct) btns[i].classList.add('wrong'); else btns[i].classList.add('right');
          },
        }, h('span', { html: richText(c.text, { tileSize: 22 }) }), c.kinds?.length ? tilesRow(c.kinds, { size: 24 }) : null));
        controls.append(h('div.btn-row.claim-choices', {}, btns));
        break;
      }
      case 'game': {
        visual.classList.add('paper');
        visual.append(h('div.center', {}, teacherPortrait('point', { size: 90 }),
          h('p', {}, 'This step is a guided game at the real table. Master Kong will tell you exactly what to do.'),
          h('a.btn.btn-primary.btn-big', { href: `#/play/script/${encodeURIComponent(step.script)}/${encodeURIComponent(lesson.id)}` }, 'Open the guided game ›')));
        next.disabled = false;
        break;
      }
      default:
        visual.append(h('p.caption', {}, `(Unknown step type “${step.type}”)`));
    }
    if (visual.childNodes.length) stage.append(visual);
    if (practice && interactive) stage.prepend(h('div.chip.red', { style: { justifySelf: 'start' } }, 'Practice'));
    stage.append(controls, fb, row);
    if (solved) fb.append(h('div.feedback.good', {}, h('span.fb-icon', {}, '✓'), h('div', {}, 'You already solved this one.')));
  }

  draw();
  return () => {};
}

// --------------------------------------------- score step helpers
function scoreHandEl(hand) {
  const concealed = hand.concealed || [];
  const melds = hand.melds || [];
  const n = concealed.length + melds.reduce((a, m) => a + m.kinds.length, 0) + (hand.bonus?.length || 0) + melds.length;
  const size = fitTileSize(n, { max: 50, min: 26 });
  const win = hand.winTile;
  let marked = false;
  const conc = concealed.map((k) => {
    const isWin = !marked && k === win && (marked = true);
    return tileEl(k, { size, highlighted: isWin });
  });
  const windZh = (w) => describe(w).zh;
  return h('div.group', {},
    h('div.pick-hand', {}, conc, meldsEl(melds, size), hand.bonus?.length ? h('span.meld', {}, hand.bonus.map((k) => tileEl(k, { size: Math.round(size * 0.8) }))) : null),
    h('div.score-tags', {},
      h('span.chip', { class: hand.selfDrawn ? 'jade' : 'red' }, hand.selfDrawn ? 'Self-drawn 自摸' : 'Won on a discard'),
      h('span.chip', { html: `Seat wind <span class="zh">${windZh(hand.seatWind || 'wE')}</span>` }),
      h('span.chip', { html: `Round wind <span class="zh">${windZh(hand.roundWind || 'wE')}</span>` }),
      win ? h('span.chip', {}, 'Gold outline = winning tile') : null));
}

export function billEl(items, total) {
  const sum = total ?? items.reduce((a, x) => a + (typeof x.faan === 'number' ? x.faan : 0), 0);
  return h('table.bill', {}, h('tbody', {},
    items.map((it) => h('tr', {}, h('td', { html: `${esc(it.name)}${it.zh ? `<span class="zh">${esc(it.zh)}</span>` : ''}${it.explain ? `<span class="ex">${richText(it.explain)}</span>` : ''}` }),
      h('td.f', {}, typeof it.faan === 'number' ? `${it.faan} faan` : String(it.faan)))),
    h('tr.total', {}, h('td', {}, 'Total'), h('td.f', {}, `${sum} faan`))));
}

export async function render(main, params, ctx) {
  const learn = await loadLearn();
  if (params[0] === 'words') {
    ctx.setBar({ title: 'Words', zh: '詞彙', back: '#/learn' });
    main.append(glossaryEl(learn?.GLOSSARY || [], { lessons: learn?.LESSONS || [] }));
    return null;
  }
  if (params[0]) return renderLesson(main, ctx, learn, params[0], params[1]);
  return renderList(main, ctx, learn);
}
