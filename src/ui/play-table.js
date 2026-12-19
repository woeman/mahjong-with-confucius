// Pure-ish rendering of the play table from game.view(human) (+ game.state in "show all" mode).
// Returns HTML strings; the controller in screens/play.js wires events by delegation.
import { tileSVG } from './tiles-svg.js';
import { playerPortrait } from './teacher.js';
const MODELS = [null, 'laozi', 'zhuangzi', 'buddha'];
import { esc } from './dom.js';
import { describe, nameOf, sortTiles } from '../engine/tiles.js';

export const WIND_ZH = { wE: '東', wS: '南', wW: '西', wN: '北' };
export const WIND_EN = { wE: 'East', wS: 'South', wW: 'West', wN: 'North' };
export const POS = ['bottom', 'right', 'top', 'left']; // relative position of player (p - me) % 4

let bigTiles = false;
/** Settings → "Bigger tiles": larger hand, discards and sets for easier reading and tapping. */
export function setBigTiles(on) { bigTiles = !!on; }

export function sizes() {
  const W = window.innerWidth, H = window.innerHeight;
  const phone = W < 760;
  if (phone && bigTiles) {
    // three rows of five: about 40% larger tiles than the usual two rows of seven
    const avail = W - 50;
    return { phone, twoRows: true, rows: 3, hand: Math.min(70, Math.floor((avail - 4 * 4) / 5)), meld: 30, pond: Math.max(24, Math.min(30, Math.floor((W - 40) / 13))), oppMeld: 20, back: 15, center: 'small' };
  }
  if (phone) {
    const avail = W - 50;
    const one = Math.floor((avail - 13 * 3) / 14);
    const two = Math.min(54, Math.floor((avail - 6 * 4) / 7));
    const twoRows = one < 38;
    return { phone, twoRows, hand: twoRows ? two : Math.min(54, one), meld: 25, pond: Math.max(19, Math.min(24, Math.floor((W - 40) / 16))), oppMeld: 17, back: 13, center: 'small' };
  }
  const tableW = Math.min(W, 1400);
  let hand = Math.max(44, Math.min(66, Math.floor((tableW - 420) / 15.5), Math.floor((H - 520) / 1.5)));
  if (bigTiles) {
    // desktop: up to a third larger, in two rows if one row no longer fits
    const big = Math.min(84, Math.round(hand * 1.3));
    const fitsOne = big * 15 + 14 * 4 < tableW - 80;
    return { phone, twoRows: !fitsOne, rows: fitsOne ? 1 : 2, hand: big, meld: Math.round(big * 0.6), pond: Math.max(34, Math.min(44, Math.floor((H - 380) / 10))), oppMeld: 30, back: 24, center: 'big' };
  }
  return { phone, twoRows: false, hand, meld: Math.round(hand * 0.62), pond: Math.max(28, Math.min(36, Math.floor((H - 380) / 12))), oppMeld: 26, back: 22, center: 'big' };
}

const t = (kind, size, o = {}) => `<span class="tile${o.cls ? ' ' + o.cls : ''}" data-kind="${kind || ''}"${o.id != null ? ` data-id="${o.id}"` : ''}>${tileSVG(kind, { size, ...o })}</span>`;

export function meldHTML(m, size, { label = false } = {}) {
  const ids = m.tiles || [];
  const claimedIdx = m.claimedTileId != null ? ids.indexOf(m.claimedTileId) : -1;
  const tiles = m.kinds.map((k, i) => {
    const faceDown = m.type === 'kong' && m.concealed && (i === 0 || i === 3);
    if (i === claimedIdx && !m.concealed) return t(k, Math.round(size * 1.33), { rotated: true, cls: 'claimed', depth: 'flat' });
    return t(k, size, { faceDown, depth: 'flat' });
  }).join('');
  const what = m.type === 'kong' ? (m.concealed ? 'concealed kong' : 'kong') : m.type;
  return `<span class="meld ${m.concealed ? 'concealed' : ''}" title="${esc(what)}">${tiles}${label ? `<span class="meld-tag">${esc(what)}</span>` : ''}</span>`;
}

export function bonusHTML(bonus, size, seat) {
  if (!bonus.length) return '';
  return `<span class="bonus-row" title="Flowers and seasons">${bonus.map((b) => {
    const own = describe(b.kind).info.seat === seat;
    return t(b.kind, size, { depth: 'flat', cls: own ? 'own-bonus' : '' });
  }).join('')}</span>`;
}

function seatBadge(pl, active) {
  return `<span class="wind-badge${active ? ' active' : ''}" title="${WIND_EN[pl.seatWind]} seat">${WIND_ZH[pl.seatWind]}</span>`;
}

