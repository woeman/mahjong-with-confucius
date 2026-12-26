// Play: a game against three computer players, driven by game.view(HUMAN) and game events.
import { h, esc, richText, modal, toast, sleep } from '../dom.js';
import { tileSVG, tileEl } from '../tiles-svg.js';
import { meiSays, teacherPortrait } from '../teacher.js';
import { ICONS } from '../decor.js';
import { loadEngine, loadAI, loadLearn } from '../engine.js';
import { applyArt } from '../art.js';
import { oppHTML, pondHTML, meHTML, meldHTML, bonusHTML, sizes, WIND_ZH, WIND_EN } from '../play-table.js';
import { applyGameResult, rankName } from '../../profile/rank.js';
import { nameOf, describe, sortKinds } from '../../engine/tiles.js';
import { billEl } from './learn.js';
import { showMeaning } from '../meaning.js';
import { openRulesCard } from '../rules-card.js';
import { earnMilestone } from '../../profile/milestones.js';
import { sealSVG } from '../decor.js';
import { speak } from '../voice.js';
import { winWalkthrough } from '../walkthrough.js';
import { levelUpSuggestion, answerLevelUp } from '../../profile/levelup.js';
import { markPracticeDay } from '../../profile/streak.js';
import { gameTips } from '../game-tips.js';
import { readHand } from '../read-hand.js';
import * as garden from '../garden.js';
import { saveGame, loadSavedGame, clearSavedGame, replaySavedGame } from '../saved-game.js';

const HUMAN = 0;
const humanName = (n) => (n && n !== 'Player' ? n : 'You'); // the profile's default name reads oddly at the table
// The three opponents are philosophers from the "three teachings" (三教) of Chinese tradition.
// `model` is their 3D figure in assets/models (and portrait in assets/portraits).
const OPPONENTS = [
  { name: 'Laozi', zh: '老子', model: 'laozi' },
  { name: 'Zhuangzi', zh: '莊子', model: 'zhuangzi' },
  { name: 'The Buddha', zh: '佛陀', model: 'buddha' },
];
const CAST = OPPONENTS.map((o) => o.model);
/** Opponent player index (1 right, 2 across, 3 left) → index in the garden cast, or -1 for the human. */
const castIdx = (p) => (p >= 1 && p <= 3 ? p - 1 : -1);
const DIFFS = ['easy', 'normal', 'hard'];

// The running game survives navigating to other screens (in memory only).
let session = null;

// ---------------------------------------------------------------- setup
function renderSetup(main, ctx) {
  ctx.setBar({ title: 'Play', zh: '玩', back: '#/' });
  const s = ctx.store.load().settings;
  const cfg = {
    diffs: Array.isArray(s.difficulties) ? [...s.difficulties] : [s.difficulty, s.difficulty, s.difficulty],
    length: s.length, minFaan: s.minFaan, showAll: !!s.showAll,
  };
  const seg = (opts, get, set) => {
    const el = h('div.seg', { role: 'group' });
    const draw = () => el.replaceChildren(...opts.map(([v, label]) => h('button', { type: 'button', 'aria-pressed': String(get() === v), onclick: () => { set(v); draw(); } }, label)));
    draw(); return el;
  };
  const diffLabel = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };
  const perOpp = h('div.grid', { style: { gap: '.5rem' } });
  const drawPer = () => perOpp.replaceChildren(...OPPONENTS.map((o, i) => h('div.set-row', {},
    h('div.lbl', { html: `<b>${esc(o.name)} <span class="zh" style="color:var(--cinnabar)">${o.zh}</span></b><span>${['On your right (plays after you)', 'Opposite you', 'On your left (plays before you)'][i]}</span>` }),
    seg(DIFFS.map((d) => [d, diffLabel[d]]), () => cfg.diffs[i], (v) => { cfg.diffs[i] = v; drawAll(); }))));
  const allSeg = h('div');
  const drawAll = () => allSeg.replaceChildren(seg([...DIFFS.map((d) => [d, diffLabel[d]]), ['mixed', 'Mixed']],
    () => (cfg.diffs.every((d) => d === cfg.diffs[0]) ? cfg.diffs[0] : 'mixed'),
    (v) => { if (v !== 'mixed') cfg.diffs = [v, v, v]; else cfg.diffs = ['easy', 'normal', 'hard']; drawPer(); }));
  drawAll(); drawPer();

  main.append(h('div.settings', {},
    meiSays(session?.finished === false ? 'You have a game in progress — carry on, or start a new one.' :
      'Let\'s play! You sit at the bottom as **East**, the dealer. Three friends of mine will play with you. Don\'t worry about mistakes — tap **Hint** any time, and **Why?** explains everything that happens.', { pose: 'smile', size: 96 }),
    session && !session.finished ? h('button.btn.btn-gold.btn-big', { type: 'button', onclick: () => ctx.navigate('#/play') }, 'Continue current game ›') : null,
    h('div.card.lattice', {},
      h('h2', { html: 'New game <span class="zh" style="color:var(--cinnabar)">開局</span>' }),
      h('div.set-row', {}, h('div.lbl', { html: '<b>Opponents</b><span>How strong the computer players are. Harder games earn more rank points.</span>' }), allSeg),
      h('details', {}, h('summary', { style: { cursor: 'pointer', fontWeight: 650, padding: '.4rem 0' } }, 'Set each opponent separately'), perOpp),
      h('div.set-row', {}, h('div.lbl', { html: '<b>Game length</b><span>East round: at least 4 hands (about 20–30 min). Full game: all four winds, 16+ hands.</span>' }),
        seg([['east', 'East round'], ['full', 'Full game']], () => cfg.length, (v) => { cfg.length = v; })),
      h('div.set-row', {}, h('div.lbl', { html: '<b>Minimum faan to win</b><span>Start at 1 while you learn: almost any complete hand wins. Real Hong Kong tables usually need 3 — move up when you are ready.</span>' }),
        seg([[0, '0'], [1, '1'], [3, '3']], () => cfg.minFaan, (v) => { cfg.minFaan = v; })),
      h('label.switch.set-row', {}, h('span.lbl', { html: '<b>Training: show all tiles</b><span>See everyone\'s hands and the next tiles in the wall. Great for learning — games with this on don\'t count for rank.</span>' }),
        (() => { const i = h('input', { type: 'checkbox' }); i.checked = cfg.showAll; i.onchange = () => { cfg.showAll = i.checked; }; return i; })()),
      h('div.btn-row.end', { style: { marginTop: '1rem' } },
        h('button.btn.btn-primary.btn-big', { type: 'button', onclick: async () => {
          ctx.store.update((p) => { Object.assign(p.settings, { difficulty: cfg.diffs[0], difficulties: cfg.diffs, length: cfg.length, minFaan: cfg.minFaan, showAll: cfg.showAll }); return p; });
          await newGame(cfg, ctx);
          ctx.navigate('#/play');
        } }, 'Start game ›')))));
}

async function newGame(cfg, ctx) {
  const engine = await loadEngine();
  const ai = await loadAI();
  const seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
  const players = [{ name: humanName(ctx.store.load().name), kind: 'human' },
    ...OPPONENTS.map((o) => ({ name: o.name, kind: 'ai' }))];
  const game = engine.createGame({ rules: engine.HK_RULES, seed, players, options: { minFaan: cfg.minFaan, length: cfg.length } });
  const bots = [null, ...cfg.diffs.map((d, i) => ai.createAI(d, { seed: seed + i + 1 }))];
  clearSavedGame();
  session = { game, engine, ai, bots, cfg, seed, players, actions: [], seq: 0, log: [], finished: false, showAll: cfg.showAll, trainingUsed: cfg.showAll, statsDoneFor: 0 };
  persist(session);
  return session;
}

/** Keep the running game on the device after every move (not guided games). */
function persist(S) {
  if (!S || S.guide || S.watch || S.finished) return; // watch mode (src/watch) never saves
  saveGame({ seed: S.seed, players: S.players, cfg: S.cfg, actions: S.actions, showAll: S.showAll, trainingUsed: S.trainingUsed,
    statsDoneFor: S.statsDoneFor, hand: S.game.state.handNumber });
}

