// Watch mode, "Quick hands": the game's real play screen, laid out large over the garden, with every move made by
// tapping its own tiles and buttons. The game's AI chooses; a profile in memory stands in for the player's.
import { createStore } from '../profile/store.js';
import { setTileDefaults } from '../ui/tiles-svg.js';
import { setSound } from '../ui/sound.js';
import { setVoiceEnabled } from '../ui/voice.js';
import { renderWatchTable } from '../ui/screens/play.js';
import * as engine from '../engine/index.js';
import * as ai from '../ai/index.js';

const CSS = `
.w-play{position:fixed;inset:0;z-index:5;padding:0!important;margin:0!important;max-width:none!important;min-height:0!important;background:none!important;opacity:1;transition:opacity .6s}
.w-play.off{opacity:0}
.w-play .table-wrap,.w-play .table{position:static!important;background:none!important;border:0!important;box-shadow:none!important;padding:0!important;min-height:0!important}
.w-play .table::before,.w-play .table::after,.w-play .table-wrap::before,.w-play .table-wrap::after{display:none!important}
.w-play .play-bar,.w-play .ticker,.w-play .actions,.w-play .meter,.w-play .thinking,.w-play .claim-explain,.w-play .claim-foot,.w-play .opp-score,.w-play .me-info .opp-score,.w-play .confetti,.ms-stamp,#toasts,.w-play .guide-banner{display:none!important}
.w-play .pond{position:fixed;left:50%;bottom:21.5vh;transform:translateX(-50%);width:auto!important;min-width:0!important;padding:1.1vh 1.2vw!important;border-radius:1.6vw;background:linear-gradient(180deg,rgba(18,62,46,.50),rgba(8,34,25,.66))!important;border:1px solid rgba(233,207,142,.42)!important;box-shadow:0 1.6vh 5vh rgba(0,0,0,.45),inset 0 0 6vh rgba(0,0,0,.25)!important;--pt:2.6vw!important}
.w-play .zone{background:none!important;min-height:0!important;gap:.16vw!important;padding:.2vw!important}
.w-play .zone .tile svg{width:2.6vw;height:auto}
.w-play .zone-top,.w-play .zone-bottom{width:calc(2.76vw * 9 + .5vw)!important;min-height:3.8vw!important}
.w-play .zone-left,.w-play .zone-right{width:calc(2.76vw * 5 + .5vw)!important}
.w-play .zone-wind{opacity:.28;font-size:1.3vw}.w-play .zone-wind small{display:none}
.w-play .zone .tile.last svg{outline:none!important;filter:drop-shadow(0 0 .7vw rgba(255,208,96,.95)) drop-shadow(0 0 .2vw #ffd467)}
.w-play .pond-centre{gap:.7vw;padding:.2vw;font-size:.95vw}.w-play .pond-centre .round-txt{display:none}
.w-play .opp{position:fixed!important;z-index:6;background:linear-gradient(180deg,rgba(18,62,46,.46),rgba(8,34,25,.6))!important;border:1px solid rgba(233,207,142,.32)!important;border-radius:1.1vw!important;padding:.7vh .7vw!important;width:auto!important;min-width:0!important}
.w-play .opp.is-turn{border-color:#f2c94c!important;box-shadow:0 0 0 .12vw rgba(242,201,76,.5),0 0 2vw rgba(242,201,76,.4)!important}
.w-play .opp.pos-top{left:57.5vw;top:3.4vh;max-width:19vw}.w-play .opp.pos-left{left:1.6vw;bottom:30vh;max-width:20.5vw}.w-play .opp.pos-right{right:1.6vw;bottom:30vh;max-width:20.5vw}
.w-play .opp-name{font-size:1.15vw;font-family:var(--font-display)}.w-play .opp-head img{width:2.7vw!important;height:2.7vw!important}
.w-play .opp-hand svg{width:1.28vw;height:auto}.w-play .opp-melds .tile svg{width:1.75vw;height:auto}.w-play .opp-melds .tile.claimed svg{width:2.35vw}
.w-play .me{position:fixed;left:0;right:0;bottom:1.4vh;background:none!important;border:0!important;box-shadow:none!important;padding:0!important;display:block!important}
.w-play .me-info{position:absolute;left:2vw;bottom:2vh;max-width:24vw;flex-wrap:wrap;gap:.4vw}.w-play .me-info .opp-name,.w-play .me-info .wind-badge,.w-play .me-info .dealer,.w-play .me-info>span:first-child:not(.me-melds):not(.bonus-row){display:none!important}
.w-play .me-melds{position:static}.w-play .me-info .tile svg{width:2.4vw;height:auto}.w-play .me-info .tile.claimed svg{width:3.2vw}
.w-play .hand{padding:0!important}.w-play .hand-row{gap:.22vw}
.w-play .hand-tile svg{width:4.7vw;height:auto;filter:drop-shadow(0 .7vh .8vh rgba(0,0,0,.5))}
.w-play .hand-tile.sel{transform:translateY(-2.6vh)}.w-play .hand-tile.sel::before{border-color:transparent!important;box-shadow:none!important}
.w-play .hand-tile.sel svg{filter:drop-shadow(0 0 .8vw rgba(255,208,96,.9)) drop-shadow(0 1.4vh 1.2vh rgba(0,0,0,.45))}
.w-play .hand-tile.hover{transform:translateY(-1.1vh)}
.w-play .claim-panel{position:fixed!important;left:50%;top:auto!important;bottom:26vh!important;transform:translateX(-50%);width:auto!important;min-width:30vw;z-index:20;font-size:1.05vw;border-radius:1.4vw}
.w-play .claim-panel .press{scale:.94;filter:brightness(1.18);transition:.15s}
.w-play .call-flash{z-index:30}
.modal-back{background:rgba(12,8,4,.34)!important}.modal-back .modal{font-size:1.12vw;width:min(56vw,1100px)!important;max-width:none!important;max-height:92vh!important;overflow:hidden!important}
.modal-back .modal-title{font-size:2.3vw!important}
.modal-back .modal-actions,.modal-back .he-review,.modal-back .retry-note,.modal-back details,.modal-back .history,.modal-back .he-summary,.modal-back .small.muted,.modal-back .bubble,.modal-back .hand-end>.mei-says{display:none!important}
.modal-back .he-hand .tile svg{width:3.05vw;height:auto}
.modal-back .bill .ex{display:none!important}.modal-back .bill td{font-size:1.22em;padding:.28em .2em}
@media (max-height:500px) and (min-aspect-ratio:1/1){.modal-back .modal{padding:8px 14px!important}.modal-back .bill td{font-size:1em;padding:.12em .2em}.modal-back .he-hand{margin:2px 0!important;padding:5px!important}.modal-back .he-hand .tile svg{width:2.6vw}.modal-back .modal-title{margin:0 0 2px!important}}
@media (max-aspect-ratio:1/1){
.w-play .hand-row{gap:.8vw}.w-play .hand-tile svg{width:12.3vw}.w-play .me{bottom:2.5vh}
.w-play .me-info{left:3vw;bottom:21.5vh;max-width:94vw}.w-play .me-info .tile svg{width:5.4vw}.w-play .me-info .tile.claimed svg{width:7.2vw}
.w-play .pond{bottom:27vh;border-radius:4vw;padding:1vh 1vw!important}.w-play .zone .tile svg{width:4.7vw}
.w-play .zone-top,.w-play .zone-bottom{width:calc(5vw * 8 + 1vw)!important;min-height:7vw!important}.w-play .zone-left,.w-play .zone-right{width:calc(5vw * 4 + 1vw)!important}
.w-play .pond-centre{font-size:3vw}.w-play .zone-wind{font-size:4vw}
.w-play .opp{padding:.5vh 1.6vw!important;border-radius:2.4vw!important}.w-play .opp.pos-top{left:50%;transform:translateX(-50%);top:2vh;max-width:60vw}.w-play .opp.pos-left{left:2vw;bottom:59vh;max-width:46vw}.w-play .opp.pos-right{right:2vw;bottom:59vh;max-width:46vw}
.w-play .opp-name{font-size:3.4vw}.w-play .opp-head img{width:8vw!important;height:8vw!important}.w-play .opp-hand svg{width:3.4vw}.w-play .opp-melds .tile svg{width:4vw}.w-play .opp-melds .tile.claimed svg{width:5.3vw}
.w-play .claim-panel{font-size:3.6vw;width:90vw!important;bottom:26vh!important}
.modal-back .modal{font-size:3.6vw;width:94vw!important}.modal-back .modal-title{font-size:6vw!important}.modal-back .he-hand .tile svg{width:6.2vw}
}
`;