/** One opponent panel. */
export function oppHTML(view, p, sz, { showAll, state, thinking, face }) {
  const pl = view.players[p];
  const pos = POS[(p - view.me + 4) % 4];
  const active = (view.phase === 'turn' && view.turn === p);
  let hand;
  if (showAll && state) {
    hand = `<div class="opp-hand open">${sortTiles(state.hands[p]).map((x) => t(x.kind, sz.phone ? 15 : sz.back + 2, { depth: 'flat', labels: false })).join('')}</div>`;
  } else if (sz.phone) {
    hand = `<div class="opp-hand count">${tileSVG(null, { size: 14, faceDown: true, depth: 'flat' })}<span>×${pl.handCount}</span></div>`;
  } else {
    hand = `<div class="opp-hand">${Array.from({ length: pl.handCount }, () => tileSVG(null, { size: sz.back, faceDown: true, depth: 'flat' })).join('')}</div>`;
  }
  const melds = pl.melds.map((m) => meldHTML(m, sz.oppMeld)).join('');
  return `<section class="opp pos-${pos}${active ? ' is-turn' : ''}" data-p="${p}" aria-label="${esc(pl.name)}, ${WIND_EN[pl.seatWind]} seat">
<div class="opp-head">${face !== undefined ? face : MODELS[p] ? playerPortrait(MODELS[p], { size: sz.phone ? 36 : 44, alt: esc(pl.name) }) : ''}${seatBadge(pl, active)}<span class="opp-name">${esc(sz.phone ? pl.name.replace(/^The /, '') : pl.name)}</span>${pl.isDealer ? '<span class="dealer" title="Dealer">莊</span>' : ''}<span class="opp-score">${pl.score}</span></div>
${hand}
<div class="opp-melds">${melds}${bonusHTML(pl.bonus, sz.oppMeld - 2, pl.seat)}</div>
${thinking ? '<div class="thinking"><i></i><i></i><i></i></div>' : ''}
</section>`;
}

/** The discard pond: four zones around a centre plaque. */
export function pondHTML(view, sz, { lastId, animId, showAll, state }) {
  const zone = (p) => {
    const pl = view.players[p];
    const pos = POS[(p - view.me + 4) % 4];
    const tiles = pl.discards.map((d) => t(d.kind, sz.pond, { depth: 'flat', id: d.id, cls: [d.id === lastId ? 'last' : '', d.id === animId ? `anim-in from-${pos}` : ''].join(' ').trim(), labels: sz.pond >= 26 ? undefined : false })).join('');
    return `<div class="zone zone-${pos}" data-p="${p}"><span class="zone-wind" title="${esc(p === view.me ? 'Your' : `${pl.name}'s`)} discards">${WIND_ZH[pl.seatWind]}<small>${esc(p === view.me ? 'You' : pl.name.replace(/^The /, ''))}</small></span>${tiles}</div>`;
  };
  const wallPeek = showAll && state ? `<div class="wall-peek" title="Next tiles in the wall">${state.wall.slice(0, sz.phone ? 6 : 10).map((x) => t(x.kind, sz.phone ? 15 : 22, { depth: 'flat', labels: false })).join('')}</div>` : '';
  const centre = `<div class="pond-centre" data-ui="windIndicator">
<div class="round-seal" title="Prevailing wind: ${WIND_EN[view.roundWind]}">${WIND_ZH[view.roundWind]}</div>
<div class="round-txt">${WIND_EN[view.roundWind]} round<br><span>Hand ${view.handNumber}</span></div>
<div class="wall-count" data-ui="wall" title="Tiles left in the wall"><b>${view.wallCount}</b> left</div>${wallPeek}</div>`;
  return `<section class="pond" data-ui="discardPool">${[2, 3, 1, 0].map((r) => zone((view.me + r) % 4)).join('')}${centre}</section>`;
}

/** My own area: melds/bonus + hand. */
export function meHTML(view, sz, { selectedId, drawnAnim, hintId, legalKongIds = [] }) {
  const me = view.players[view.me];
  const drawnId = view.drawn?.id;
  const rest = view.hand.filter((x) => x.id !== drawnId);
  const handTiles = (list) => list.map((x) => `<button type="button" class="tile hand-tile${x.id === selectedId ? ' sel' : ''}${x.id === hintId ? ' hint' : ''}${x.id === drawnAnim ? ' anim-draw' : ''}${legalKongIds.includes(x.id) ? ' kongable' : ''}" data-id="${x.id}" data-kind="${x.kind}" aria-label="${esc(nameOf(x.kind))}${x.id === drawnId ? ' (just drawn)' : ''}" aria-pressed="${x.id === selectedId}">${tileSVG(x.kind, { size: sz.hand })}</button>`).join('');
  let handRows;
  const drawnHTML = view.drawn ? `<span class="drawn-gap"></span>${handTiles([view.hand.find((x) => x.id === drawnId)])}` : '';
  if (sz.twoRows) {
    const all = rest;
    const rows = sz.rows || 2;
    const per = Math.ceil((all.length + (view.drawn ? 1 : 0)) / rows);
    const parts = Array.from({ length: rows }, (_, r) => all.slice(r * per, (r + 1) * per));
    handRows = parts.map((p, r) => `<div class="hand-row">${handTiles(p)}${r === rows - 1 ? drawnHTML : ''}</div>`).join('');
  } else handRows = `<div class="hand-row">${handTiles(rest)}${drawnHTML}</div>`;
  const active = view.phase === 'turn' && view.turn === view.me;
  return `<section class="me${active ? ' is-turn' : ''}" data-p="${view.me}">
<div class="me-info">${seatBadge(me, active)}<span class="opp-name">You</span>${me.isDealer ? '<span class="dealer" title="Dealer">莊</span>' : ''}<span class="opp-score" data-ui="scoreboard">${me.score}</span>
<span class="me-melds" data-ui="meldArea">${me.melds.map((m) => meldHTML(m, sz.meld)).join('')}</span><span data-ui="bonusArea">${bonusHTML(me.bonus, sz.meld - 2, me.seat)}</span></div>
<div class="hand${sz.twoRows ? ' two' : ''}" data-ui="hand">${handRows}</div>
</section>`;
}