/** Pick up a game saved on this device (after a reload, or the phone closing the app). */
async function resumeGame(saved) {
  const engine = await loadEngine();
  const ai = await loadAI();
  const game = replaySavedGame(engine, saved);
  if (!game) { clearSavedGame(); return null; }
  const bots = [null, ...saved.cfg.diffs.map((d, i) => ai.createAI(d, { seed: saved.seed + i + 1 + saved.actions.length }))];
  const evs = game.eventsFor ? game.eventsFor(HUMAN, 0) : game.events;
  let handNo = 1;
  const log = [];
  for (const e of evs) {
    if (e.type === 'deal') handNo = e.hand ?? handNo;
    if (e.type === 'hand' && e.player !== HUMAN) continue;
    log.push({ seq: e.seq, type: e.type, player: e.player, text: e.text, hand: handNo });
  }
  log.push({ type: 'note', text: '**Master Kong:** Welcome back! Your game was saved on this device, so we carry on where you left off.', hand: game.state.handNumber });
  session = { game, engine, ai, bots, cfg: saved.cfg, seed: saved.seed, players: saved.players, actions: saved.actions,
    seq: game.events.length, log, finished: false, showAll: !!saved.showAll, trainingUsed: !!saved.trainingUsed,
    statsDoneFor: saved.statsDoneFor || 0, resumed: true };
  return session;
}

// ---------------------------------------------------------- guided game
// Lesson 12's scripted hand (src/learn/scripts): exact deal via options.presetWall; computer seats follow
// `moves`; the human must make each guided move, with Master Kong narrating. See src/learn/FORMAT.md.
async function newGuidedGame(scriptId, lessonId, ctx) {
  const engine = await loadEngine();
  const learn = await loadLearn();
  const script = learn?.SCRIPTS?.[scriptId];
  if (!script) throw new Error(`Unknown guided game “${scriptId}”`);
  const wall = script.wallOrder ? script.wallOrder() : learn.engineWallOrder ? learn.engineWallOrder() : null;
  const players = script.players.map((p, i) => ({ name: i === 0 ? humanName(ctx.store.load().name) : p.name, kind: p.kind }));
  const game = engine.createGame({ rules: engine.HK_RULES, seed: 1, players, options: { ...script.options, presetWall: wall } });
  const g = { script, lessonId, mi: 0, queue: [], current: null, waiting: null, done: false };
  const isClaim = (t) => ['pung', 'chow', 'kong', 'pass', 'win'].includes(t);
  g.peek = () => script.moves[g.mi];
  g.bot = (q, legal, phase) => {
    if (phase === 'claim') {
      const m = g.peek();
      if (m && m.seat === q && isClaim(m.type) && m.type !== 'pass') return legal.find((a) => a.type === m.type) || legal.find((a) => a.type === 'pass');
      return legal.find((a) => a.type === 'pass');
    }
    const m = script.moves.slice(g.mi).find((x) => x.seat === q && (x.type === 'discard' || x.type === 'win'));
    if (m?.type === 'win') return legal.find((a) => a.type === 'win');
    return (m && legal.find((a) => a.type === 'discard' && a.kind === m.kind)) || legal.find((a) => a.type === 'discard');
  };
  /** Is this human action the guided one? */
  g.allow = (a) => {
    const m = g.peek();
    if (!m || !m.guided || m.seat !== 0) return true;
    if (a.type === 'next') return true;
    if (a.type !== m.type) return false;
    if (a.type === 'discard' && m.kind && a.kind !== m.kind) return false;
    if (a.type === 'chow' && m.kinds && sortKinds(a.kinds).join() !== sortKinds(m.kinds).join()) return false;
    return true;
  };
  g.consumeHuman = () => { const m = g.peek(); if (m && m.guided) g.mi++; };
  /** Advance over non-guided moves that this engine event fulfils; queue their narration. */
  g.onEvent = (e) => {
    const m = g.peek();
    if (!m || m.guided) return;
    const match = (m.type === 'draw' && e.type === 'draw' && e.player === m.seat)
      || (m.type === 'flower' && e.type === 'flower' && e.player === m.seat)
      || (m.type === 'discard' && e.type === 'discard' && e.player === m.seat)
      || (['pung', 'chow', 'kong'].includes(m.type) && e.type === 'claim' && e.player === m.seat)
      || (m.type === 'win' && e.type === 'win');
    if (!match) return;
    g.mi++;
    if (m.say) g.queue.push(m);
  };
  session = { game, engine, ai: await loadAI(), bots: [null, null, null, null], guide: g,
    cfg: { diffs: ['easy', 'easy', 'easy'], length: 'east', minFaan: script.options?.minFaan ?? 3 },
    seq: 0, log: [], finished: false, showAll: false, trainingUsed: true, statsDoneFor: 0 };
  return session;
}