export async function quickHand(S, K, { seed, pace = 1, level = 'hard' }) {
  const { wait } = S;
  if (!document.getElementById('w-quick-css')) { const st = document.createElement('style'); st.id = 'w-quick-css'; st.textContent = CSS; document.head.append(st); }
  const mem = new Map(), store = createStore({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) });
  store.update((p) => { p.name = 'Confucius'; Object.assign(p.settings, { coach: 'off', buzz: false, sound: false, voice: false, aiDelay: Math.round(720 * pace), animSpeed: 'normal', minFaan: 1 }); return p; });
  setSound(false); setVoiceEnabled(false); setTileDefaults({ labels: false });
  const quiet = new Proxy({}, { get: () => () => {} });
  const players = ['Confucius', 'Laozi', 'Zhuangzi', 'The Buddha'].map((name, i) => ({ name, kind: i ? 'ai' : 'human' }));
  const bots = [0, 1, 2, 3].map((i) => ai.createAI(level, { seed: seed + i + 1 }));
  const game = engine.createGame({ rules: engine.HK_RULES, seed, players, options: { minFaan: 1, length: 'east' } });
  const session = { watch: true, game, engine, ai: { ...ai, reviewMove: () => null }, bots, cfg: { diffs: [level, level, level], length: 'east', minFaan: 1 }, seed, players, actions: [], seq: 0, log: [], finished: false, showAll: false, trainingUsed: true, statsDoneFor: 0, hold: () => wait(0) };
  document.getElementById('w-quick')?.remove();
  const main = document.createElement('main'); main.id = 'w-quick'; document.body.append(main);
  const close = renderWatchTable(main, { store, navigate() {}, applySettings() {}, sound: quiet, setBar() {}, hideBar() {} }, session);
  main.classList.add('w-play', 'off'); requestAnimationFrame(() => main.classList.remove('off'));
  // the 3D table behind follows the same game, tile for tile
  S.tiles.newWall(seed); S.tiles.calm(); S.tiles.show(true); S.tiles.settle(S.tiles.layout(game.state), { dur: 0 });
  let dirty = false; S.tick = () => { if (dirty) { dirty = false; S.tiles.settle(S.tiles.layout(game.state, { show: game.state.result?.winner ?? -1 })); S.point(game.state.turn); } };
  const off = game.on((e) => {
    dirty = true; // the sages behind the table answer what happens on it
    if (e.type === 'claim' && e.player) S.figs[e.player].play('point', 0.4);
    if (e.type === 'win') { S.petals(); S.figs.forEach((f, p) => p && f.play(p === e.player ? 'cheer' : p === e.from ? 'hit' : 'bow', 0.4)); }
    if (e.type === 'discard') for (let q = 1; q < 4; q++) S.gaze(q, S.V(0, S.TOP, 0), 1.4);
  });
  const tile = (id) => main.querySelector(`.hand-tile[data-id="${id}"]`);
  let turns = 0;
  await wait(1.4);
  while (!['handEnd', 'gameEnd'].includes(game.state.phase)) {
    const legal = game.legalActions(0), phase = game.state.phase;
    if (!legal.length || (phase === 'turn' && game.state.turn !== 0)) { await wait(0.06); continue; }
    if (phase === 'claim' && !main.querySelector('.claim-panel:not(.hidden) .claim-btns')) { await wait(0.05); continue; }
    const view = game.view(0), a = bots[0].chooseAction(view, legal, game.rules), ranked = bots[0].lastDecision?.ranked || [];
    if (phase === 'claim') {
      await wait((a.type === 'pass' ? 0.75 : 1.15) * pace);
      const btns = [...main.querySelectorAll('.claim-btns .btn')], b = btns[legal.indexOf(a)]; if (!b) throw new Error('no claim button');
      b.classList.add('press'); await wait(0.26); b.click(); await wait(a.type === 'pass' ? 0.1 : 0.8); continue;
    }
    turns++; await wait(0.55 * pace);
    if (a.type !== 'discard') { const b = main.querySelector(`[data-ui="${a.type === 'win' ? 'winButton' : 'kongButton'}"]`); await wait(0.5); b.click(); await wait(0.8); continue; }
    const alts = []; for (const r of ranked) if (r.action.type === 'discard' && r.action.kind !== a.kind && !alts.some((x) => x.kind === r.action.kind)) alts.push(r.action);
    for (const x of alts.slice(0, turns < 5 ? 2 : turns % 3 ? 0 : 1).reverse()) { const el = tile(x.tileId); el?.classList.add('hover'); await wait(0.24 * pace); el?.classList.remove('hover'); await wait(0.06); }
    if (turns % 4 === 2 && alts[0]) { tile(alts[0].tileId)?.click(); await wait(0.62 * pace); } // picks one up, thinks better of it
    tile(a.tileId).click(); await wait(0.42 * pace); tile(a.tileId).click(); await wait(0.12);
  }
  await wait(6.5); // the game's own result card: the open hand and its faan, one line at a time
  main.classList.add('off'); document.querySelectorAll('.modal-back').forEach((m) => { m.style.transition = 'opacity .6s'; m.style.opacity = 0; }); await wait(0.7);
  off(); S.tick = null; close?.(); main.remove();
}