// ---------------------------------------------------------------- table
function renderTable(main, ctx) {
  ctx.hideBar();
  garden.mode('play', { cast: CAST });
  main.className = 'screen full play';
  main.replaceChildren();
  const S = session;
  const { game, engine } = S;
  const rules = game.rules;
  let alive = true, pumping = false;
  let selectedId = null, hintId = null, drawnAnim = null, animId = null;
  let lastSeenDiscards = 0;
  let sz = sizes();

  // ---- skeleton
  const bar = h('header.play-bar', {},
    h('a.pb-btn', { href: '#/', 'aria-label': 'Leave table', html: '<span aria-hidden="true">‹</span><span class="pb-l">Menu</span>' }),
    h('div.pb-title', { html: '<span class="zh">麻雀</span>' }),
    h('button.pb-btn', { type: 'button', onclick: () => showHint(), 'data-ui': 'hintButton', html: `${ICONS.hint}<span class="pb-l">Hint</span>` }),
    h('button.pb-btn', { type: 'button', onclick: () => openLog(), html: `${ICONS.why}<span class="pb-l">Why?</span>` }),
    h('button.pb-btn', { type: 'button', 'aria-pressed': String(S.showAll), onclick: (e) => { S.showAll = !S.showAll; if (S.showAll) S.trainingUsed = true; persist(S); e.currentTarget.setAttribute('aria-pressed', String(S.showAll)); draw(); toast(S.showAll ? 'Training view: all tiles shown (this game won\'t count for rank)' : 'Opponents\' tiles hidden again'); }, html: `${ICONS.eye}<span class="pb-l">Show all</span>` }),
    h('button.pb-btn', { type: 'button', 'data-ui': 'rulesButton', onclick: () => openRulesCard({ minFaan: S.cfg.minFaan }), html: `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M6 3h10a2 2 0 0 1 2 2v14a2 2 0 0 0 2 2H8a2 2 0 0 1-2-2V3zM6 3a2 2 0 0 0-2 2v2h2M9 8h6M9 12h6M9 16h4"/></svg><span class="pb-l">Rules</span>` }),
    h('button.pb-btn', { type: 'button', onclick: () => tableMenu(), 'data-ui': 'menu', html: `${ICONS.menu}<span class="pb-l">Options</span>` }));
  const table = h('div.table', { dataset: { anim: ctx.store.load().settings.animSpeed } });
  const ticker = h('button.ticker', { type: 'button', onclick: () => openLog(), 'aria-live': 'polite' });
  const actions = h('div.actions');
  const claimPanel = h('div.claim-panel.hidden', { 'data-ui': 'claimBar' });
  const G = S.guide;
  const banner = h('div.guide-banner.hidden', { 'aria-live': 'polite' });
  const wrap = h('div.table-wrap', { class: G ? 'guided' : '' }, bar, table, banner, claimPanel, ticker, actions);
  main.append(wrap);
  applyArt(table, 'table-felt');
  applyArt(wrap, 'table-rosewood');

  const thinkingOf = () => (game.state.phase === 'turn' && game.state.turn !== HUMAN ? game.state.turn : -1);

  // ---- render
  function draw() {
    if (!alive) return;
    sz = sizes();
    const view = game.view(HUMAN);
    const legal = game.legalActions(HUMAN);
    const kongIds = legal.filter((a) => a.type === 'kong').flatMap((a) => a.tileIds || []);
    const last = view.lastDiscard?.tile?.id ?? null;
    const st = S.showAll ? game.state : null;
    const thinking = thinkingOf();
    const cAdv = view.phase === 'turn' && view.turn === HUMAN ? coachAdvice() : null;
    if (cAdv?.action.type === 'discard' && hintId == null) hintId = cAdv.action.tileId;
    // guided game: mark the tile Master Kong is asking for, so a beginner can find it
    const gm = S.guide && view.phase === 'turn' && view.turn === HUMAN ? S.guide.peek() : null;
    if (gm?.guided && gm.seat === HUMAN && gm.type === 'discard' && hintId == null) hintId = view.hand.find((x) => x.kind === gm.kind)?.id ?? null;
    table.innerHTML = [1, 2, 3].map((r) => oppHTML(view, (HUMAN + r) % 4, sz, { showAll: S.showAll, state: st, thinking: thinking === (HUMAN + r) % 4 })).join('')
      + pondHTML(view, sz, { lastId: last, animId, showAll: S.showAll, state: st })
      + meHTML(view, sz, { selectedId, drawnAnim, hintId, legalKongIds: kongIds });
    const meInfo = table.querySelector('.me .me-info');
    if (meInfo) { const m = meterEl(view); if (m) meInfo.after(m); }
    table.classList.toggle('phone', sz.phone);
    table.style.setProperty('--pt', `${sz.pond}px`);
    animId = null; drawnAnim = null;
    drawActions(view, legal);
    if (G?.current?.ui?.point) wrap.querySelectorAll(`[data-ui="${G.current.ui.point}"]`).forEach((el) => el.classList.add('ui-glow'));
  }

  /** "How close am I?": distance from ready (one tile from winning), and the winning tiles once ready. */
  // ---- coach: for the first few games Master Kong marks the move he would make, without being asked
  const COACH_GAMES = 3;
  function coachOn() {
    if (G) return false;
    const p = ctx.store.load();
    const c = p.settings.coach || 'auto';
    return c === 'on' || (c === 'auto' && (p.stats.games || 0) < COACH_GAMES);
  }
  let coach = null; // { key, action, reason }
  function coachAdvice() {
    if (!coachOn()) return null;
    const v = game.view(HUMAN);
    const legal = game.legalActions(HUMAN);
    if (legal.length < 2) return null;
    const key = `${game.events.length}`;
    if (coach?.key === key) return coach;
    let res = null;
    try { res = S.ai.hint(v, legal, rules); } catch { res = null; }
    coach = res ? { key, action: res.action, reason: res.reasons?.[0] || '' } : null;
    return coach;
  }

  let meterCache = { key: '', n: 0, text: '' };
  function meterEl(view) {
    if (!['turn', 'claim'].includes(view.phase)) return null;
    const me = view.players[HUMAN];
    const kinds = view.hand.map((x) => x.kind);
    const melds = me.melds.map((m) => ({ type: m.type, kinds: m.kinds, concealed: !!m.concealed }));
    const key = kinds.slice().sort().join() + '|' + melds.length;
    if (meterCache.key !== key) {
      let n = 0, text = '';
      try {
        if (kinds.length % 3 === 2) {
          if (engine.isWinningHand(kinds, melds, rules)) { n = -1; text = '**Your hand is complete!**'; } else {
            let best = 9;
            for (const k of new Set(kinds)) { const rest = kinds.slice(); rest.splice(rest.indexOf(k), 1); best = Math.min(best, engine.shanten(rest, melds, rules)); }
            n = best;
            text = best === 0 ? '**Throw the right tile and you\'re ready** · read my hand ›' : `After a good discard: **${best} tile ${best === 1 ? 'swap' : 'swaps'} from ready** · read my hand ›`;
          }
        } else {
          n = engine.shanten(kinds, melds, rules);
          if (n === 0) {
            const w = engine.waits(kinds, melds, rules);
            text = `**Ready!** Waiting for ${w.length ? w.map((k) => `[[${k}]]`).join('') : 'a tile that is all used up'}`;
          } else text = `**${n} tile ${n === 1 ? 'swap' : 'swaps'} from ready** · read my hand ›`;
        }
      } catch { text = ''; }
      meterCache = { key, n, text };
    }
    if (!meterCache.text) return null;
    const el = h('button.meter', { type: 'button', title: 'How close am I?', 'data-ui': 'readHand', onclick: () => {
      const lines = readHand(kinds, melds);
      speak(`Here is how I read your hand. ${lines.join(' ')}`);
      modal(h('div', {}, meiSays('Here is how I read your hand.', { pose: 'explain', size: 64, compact: true }),
        h('ul.read-hand', {}, lines.map((l) => h('li', { html: richText(l, { tileSize: 22 }) }))),
        h('p.small.muted', { style: { marginTop: '.8rem' } }, 'How close am I? A “tile swap” is one turn where you draw a tile that helps and throw out one that doesn\'t. The meter counts how many good swaps you still need before you are ready: one tile away from winning.')),
      { title: 'Your hand, as Master Kong sees it' });
    } });
    el.innerHTML = `<span class="pips" aria-hidden="true">${[3, 2, 1, 0].map((i) => `<i class="${meterCache.n <= i ? 'on' : ''}"></i>`).join('')}</span><span class="meter-text">${richText(meterCache.text, { tileSize: 18 })}</span>`;
    return el;
  }

  function say(m, { wait = false, pose } = {}) {
    G.current = m;
    banner.replaceChildren(meiSays(m.say || m.wrong || '', { pose: pose || m.pose || 'explain', size: sz.phone ? 64 : 84, compact: true, speak: true }),
      wait ? h('button.btn.btn-primary', { type: 'button', onclick: () => { banner.classList.add('hidden'); G.current = null; const r = G.waiting; G.waiting = null; r && r(); } }, 'Continue ›') : null);
    banner.classList.remove('hidden');
    draw();
    requestAnimationFrame(() => banner.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  }
  /** Show queued narration one bubble at a time; resolves when the player has read them all. */
  async function narrate() {
    while (G && G.queue.length && alive) {
      const m = G.queue.shift();
      await new Promise((res) => { G.waiting = res; say(m, { wait: true }); });
    }
  }
  function guideHuman() {
    const m = G?.peek();
    if (m && m.guided && m.seat === HUMAN) say(m);
  }

  function drawActions(view, legal) {
    actions.replaceChildren();
    if (view.phase === 'handEnd' || view.phase === 'gameEnd') {
      actions.append(h('span.grow'), h('button.btn.btn-primary.btn-big', { type: 'button', 'data-ui': 'nextButton', onclick: () => {
        if (view.phase === 'handEnd') { S.shownHandEnd = 0; showHandEnd(); } else showGameEnd();
      } }, view.phase === 'handEnd' ? 'Hand result ›' : 'Final results ›'));
      return;
    }
    if (view.phase !== 'turn' || view.turn !== HUMAN) {
      const who = view.phase === 'turn' ? view.players[view.turn].name : null;
      actions.append(h('div.waiting', {}, who ? `${who} is thinking…` : view.phase === 'claim' ? 'Waiting for calls…' : ''), h('span.grow'), undoBtn() || '');
      return;
    }
    const win = legal.find((a) => a.type === 'win');
    const kongs = legal.filter((a) => a.type === 'kong');
    const sel = selectedId != null ? view.hand.find((x) => x.id === selectedId) : null;
    if (win) actions.append(h('button.btn.btn-gold.btn-big.glow', { type: 'button', 'data-ui': 'winButton', onclick: () => doAct({ type: 'win' }) }, 'Win! 食糊'));
    for (const k of kongs) actions.append(h('button.btn.btn-jade', { type: 'button', 'data-ui': 'kongButton', onclick: () => doAct(k) },
      h('span', {}, k.addToPung ? 'Add to pung → Kong' : 'Kong 槓'), h('span', { html: tileSVG(k.kind, { size: 22, depth: 'flat', labels: false }) })));
    const why = !win && view.drawn ? game.winCheck?.(HUMAN) : null;
    if (why && why.complete && !why.canWin) {
      actions.append(h('button.btn.btn-small.why-win', { type: 'button', onclick: () => modal(meiSays(why.reason, { pose: 'thinking' }), { title: 'Why can\'t I win?' }) }, 'Complete — but why can\'t I win?'));
    }
    actions.append(h('span.grow'),
      (() => {
        const c = coach && coach.key === `${game.events.length}` && coachOn() ? coach : null;
        if (sel || !c) return h('span.act-hint', {}, sel ? `Selected: ${nameOf(sel.kind)}${c?.action.type === 'discard' && c.action.tileId === sel.id ? ' — Master Kong agrees' : ''}. Tap it again, or Discard.` : 'Your turn — tap a tile to discard');
        const what = c.action.type === 'discard' ? `Master Kong would throw the ${nameOf(c.action.kind)} (marked)` : c.action.type === 'win' ? 'Master Kong says: declare your win!' : `Master Kong would ${c.action.type}`;
        return h('button.act-hint.coach-line', { type: 'button', onclick: () => showHint() }, `${what} · Why? ›`);
      })(),
      undoBtn() || '',
      h('button.btn.btn-primary.btn-big', { type: 'button', 'data-ui': 'discardButton', disabled: !sel, onclick: () => sel && discard(sel.id) }, 'Discard'));
  }

  // ---- events → log, ticker, sounds, stats
  function processEvents() {
    const evs = game.eventsFor ? game.eventsFor(HUMAN, S.seq) : game.events.slice(S.seq);
    S.seq = game.events.length;
    let tick = null;
    for (const e of evs) {
      if (e.type === 'hand' && e.player !== HUMAN) continue;
      S.log.push({ seq: e.seq, type: e.type, player: e.player, text: e.text, hand: game.state.handNumber });
      if (G && !(e.player === HUMAN && ['discard', 'claim', 'win', 'kong'].includes(e.type))) G.onEvent(e);
      if (['discard', 'claim', 'kong', 'flower', 'win', 'exhaustiveDraw', 'headBump', 'claimLost', 'addKongDeclared', 'deal'].includes(e.type)) tick = e;
      if (e.type === 'discard') { animId = e.tileId; ctx.sound.discard(); if (e.player !== HUMAN) checkMissedWin(e); }
      if (e.type === 'draw' && e.player === HUMAN) { drawnAnim = e.tileId; ctx.sound.draw(); }
      if (e.type === 'claim') { ctx.sound.call(e.claim); callFlash(e.player, e.claim); }
      if (e.type === 'kong') { ctx.sound.call('kong'); callFlash(e.player, 'kong'); }
      if (e.type === 'win') { ctx.sound.mahjong(e.player === HUMAN); if (e.player !== HUMAN) ctx.sound.bad(); callFlash(e.player, e.selfDrawn ? 'self' : 'win'); if (e.player === HUMAN) celebrate(); }
      if (e.type === 'exhaustiveDraw') ctx.sound.draw0();
      if (e.type === 'handEnd') recordHandStats();
      if (e.player === HUMAN) milestonesFor(e);
      reactInGarden(e);
    }
    garden.active(castIdx(thinkingOf()));
    if (tick) ticker.innerHTML = `<span class="tk-icon">${ICONS.why}</span><span class="tk-text">${richText(tick.text)}</span>`;
  }

  // ---- milestones: a red seal the first time you pung, chow, kong, get ready, win…
  function milestonesFor(e) {
    const ids = [];
    if (e.type === 'claim' && ['pung', 'chow', 'kong'].includes(e.claim)) ids.push(e.claim);
    if (e.type === 'kong') ids.push('kong');
    if (e.type === 'win') { ids.push('win'); if (e.selfDrawn) ids.push('selfDrawn'); if ((e.faan || 0) >= 3) ids.push('threeFaan'); }
    if (e.type === 'discard') {
      try {
        const v = game.view(HUMAN);
        const melds = v.players[HUMAN].melds.map((m) => ({ type: m.type, kinds: m.kinds, concealed: !!m.concealed }));
        if (engine.shanten(v.hand.map((x) => x.kind), melds, rules) === 0) ids.push('ready');
      } catch { /* ignore */ }
    }
    for (const id of ids) { const m = earnMilestone(ctx.store, id); if (m) stampMilestone(m); }
  }
  function stampMilestone(m) {
    const el = h('div.ms-stamp', { role: 'status' },
      h('span.ms-seal', { html: sealSVG(m.seal, 54) }),
      h('span.ms-text', { html: `<b>${esc(m.title)}!</b><span>${esc(m.text)}</span>` }));
    document.body.append(el);
    ctx.sound.good?.();
    setTimeout(() => el.classList.add('out'), 3600);
    setTimeout(() => el.remove(), 4200);
  }

  // A big brush-stroke call in the middle of the table: 碰 Pung! 上 Chow! 槓 Kong! 食糊 Mahjong!
  const CALLS = { chow: ['上', 'Chow'], pung: ['碰', 'Pung'], kong: ['槓', 'Kong'], win: ['食糊', 'Mahjong!'], self: ['自摸', 'Self-drawn!'] };
  function callFlash(player, kind) {
    const [zh, en] = CALLS[kind] || [];
    if (!zh) return;
    const who = player === HUMAN ? 'You' : (game.state.players?.[player]?.name || game.name?.(player) || '');
    const el = h('div.call-flash', { class: kind === 'win' || kind === 'self' ? 'big' : '', 'aria-hidden': 'true' },
      h('span.cf-zh', {}, zh), h('span.cf-en', {}, `${who} · ${en}`));
    wrap.append(el);
    setTimeout(() => el.remove(), kind === 'win' || kind === 'self' ? 2600 : 1500);
  }
  // Your win: red and gold paper scraps drift down over the table
  function celebrate() {
    const box = h('div.confetti', { 'aria-hidden': 'true' });
    for (let i = 0; i < 46; i++) {
      const c = h('i'); const gold = i % 3 === 0;
      c.style.cssText = `--x:${Math.random() * 100}%;--r:${Math.random() * 720 - 360}deg;--d:${Math.random() * 0.8}s;--t:${2.4 + Math.random() * 1.6}s;--w:${6 + Math.random() * 8}px;background:${gold ? '#e8c060' : i % 2 ? '#c0392f' : '#e0566a'}`;
      box.append(c);
    }
    wrap.append(box); setTimeout(() => box.remove(), 4800);
  }

  // The philosophers in the pavilion react to what happens at the table.
  function reactInGarden(e) {
    const i = castIdx(e.player);
    if (e.type === 'deal') garden.all('bow');
    else if (e.type === 'claim' && i >= 0) garden.react(i, 'argue');
    else if (e.type === 'kong' && i >= 0) garden.react(i, 'argue');
    else if (e.type === 'discard' && i >= 0 && Math.random() < 0.18) garden.react(i, 'point');
    else if (e.type === 'win') {
      const loser = e.selfDrawn ? -1 : castIdx(e.from);
      for (let k = 0; k < 3; k++) garden.react(k, k === i ? 'cheer' : k === loser ? 'hit' : i < 0 ? 'bow' : 'talk');
    } else if (e.type === 'exhaustiveDraw') for (let k = 0; k < 3; k++) garden.react(k, k === 1 ? 'deny' : 'talk');
  }

  function checkMissedWin(e) {
    // Teach: "you could have won on that tile, but it was under the minimum faan".
    try {
      const v = game.view(HUMAN);
      const me = v.players[HUMAN];
      const melds = me.melds.map((m) => ({ type: m.type, kinds: m.kinds, concealed: m.concealed }));
      const concealed = [...v.hand.map((x) => x.kind), e.kind];
      if (!engine.isWinningHand(concealed, melds, rules)) return;
      const sc = engine.scoreHand({ concealed, melds, winTile: e.kind, selfDrawn: false, bonus: me.bonus.map((b) => b.kind), seat: me.seat, seatWind: me.seatWind, roundWind: v.roundWind }, rules);
      if (sc.valid && !sc.meetsMinimum) {
        S.log.push({ type: 'note', text: `**Master Kong:** That ${nameOf(e.kind)} would have completed your hand! But it was only worth ${sc.faan} faan, and this table needs ${sc.minFaan}, so you couldn't claim it.`, hand: game.state.handNumber });
        toast(`That ${nameOf(e.kind)} completes your hand — but only ${sc.faan} faan (need ${sc.minFaan}). Tap Why? to learn more.`, { ms: 4200 });
      }
    } catch { /* teaching extra only */ }
  }

  function recordHandStats() {
    const r = game.state.result;
    if (!r || S.statsDoneFor === r.handNumber) return;
    S.statsDoneFor = r.handNumber;
    markPracticeDay(ctx.store);
    S.game = S.game || { hands: 0, won: 0, dealtIn: 0 };
    S.game.hands++; if (r.type === 'win' && r.winner === HUMAN) S.game.won++; if (r.type === 'win' && r.from === HUMAN) S.game.dealtIn++;
    ctx.store.update((p) => {
      p.stats.handsPlayed = (p.stats.handsPlayed || 0) + 1;
      if (r.type === 'win' && r.winner === HUMAN) {
        p.stats.handsWon = (p.stats.handsWon || 0) + 1;
        if (r.selfDrawn) p.stats.selfDrawn = (p.stats.selfDrawn || 0) + 1;
        p.stats.bestFaan = Math.max(p.stats.bestFaan || 0, r.score?.faan || 0);
      }
      if (r.type === 'win' && r.from === HUMAN) p.stats.dealtIn = (p.stats.dealtIn || 0) + 1;
      // a short per-hand log for the progress page (newest first)
      p.handLog = [{ d: new Date().toISOString(), w: r.type === 'win' && r.winner === HUMAN ? 1 : 0, di: r.type === 'win' && r.from === HUMAN ? 1 : 0, f: r.type === 'win' && r.winner === HUMAN ? (r.score?.faan || 0) : 0 }, ...(p.handLog || [])].slice(0, 200);
      return p;
    });
  }

  // ---- actions
  function doAct(action, p = HUMAN) {
    // guided game: let Master Kong finish speaking first, or the script and the table fall out of step
    if (G && p === HUMAN && (G.waiting || G.queue.length)) { toast('Master Kong is still talking. Tap Continue first.'); return false; }
    if (G && p === HUMAN && !G.allow(action)) {
      const m = G.peek();
      say({ ...m, say: m.wrong || m.say }, { pose: 'thinking' });
      ctx.sound.bad();
      return false;
    }
    if (p === HUMAN && !game.legalActions(HUMAN).length) return false; // a stale button, e.g. a double tap on Win
    // Master Kong's after-hand review: note clearly weaker choices (never in guided games)
    if (!G && p === HUMAN && action.type !== 'next') {
      try {
        const v = game.view(HUMAN);
        const rv = S.ai.reviewMove?.(v, game.legalActions(HUMAN), action, rules);
        if (rv) (S.moments ||= []).push({ ...rv, at: S.actions?.length ?? 0, hand: game.state.handNumber, chosen: action, phase: v.phase, claim: v.claim ? { kind: v.claim.tile.kind, from: v.claim.from } : null });
        S.decisions = (S.decisions || 0) + 1;
      } catch { /* the review is a nicety; never block a move */ }
    }
    if (G && p === HUMAN) { G.consumeHuman(); G.current = null; banner.classList.add('hidden'); }
    try { game.act(p, action); } catch (e) { console.error(e); toast(e.message.split(' — ').pop(), { tone: 'bad', ms: 4000 }); return false; }
    if (!G && S.actions) { S.actions.push([p, action]); persist(S); }
    if (p === HUMAN) { selectedId = null; hintId = null; claimPanel.classList.add('hidden'); wrap.classList.remove('claiming'); }
    processEvents();
    draw();
    if (p === HUMAN) pump();
    return true;
  }
  function discard(id) {
    const legal = game.legalActions(HUMAN).find((a) => a.type === 'discard' && a.tileId === id);
    if (legal) doAct(legal);
  }

  table.addEventListener('click', (e) => {
    const b = e.target.closest('button.hand-tile');
    if (b) {
      const id = Number(b.dataset.id);
      const st = game.state;
      if (st.phase !== 'turn' || st.turn !== HUMAN) { showTile(b.dataset.kind); return; }
      if (selectedId === id) { discard(id); return; }
      selectedId = id; ctx.sound.tap(); draw(); return;
    }
    const t = e.target.closest('.tile[data-kind]');
    if (t && t.dataset.kind) showTile(t.dataset.kind);
  });
  /** A tile's meaning card, topped with how many copies you haven't seen yet (in walls and hidden hands). */
  function showTile(kind) {
    let extra = '';
    if (!/^[fn]/.test(kind)) {
      const v = game.view(HUMAN);
      let seen = v.hand.filter((x) => x.kind === kind).length;
      v.players.forEach((pl, q) => {
        seen += pl.discards.filter((x) => x.kind === kind).length;
        for (const m of pl.melds) if (q === HUMAN || !m.concealed) seen += m.kinds.filter((k) => k === kind).length;
      });
      const left = Math.max(0, 4 - seen);
      extra = `<p class="tile-count">${left === 0 ? '<b>All four are accounted for.</b> Nobody can draw another one, so don\'t wait for it.'
        : `<b>${left} of 4</b> ${left === 1 ? 'is' : 'are'} still unseen (in the wall or someone's hidden hand). ${left === 1 ? 'Waiting for it is a long shot.' : ''}`}</p>`;
    }
    showMeaning(kind, { extra });
  }

  // ---- AI pump
  const delay = () => {
    const s = ctx.store.load().settings;
    return s.animSpeed === 'off' ? 60 : s.aiDelay ?? 600;
  };
  function aiAct(q) {
    const view = game.view(q);
    const legal = game.legalActions(q);
    if (!legal.length) return;
    let a;
    try { a = G ? G.bot(q, legal, game.state.phase) : S.bots[q].chooseAction(view, legal, rules); } catch (e) { console.error('AI error', e); }
    if (!a || !legal.some((x) => JSON.stringify(x) === JSON.stringify(a))) {
      // keep the game moving even if a bot misbehaves
      a = legal.find((x) => x.type === 'win') || legal.find((x) => x.type === 'pass') || legal.find((x) => x.type === 'discard') || legal[0];
      if (!legal.includes(a)) a = legal[0];
    }
    doAct(a, q);
  }
  /** On short phones the Discard/Win buttons sit below the fold: bring them into view on your turn. */
  // ---- undo: take back your last discard (friendly games; the game then no longer counts for rank).
  // The engine is deterministic, so we rebuild the table by replaying every action before that discard.
  function undoIndex() {
    if (G || !S.actions || S.finished) return -1;
    for (let i = S.actions.length - 1; i >= 0; i--) {
      const [p, a] = S.actions[i];
      if (a.type === 'next') return -1; // never across the end of a hand
      if (p === HUMAN && a.type === 'discard') return i;
    }
    return -1;
  }
  function undo() {
    const i = undoIndex();
    if (i < 0) return;
    const go = () => {
      const saved = { seed: S.seed, players: S.players, cfg: S.cfg, actions: S.actions.slice(0, i) };
      const g2 = replaySavedGame(S.engine, saved);
      if (!g2) { toast('Sorry, that move can\'t be taken back.', { tone: 'bad' }); return; }
      S.game = g2; S.actions = saved.actions; S.trainingUsed = true;
      S.moments = (S.moments || []).filter((m) => (m.at ?? 0) < i);
      S.seq = g2.events.length;
      S.log = S.log.filter((e) => e.seq == null || e.seq < S.seq);
      S.log.push({ type: 'note', text: '**Master Kong:** We took back your last discard. Have another think!', hand: g2.state.handNumber });
      persist(S);
      ctx.navigate('#/play');
    };
    if (S.trainingUsed) { go(); return; }
    modal(h('div', {}, meiSays('Of course you may take it back. While you learn, that is wise! But a game with take-backs **won\'t count towards your rank**.', { pose: 'smile', compact: true })),
      { title: 'Take back your discard?', closeLabel: null, actions: [{ label: 'Keep playing' }, { label: 'Take it back', primary: true, onClick: () => { setTimeout(go, 220); } }] });
  }
  /** Replay the hand that just ended from its deal: every action before it is replayed, so the tiles are the same. */
  function retryHand() {
    let start = 0;
    S.actions.forEach(([, a], i) => { if (a.type === 'next') start = i + 1; });
    const saved = { seed: S.seed, players: S.players, cfg: S.cfg, actions: S.actions.slice(0, start) };
    const g2 = replaySavedGame(S.engine, saved);
    if (!g2) { toast('Sorry, this deal can\'t be replayed.', { tone: 'bad' }); return; }
    const hand = g2.state.handNumber;
    S.game = g2; S.actions = saved.actions; S.trainingUsed = true; S.shownHandEnd = 0;
    S.moments = (S.moments || []).filter((m) => m.hand !== hand);
    S.seq = g2.events.length;
    S.log = S.log.filter((e) => e.hand !== hand || e.seq == null);
    S.log.push({ type: 'note', text: '**Master Kong:** The same deal again. Let\'s see what you do differently!', hand });
    persist(S);
    ctx.navigate('#/play');
  }
  function undoBtn() {
    return undoIndex() >= 0 ? h('button.btn.btn-small.btn-quiet.undo-btn', { type: 'button', 'data-ui': 'undoButton', onclick: () => undo(), title: 'Take back your last discard' }, '↶ Undo') : null;
  }

  /** A short buzz when it's your move (setting "Buzz on my turn"; phones that support it). */
  function buzz() {
    try { if (ctx.store.load().settings.buzz !== false) navigator.vibrate?.(35); } catch { /* not supported */ }
  }
  function revealActions() {
    buzz();
    requestAnimationFrame(() => {
      const r = actions.getBoundingClientRect();
      if (r.bottom > innerHeight + 2 && claimPanel.classList.contains('hidden')) actions.scrollIntoView({ behavior: 'smooth', block: 'end' });
    });
  }
  async function pump() {
    if (pumping) return;
    pumping = true;
    try {
      while (alive) {
        const st = game.state;
        if (st.phase === 'handEnd') { if (G) await narrate(); draw(); showHandEnd(); break; }
        if (st.phase === 'gameEnd') { draw(); showGameEnd(); break; }
        if (st.phase === 'turn') {
          if (G) await narrate();
          if (!alive) break;
          if (st.turn === HUMAN) { draw(); guideHuman(); revealActions(); if (!G && game.legalActions(HUMAN).some((x) => x.type === 'win')) speak('Your hand is complete. Tap Win!'); break; }
          draw();
          await sleep(delay());
          if (S.hold) await S.hold(); // watch mode paused
          if (!alive) break;
          aiAct(st.turn);
          continue;
        }
        if (st.phase === 'claim') {
          for (const q of [1, 2, 3]) if (game.state.phase === 'claim' && game.legalActions(q).length) aiAct(q);
          if (G) await narrate();
          if (game.state.phase === 'claim' && game.legalActions(HUMAN).length) { draw(); showClaim(); guideHuman(); buzz(); break; }
          await sleep(Math.min(250, delay() / 2));
          continue;
        }
        break;
      }
    } finally { pumping = false; }
  }

  // ---- claim prompt
  function showClaim() {
    const v = game.view(HUMAN);
    const legal = game.legalActions(HUMAN);
    const c = v.claim; if (!c) return;
    const k = c.tile.kind;
    const from = v.players[c.from];
    const rel = (c.from - HUMAN + 4) % 4;
    const where = ['', 'on your right', 'opposite you', 'on your left'][rel];
    const explain = [];
    const btns = legal.map((a) => {
      let label, tiles = null, cls = 'btn-jade', ui;
      if (a.type === 'win') { label = 'Win! 食糊'; cls = 'btn-gold glow'; ui = 'winButton'; explain.push(`**Win:** this ${nameOf(k)} completes your hand!`); }
      else if (a.type === 'pung') { label = 'Pung 碰'; tiles = [k, k, k]; ui = 'pungButton'; explain.push(`**Pung:** you have two ${nameOf(k)} — take this one to make three of a kind. The set is laid face up and then you discard.`); }
      else if (a.type === 'kong') { label = 'Kong 槓'; tiles = [k, k, k, k]; ui = 'kongButton'; explain.push(`**Kong:** you hold three ${nameOf(k)}; with this one you have all four. You'll draw a replacement tile.`); }
      else if (a.type === 'chow') { label = 'Chow 上'; tiles = a.kinds; ui = 'chowButton'; if (!explain.some((x) => x.startsWith('**Chow'))) explain.push(`**Chow:** a run of three in a row. Only allowed because ${from.name} is on your left — the player just before you.`); }
      else { label = 'Pass'; cls = ''; ui = 'passButton'; }
      // guided game: light up the button Master Kong is asking for
      const gm = S.guide?.peek();
      if (gm?.guided && gm.seat === HUMAN && gm.type === a.type && a.type !== 'win') cls += ' glow guided-pick';
      // coach mode: light up the button Master Kong recommends
      const ca = !G ? coachAdvice()?.action : null;
      if (ca && ca.type === a.type && a.type !== 'win' && (a.type !== 'chow' || (ca.kinds || []).join() === (a.kinds || []).join())) cls += ' glow coach-pick';
      return h('button.btn.btn-big', { type: 'button', class: cls, 'data-ui': ui, onclick: () => doAct(a) },
        h('span', {}, label), tiles ? h('span.mini', { html: tiles.map((x) => tileSVG(x, { size: 24, depth: 'flat', labels: false })).join('') }) : null);
    });
    if (!G) {
      const can = legal.filter((a) => a.type !== 'pass').map((a) => a.type);
      speak(can.includes('win') ? `${from.name} threw the ${nameOf(k)}. You can win with it!`
        : `${from.name} threw the ${nameOf(k)}. You can ${[...new Set(can)].join(' or ')} it, or pass.`);
    }
    claimPanel.replaceChildren(
      h('div.claim-head', {},
        h('div.claim-tile', { html: tileSVG(k, { size: 56, highlighted: true }) }),
        h('div', {},
          h('div.claim-title', { html: `${esc(from.name)} <span class="muted">(${WIND_EN[from.seatWind] || ''}${from.seatWind ? ', ' : ''}${where})</span> discarded <b>${esc(nameOf(k))}</b> <span class="zh">${describe(k).zh}</span>` }),
          h('div.claim-explain', { html: explain.map((x) => richText(x)).join('<br>') }))),
      (() => {
        const c = coachAdvice();
        if (!c) return null;
        const a = c.action;
        const verb = a.type === 'pass' ? 'pass on this one' : a.type === 'win' ? 'win with it!' : `${a.type} it`;
        return h('div.claim-coach', { html: richText(`**Master Kong would ${verb}** ${c.reason ? `— ${c.reason}` : ''}`) });
      })(),
      h('div.claim-btns', {}, btns),
      h('div.claim-foot', {}, h('button.btn.btn-small.btn-quiet', { type: 'button', onclick: () => showHint(), html: `${ICONS.hint} What would Master Kong do?` })));
    claimPanel.classList.remove('hidden');
    wrap.classList.add('claiming');
    requestAnimationFrame(() => claimPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  }

  // ---- hint
  async function showHint() {
    if (G) { const m = G.peek(); if (m?.guided) { say(m); return; } }
    const v = game.view(HUMAN);
    const legal = game.legalActions(HUMAN);
    if (!legal.length || v.phase === 'handEnd') { toast('Nothing to decide right now — wait for your turn.'); return; }
    let res = null;
    try { res = S.ai.hint(v, legal, rules); } catch (e) { console.error(e); }
    if (!res) { toast('No hint available.'); return; }
    const a = res.action;
    let what;
    if (a.type === 'discard') { what = `I would discard the **${nameOf(a.kind)}** [[${a.kind}]].`; hintId = a.tileId; selectedId = a.tileId; draw(); }
    else if (a.type === 'pass') what = 'I would **pass** on this one.';
    else if (a.type === 'win') what = '**Win!** Your hand is complete — declare it!';
    else if (a.type === 'chow') what = `I would **chow** to make ${a.kinds.map((x) => `[[${x}]]`).join('')}.`;
    else what = `I would **${a.type}**${a.kind ? ` the ${nameOf(a.kind)}` : ''}.`;
    const reasons = (res.reasons || []).map((r) => `• ${r}`).join('\n');
    const alts = (res.alternatives || []).slice(0, 3).map((x) => x.note || x.text || (x.action ? x.action.type : '')).filter(Boolean);
    speak(`${what}${reasons ? `\n${reasons}` : ''}`);
    modal(h('div', {}, meiSays(`${what}${reasons ? `\n${reasons}` : ''}`, { pose: 'wink', note: alts.length ? `Other choices: ${alts.join(' · ')}` : null })),
      { title: `${ICONS.hint} Hint`, closeLabel: 'Thanks!' });
  }

  // ---- event log ("Why did that happen?")
  function openLog() {
    const items = [...S.log].reverse().slice(0, 160);
    const box = h('div.log', {}, items.map((e) => h('div.log-item', { class: `t-${e.type}` },
      h('span.log-hand', {}, `#${e.hand ?? ''}`), h('span', { html: richText(e.text || '') }))));
    modal(h('div', {},
      h('p.muted.small', {}, 'Everything that has happened, newest first, explained in plain English.'),
      box), { title: `${ICONS.why} Why did that happen?`, wide: true });
  }

  // ---- table options
  function tableMenu() {
    const s = ctx.store.load().settings;
    const speed = h('div.seg', {}, [['slow', 'Slow', 1100], ['normal', 'Normal', 600], ['fast', 'Fast', 250]].map(([id, label, ms]) =>
      h('button', { type: 'button', 'aria-pressed': String((s.aiDelay ?? 600) === ms), onclick: (e) => { ctx.store.update((p) => { p.settings.aiDelay = ms; return p; }); [...e.currentTarget.parentNode.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, label)));
    const m = modal(h('div', {},
      h('div.set-row', {}, h('div.lbl', { html: '<b>Computer speed</b><span>How long each computer player takes per turn.</span>' }), speed),
      h('div.set-row', {}, h('div.lbl', { html: `<b>This game</b><span>${S.cfg.length === 'full' ? 'Full game' : 'East round'} · min ${S.cfg.minFaan} faan · opponents ${S.cfg.diffs.join(', ')}</span>` })),
      h('div.btn-row', { style: { marginTop: '.8rem' } },
        h('button.btn', { type: 'button', onclick: (e) => { e.stopPropagation(); m.close(); document.dispatchEvent(new CustomEvent('music:toggle')); } }, '♪ Music & garden'),
        h('a.btn', { href: '#/scoring/reference', onclick: () => m.close() }, 'Scoring hands'),
        h('a.btn', { href: '#/tiles', onclick: () => m.close() }, 'Tile gallery'),
        h('a.btn', { href: '#/learn/words', onclick: () => m.close() }, 'Words to know'),
        h('button.btn.btn-primary', { type: 'button', onclick: () => { m.close(); if (confirm('Abandon this game and set up a new one?')) { session = null; clearSavedGame(); ctx.navigate('#/play'); } } }, 'New game…'))),
    { title: 'Table options' });
  }

  // ---- hand end
  /** One review note in Master Kong's words. */
  function momentText(m, players) {
    const nm = (k) => nameOf(k);
    const past = { pung: 'punged', chow: 'chowed', kong: 'made a kong with', pass: 'passed on', win: 'won with' };
    const want = { pung: 'pung it', chow: 'chow it', kong: 'make a kong with it', pass: 'pass', win: 'win with it' };
    const why = m.reason ? ` ${m.reason}` : '';
    if (m.claim) {
      const who = players[m.claim.from].name, k = m.claim.kind;
      if (m.missedWin) return `When ${who} threw the ${nm(k)} [[${k}]], **you could have won!** Look for the gold Win button whenever it lights up.`;
      return `${who} threw the ${nm(k)} [[${k}]] and you ${past[m.chosen.type] || m.chosen.type} it. I would have chosen to **${want[m.best.type] || m.best.type}**.${why}`;
    }
    if (m.missedWin) return 'Your hand was complete on your turn, but you discarded. **Tap Win** instead whenever it lights up!';
    if (m.chosen.type === 'discard' && m.best.type === 'discard') return `You threw the ${nm(m.chosen.kind)} [[${m.chosen.kind}]]. I would have thrown the **${nm(m.best.kind)}** [[${m.best.kind}]].${why}`;
    if (m.best.type === 'kong') return `You could have declared a **kong** of ${nm(m.best.kind)} [[${m.best.kind}]] here.${why}`;
    return `I would have chosen differently here.${why}`;
  }
  function reviewTexts(r) {
    const mine = (S.moments || []).filter((m) => m.hand === r.handNumber).sort((a, b) => b.gap - a.gap).slice(0, 2);
    const players = game.state.players;
    return mine.length ? mine.map((m) => momentText(m, players))
      : (S.decisions || 0) >= 3 ? ['I would have played this hand just as you did. **Well done!**'] : [];
  }
  function reviewEl(r) {
    const items = reviewTexts(r).map((t) => h('li', { html: richText(t, { tileSize: 20 }) }));
    if (!items.length) return null;
    return h('div.he-review', {}, h('h3', { html: 'Master Kong\'s review <span class="zh">師說</span>' }), h('ul', {}, items));
  }
  /** "How did they win?": a step-by-step walk through another player's winning hand. */
  function walkEl(r, players) {
    const steps = winWalkthrough(r, players.map((p) => p.name), HUMAN);
    if (!steps.length) return null;
    let i = 0;
    const panel = h('div.walk-panel');
    const show = () => {
      const st = steps[i];
      panel.replaceChildren(
        h('div.walk-step', {}, h('div.walk-count', {}, `Step ${i + 1} of ${steps.length}`), h('h4', {}, st.title),
          h('div.walk-text', { html: richText(st.text, { tileSize: 22 }) })),
        h('div.walk-nav', {},
          i > 0 ? h('button.btn.btn-small', { type: 'button', onclick: () => { i--; show(); } }, '‹ Back') : h('span'),
          i < steps.length - 1 ? h('button.btn.btn-small.btn-primary', { type: 'button', 'data-ui': 'walkNext', onclick: () => { i++; show(); } }, 'Next step ›') : h('span.small.muted', {}, 'That\'s the whole hand.')));
      speak(`${st.title}. ${st.text}`);
    };
    const open = h('button.btn.walk-open', { type: 'button', 'data-ui': 'walkOpen', onclick: () => { open.replaceWith(panel); show(); } }, `How did ${players[r.winner].name} win? Step by step ›`);
    return h('div.he-walk', {}, open);
  }
  /** One plain sentence about what the hand meant for you. */
  function handSummary(r, players) {
    const mine = r.deltas[HUMAN];
    const pts = (n) => `${Math.abs(n)} point${Math.abs(n) === 1 ? '' : 's'}`;
    if (r.type !== 'win') return 'Nobody won this hand. **No points change hands.**';
    const w = players[r.winner].name;
    if (r.winner === HUMAN) return `**You won ${pts(mine)}!**`;
    if (r.from === HUMAN) return `${w} won with the tile you threw away, so **you pay ${pts(mine)}**.`;
    if (r.selfDrawn) return `${w} drew the winning tile themselves, so everyone pays. **You pay ${pts(mine)}.**`;
    return `${w} won with ${players[r.from].name}'s discard. ${players[r.from].name} pays, **so you pay nothing.**`;
  }
  function showHandEnd() {
    const r = game.state.result;
    if (!r || S.shownHandEnd === r.handNumber) return;
    S.shownHandEnd = r.handNumber;
    const players = game.state.players;
    const body = h('div.hand-end');
    body.append(h('p.he-summary', { html: richText(handSummary(r, players)) }));
    if (r.type === 'win') {
      const w = r.winner;
      const winHand = r.hands[w];
      let marked = false;
      const ms = 46 > window.innerWidth / 16 ? Math.floor(window.innerWidth / 17) : 40;
      body.append(
        meiSays(w === HUMAN ? (r.selfDrawn ? 'You drew the winning tile yourself — **self-drawn**! Everyone pays you. 好嘢!' : 'You won! Wonderful — let\'s count your faan.')
          : r.from === HUMAN ? `${players[w].name} won on **your** discard, so you pay for the whole hand. Don't worry — it happens to everyone!`
            : `${players[w].name} won this hand. Let's see how they did it.`, { pose: w === HUMAN ? 'cheer' : r.from === HUMAN ? 'thinking' : 'explain', size: 84, compact: true }),
        h('div.he-hand', {},
          h('div.pick-hand', { html: winHand.map((k) => { const hl = !marked && k === r.winTile && (marked = true); return `<span class="tile" data-kind="${k}">${tileSVG(k, { size: ms, highlighted: hl })}</span>`; }).join('')
            + (r.melds[w] || []).map((m) => meldHTML(m, ms)).join('') + bonusHTML((r.bonus[w] || []).map((kind) => ({ kind })), Math.round(ms * 0.8), (w - game.state.dealer + 4) % 4) })),
        (() => {
          // the scoring details: open when you won, folded away otherwise so a beginner isn't met by a wall of numbers
          const parts = [
            h('p.center.small.muted', {}, r.score?.decompositionText ? `Split: ${r.score.decompositionText}` : ''),
            r.score ? billEl(r.score.items, r.score.faan) : null,
            r.score ? h('p.small', { html: richText(`${r.score.faan} faan = **${r.score.basePoints} points**. ${r.selfDrawn ? 'Self-drawn, so each other player pays.' : (r.from === HUMAN ? 'You discarded the winning tile and pay.' : `${players[r.from].name} discarded the winning tile and pays.`)}`) }) : null];
          if (w === HUMAN) return h('div', {}, ...parts);
          return h('details.he-more', {}, h('summary', {}, 'How the score was worked out'), ...parts);
        })());
      if (w !== HUMAN && !G) { const wk = walkEl(r, players); if (wk) body.append(wk); }
    } else {
      body.append(meiSays('The wall ran out and nobody won — a **draw** (流局). Nobody pays, and the dealer deals again.', { pose: 'tea', size: 84, compact: true }));
    }
    if (!G) { const rv = reviewEl(r); if (rv) body.append(rv); }
    if (!G) speak([handSummary(r, players), ...reviewTexts(r)].join(' '));
    S.decisions = 0;
    body.append(h('table.history', {}, h('tbody', {}, players.map((pl, q) => h('tr', {},
      h('td', { html: `<span class="zh">${WIND_ZH[game.view(q).seatWind]}</span> ${esc(pl.name)}${q === HUMAN && pl.name !== 'You' ? ' (you)' : ''}` }),
      h('td.d', { class: r.deltas[q] > 0 ? 'up' : r.deltas[q] < 0 ? 'down' : '' }, r.deltas[q] > 0 ? `+${r.deltas[q]}` : String(r.deltas[q])),
      h('td', {}, String(r.scores[q])))))));
    if (r.next) body.append(h('p.small.muted', {}, r.next.gameOver ? 'That was the last hand.' : r.next.dealerStays ? 'The dealer stays East for the next hand.' : (r.next.dealer === HUMAN ? 'Next hand: you become dealer (East).' : `Next hand: ${players[r.next.dealer].name} becomes dealer (East).`)));
    // everyone's tiles
    body.append(h('details', {}, h('summary', { style: { cursor: 'pointer', fontWeight: 650, margin: '.4rem 0' } }, 'See everyone\'s tiles'),
      ...players.map((pl, q) => h('div', { style: { margin: '.4rem 0' } }, h('div.small', { style: { fontWeight: 700 } }, pl.name),
        h('div.pick-hand', { style: { justifyContent: 'flex-start' }, html: r.hands[q].map((k) => tileSVG(k, { size: 30, depth: 'flat' })).join('') + (r.melds[q] || []).map((m) => meldHTML(m, 26)).join('') })))));
    const title = r.type === 'win' ? `${r.winner === HUMAN ? 'You win!' : `${esc(players[r.winner].name)} wins`} · ${r.score?.faan ?? 0} faan` : 'Draw 流局';
    if (G) {
      if (G.script.result?.say) body.children[1].replaceWith(meiSays(G.script.result.say, { pose: 'cheer', size: 84, compact: true }));
      const at = ctx.store.load().lessons[G.lessonId]?.at;
      modal(body, { title, wide: true, closeLabel: null, persistent: true, actions: [{ label: 'Back to the lesson ›', primary: true, onClick: () => { session = null; ctx.navigate(`#/learn/${encodeURIComponent(G.lessonId)}/${(at ?? 0) + 1}`); } }] });
      return;
    }
    if (S.actions) body.append(h('p.small.muted.retry-note', {}, 'Try this deal again: the same tiles, so you can use Master Kong\'s advice. A game with replays doesn\'t count for rank.'));
    modal(body, { title, wide: true, closeLabel: null, persistent: true, actions: [
      ...(S.actions ? [{ label: '↺ Try this deal again', onClick: () => { setTimeout(retryHand, 220); } }] : []),
      { label: r.next?.gameOver ? 'See final results ›' : 'Next hand ›', primary: true, onClick: () => { doAct({ type: 'next' }); } }] });
  }

  // ---- game end
  /** Master Kong's gentle level-up suggestion after a game, when one is due. */
  function levelUpEl() {
    const sug = levelUpSuggestion(ctx.store.load());
    if (!sug) return null;
    const box = h('div.levelup', {},
      meiSays(sug.text, { pose: 'smile', size: 72, compact: true }),
      h('div.btn-row', {},
        h('button.btn.btn-primary', { type: 'button', 'data-ui': 'levelUpYes', onclick: () => {
          const { setting, value } = sug.apply;
          ctx.store.update((p) => { p.settings[setting] = value; if (setting === 'difficulty') p.settings.difficulties = [value, value, value]; return p; });
          S.cfg = setting === 'difficulty' ? { ...S.cfg, diffs: [value, value, value] } : { ...S.cfg, [setting]: value };
          answerLevelUp(ctx.store, sug.id, true);
          box.replaceChildren(h('p.feedback.good', {}, `Done! Your next game uses the new setting. You can change it any time in Settings.`));
        } }, `${sug.label} ›`),
        h('button.btn', { type: 'button', onclick: () => { answerLevelUp(ctx.store, sug.id, false); box.replaceChildren(h('p.small.muted', {}, 'Of course. I\'ll ask again in a few games.')); } }, 'Not yet')));
    return box;
  }
  function showGameEnd() {
    if (document.querySelector('.modal-back.in')) return;
    S.finished = true;
    { const m = earnMilestone(ctx.store, 'game'); if (m) stampMilestone(m); }
    clearSavedGame();
    const st = game.state;
    const ranking = st.final?.ranking || [0, 1, 2, 3].sort((a, b) => st.scores[b] - st.scores[a]);
    const placement = ranking.indexOf(HUMAN) + 1;
    if (!S.trainingUsed && !S.rankResult) {
      S.rankResult = applyGameResult(ctx.store.load(), { placement, difficulty: S.cfg.diffs, length: S.cfg.length, score: st.scores[HUMAN] });
      ctx.store.save(S.rankResult.profile);
    }
    let rankBox;
    if (S.trainingUsed) {
      rankBox = h('p.feedback.bad', {}, 'This game used training help (showing all tiles, taking back a discard or replaying a deal), so it doesn\'t count towards your rank.');
    } else {
      const res = S.rankResult;
      const d = res.change.delta;
      rankBox = h('div.card', {},
        h('div.prof-head', {}, h('span.rank-badge', { class: res.change.after.index < 10 ? 'kyu' : '' }, rankName(res.change.after.index).split(' ')[0]),
          h('div', {}, h('div', { style: { fontWeight: 750, fontSize: '1.15rem' } }, rankName(res.change.after.index, { long: true })),
            h('div.muted', {}, `${d >= 0 ? '+' : ''}${d} rank points${res.promoted ? ' — promoted!' : res.demoted ? ' — dropped a rank' : ` (now ${res.change.after.points})`}`),
            res.promoted ? h('div.chip.jade', {}, res.change.after.index >= 10 ? 'Promoted! 昇段' : 'Promoted! 昇級') : res.demoted ? h('div.chip.red', {}, 'Dropped a rank') : null)));
    }
    const body = h('div', {},
      meiSays(placement === 1 ? 'First place! I knew you had it in you. 恭喜!' : placement === 2 ? 'Second place — a very good game!' : placement === 3 ? 'Third place. Every game teaches you something new.' : 'Fourth this time — but you learned a lot. Shall we play again?', { pose: placement <= 2 ? 'cheer' : 'tea', size: 84, compact: true }),
      h('table.history', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Place'), h('th', {}, 'Player'), h('th', {}, 'Score'))),
        h('tbody', {}, ranking.map((q, i) => h('tr', { style: q === HUMAN ? { fontWeight: 750 } : {} }, h('td', {}, ['1st', '2nd', '3rd', '4th'][i]), h('td', {}, `${st.players[q].name}${q === HUMAN && st.players[q].name !== 'You' ? ' (you)' : ''}`), h('td', {}, String(st.scores[q])))))),
      rankBox);
    if (!S.trainingUsed) { const lu = levelUpEl(); if (lu) body.append(lu); }
    if (!G) {
      const tips = gameTips(S.moments || [], S.game || { hands: 0, won: 0, dealtIn: 0 });
      body.append(h('div.he-review.game-tips', {}, h('h3', { html: 'What to work on <span class="zh">學</span>' }),
        h('ul', {}, tips.map((t) => h('li', {}, h('span', { html: richText(t.text, { tileSize: 20 }) }), ' ', h('a', { href: t.href }, `${t.label} ›`))))));
      speak(`What to work on. ${tips.map((t) => t.text).join(' ')}`);
    }
    modal(body, { title: 'Game over', wide: true, closeLabel: null, persistent: true, actions: [
      { label: 'Play again', primary: true, onClick: () => { newGame(S.cfg, ctx).then(() => ctx.navigate('#/play')); } },
      { label: 'Profile & rank', onClick: () => ctx.navigate('#/profile') },
      { label: 'Home', onClick: () => ctx.navigate('#/') }] });
  }

  const onResize = () => draw();
  window.addEventListener('resize', onResize);
  processEvents();
  draw();
  pump();
  if (game.state.phase === 'claim' && game.legalActions(HUMAN).length) showClaim();

  return () => { alive = false; window.removeEventListener('resize', onResize); document.querySelectorAll('.modal-back').forEach((m) => m.remove()); };
}

export async function render(main, params, ctx) {
  if (params[0] === 'script') {
    if (!session?.guide || session.guide.script.id !== params[1] || session.finished) await newGuidedGame(params[1], params[2] || '', ctx);
    return renderTable(main, ctx);
  }
  if (session?.guide) session = null; // leaving a guided game for normal play
  if (params[0] === 'new') { session = null; clearSavedGame(); }
  if (!session) { const saved = loadSavedGame(); if (saved) await resumeGame(saved); }
  // "Play your first real game": straight to an easy table at 1 faan, with Master Kong coaching (no setup screen).
  // A game already in progress is never thrown away; it simply carries on.
  if (params[0] === 'first' && (!session || session.finished)) {
    ctx.store.update((p) => { Object.assign(p.settings, { difficulty: 'easy', difficulties: ['easy', 'easy', 'easy'], length: 'east', minFaan: 1, showAll: false }); return p; });
    await newGame({ diffs: ['easy', 'easy', 'easy'], length: 'east', minFaan: 1, showAll: false }, ctx);
    history.replaceState(null, '', '#/play');
  }
  if (session && !session.finished && params[0] !== 'setup') return renderTable(main, ctx);
  renderSetup(main, ctx);
  return () => {};
}

/** Watch mode (src/watch): show this table for a game it brings along, with a throwaway profile in ctx.store. */
export function renderWatchTable(main, ctx, game) { session = game; return renderTable(main, ctx); }

// test hook (used by screenshots / Playwright checks only)
export const _debug = { get session() { return session; } };
