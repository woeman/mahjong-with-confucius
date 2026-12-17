// Scoring helper (#/scoring): build any hand and see validity, split, faan items and payments
// via the engine's analyseHand. Reference (#/scoring/reference): every scoring item with an example.
import { h, esc, richText } from '../dom.js';
import { tileSVG, tileEl } from '../tiles-svg.js';
import { meiSays } from '../teacher.js';
import { loadEngine } from '../engine.js';
import { billEl } from './learn.js';
import { PLAY_KINDS, BONUS_KINDS, SUITS, WINDS, DRAGONS, parseKinds, sortKinds, isSuited, rankOf, offset, nameOf, describe, compareKinds } from '../../engine/tiles.js';
import { showMeaning } from '../meaning.js';
import { lessonArtSVG, plumBranchSVG, sealSVG, inkMountainsSVG } from '../decor.js';

const WZ = { wE: '東', wS: '南', wW: '西', wN: '北' };
const WE = { wE: 'East', wS: 'South', wW: 'West', wN: 'North' };

// builder state survives navigation within a session
const B = {
  concealed: [], melds: [], bonus: [], winIdx: -1, sel: -1, mode: 'concealed',
  flags: { selfDrawn: false, lastTile: false, kongReplacement: false, robbingKong: false, heavenly: false, earthly: false },
  seatWind: 'wE', roundWind: 'wE', minFaan: 3,
};

const MODES = [
  ['concealed', 'Hand tiles'], ['pung', 'Exposed pung'], ['chow', 'Exposed chow'], ['kong', 'Exposed kong'], ['ckong', 'Concealed kong'], ['bonus', 'Flowers'],
];

function countOf(kind) {
  return B.concealed.filter((k) => k === kind).length + B.melds.reduce((a, m) => a + m.kinds.filter((k) => k === kind).length, 0) + B.bonus.filter((k) => k === kind).length;
}

function canAdd(kind) {
  const left = (BONUS_KINDS.includes(kind) ? 1 : 4) - countOf(kind);
  switch (B.mode) {
    case 'concealed': return !BONUS_KINDS.includes(kind) && left >= 1;
    case 'pung': return !BONUS_KINDS.includes(kind) && left >= 3;
    case 'kong': case 'ckong': return !BONUS_KINDS.includes(kind) && left >= 4;
    case 'chow': return isSuited(kind) && rankOf(kind) <= 7 && [0, 1, 2].every((d) => countOf(offset(kind, d)) < 4);
    case 'bonus': return BONUS_KINDS.includes(kind) && left >= 1;
  }
  return false;
}

function add(kind) {
  if (!canAdd(kind)) return;
  switch (B.mode) {
    case 'concealed': B.concealed.push(kind); B.winIdx = B.concealed.length - 1; break;
    case 'pung': B.melds.push({ type: 'pung', kinds: [kind, kind, kind], concealed: false }); break;
    case 'kong': B.melds.push({ type: 'kong', kinds: [kind, kind, kind, kind], concealed: false }); break;
    case 'ckong': B.melds.push({ type: 'kong', kinds: [kind, kind, kind, kind], concealed: true }); break;
    case 'chow': B.melds.push({ type: 'chow', kinds: [kind, offset(kind, 1), offset(kind, 2)], concealed: false }); break;
    case 'bonus': B.bonus.push(kind); break;
  }
}

function inputFromBuilder() {
  const winTile = B.concealed[B.winIdx] ?? B.concealed[B.concealed.length - 1];
  return {
    concealed: [...B.concealed], melds: B.melds.map((m) => ({ ...m })), bonus: [...B.bonus], winTile,
    seat: WINDS.indexOf(B.seatWind), seatWind: B.seatWind, roundWind: B.roundWind, ...B.flags,
  };
}

function loadExample(item) {
  const kinds = parseKinds(item.hand);
  const inp = item.exampleInput || item.input || {};
  B.melds = (inp.melds || []).map((m) => (typeof m === 'string' ? (() => { const k = parseKinds(m); return { type: k.length === 4 ? 'kong' : k[0] === k[1] ? 'pung' : 'chow', kinds: k, concealed: false }; })() : { ...m }));
  B.concealed = kinds.filter((k) => !BONUS_KINDS.includes(k));
  const wt = inp.winTile || B.concealed[B.concealed.length - 1];
  // put the winning tile last so it reads naturally
  const wi = B.concealed.lastIndexOf(wt);
  if (wi >= 0) { B.concealed.splice(wi, 1); B.concealed.push(wt); }
  B.winIdx = B.concealed.length - 1;
  B.bonus = [...(inp.bonus || []), ...kinds.filter((k) => BONUS_KINDS.includes(k))];
  B.seatWind = inp.seatWind || 'wE'; B.roundWind = inp.roundWind || 'wE';
  for (const f of Object.keys(B.flags)) B.flags[f] = !!inp[f];
  B.sel = -1;
}

function splitEl(dec, size) {
  if (!dec) return null;
  const groups = [];
  if (dec.shape === 'standard') {
    for (const m of dec.melds) groups.push({ kinds: m.kinds, cap: `${m.type}${m.fromHand === false ? (m.concealed ? ' (concealed)' : ' (exposed)') : ''}` });
    if (dec.pair) groups.push({ kinds: [dec.pair, dec.pair], cap: 'pair (eyes)' });
  } else if (dec.shape === 'sevenPairs' && dec.pairs) dec.pairs.forEach((p) => groups.push({ kinds: [p, p], cap: 'pair' }));
  else return h('p.muted', {}, dec.shape === 'thirteenOrphans' ? 'Thirteen orphans — a special hand that is not split into sets.' : '');
  return h('div.split', {}, groups.map((g) => h('div.sh-group', {}, h('span.meld', { html: g.kinds.map((k) => tileSVG(k, { size, depth: 'flat' })).join('') }), h('span.small.muted', {}, g.cap))));
}

// ------------------------------------------------------------- helper
async function renderHelper(main, ctx) {
  ctx.setBar({ title: 'Scoring helper', zh: '計番', back: '#/' });
  const E = await loadEngine();
  const narrow = window.innerWidth < 600;
  const palSize = narrow ? Math.floor((window.innerWidth - 60) / 9.6) : 44;

  const handBox = h('div.sh-hand');
  const selBar = h('div.btn-row');
  const pal = h('div.palette');
  const modeSeg = h('div.seg.mode-seg', { role: 'group', 'aria-label': 'What to add' });
  const flagsBox = h('div.flags');
  const windsBox = h('div.grid', { style: { gap: '.4rem' } });
  const result = h('div.card.result-card', { 'aria-live': 'polite' });
  const examples = h('select', { 'aria-label': 'Load an example hand' });

  function drawModes() {
    modeSeg.replaceChildren(...MODES.map(([id, label]) => h('button', { type: 'button', 'aria-pressed': String(B.mode === id), onclick: () => { B.mode = id; drawAll(); } }, label)));
  }
  function drawPalette() {
    const rows = [
      ['Characters 萬', SUITS[0]], ['Dots 筒', SUITS[1]], ['Bamboo 索', SUITS[2]],
    ].map(([lab, s]) => [lab, [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `${s}${n}`)]);
    rows.push(['Winds & dragons 字', [...WINDS, ...DRAGONS]]);
    if (B.mode === 'bonus') rows.splice(0, rows.length, ['Flowers 花 & seasons 季', BONUS_KINDS]);
    pal.replaceChildren(...rows.flatMap(([lab, kinds]) => [h('div.pal-label', { html: lab.replace(/([一-鿿]+)/, '<span class="zh">$1</span>') }),
      h('div.pal-row', {}, kinds.map((k) => {
        const b = tileEl(k, { size: palSize, button: true });
        b.disabled = !canAdd(k);
        b.addEventListener('click', () => { add(k); ctx.sound.tap(); drawAll(); });
        return b;
      }))]));
  }
  function drawHand() {
    const s = narrow ? Math.floor((window.innerWidth - 70) / 8) : 46;
    const conc = B.concealed.map((k, i) => {
      const b = tileEl(k, { size: s, button: true, highlighted: i === B.winIdx });
      if (i === B.sel) b.classList.add('sel');
      b.addEventListener('click', () => { B.sel = B.sel === i ? -1 : i; drawHand(); });
      return b;
    });
    const melds = B.melds.map((m, i) => h('button.sh-group', { type: 'button', style: { background: 'none', border: 0, padding: 0, cursor: 'pointer' }, title: 'Tap to remove this set', onclick: () => { B.melds.splice(i, 1); drawAll(); } },
      h('span.meld', { class: m.concealed ? 'concealed' : '', html: m.kinds.map((k, j) => tileSVG(k, { size: Math.round(s * 0.8), depth: 'flat', faceDown: m.type === 'kong' && m.concealed && (j === 0 || j === 3) })).join('') }),
      h('span.meld-tag', {}, `${m.concealed ? 'concealed ' : 'exposed '}${m.type} ✕`)));
    const bonus = B.bonus.length ? h('button.sh-group', { type: 'button', style: { background: 'none', border: 0, padding: 0, cursor: 'pointer' }, onclick: () => { B.bonus.pop(); drawAll(); } },
      h('span.meld', { html: B.bonus.map((k) => tileSVG(k, { size: Math.round(s * 0.7), depth: 'flat' })).join('') }), h('span.meld-tag', {}, 'flowers ✕')) : null;
    const total = B.concealed.length + B.melds.length * 3;
    handBox.replaceChildren(...(conc.length || melds.length || bonus ? [...conc, ...melds, bonus].filter(Boolean)
      : [h('span.empty', {}, 'Tap tiles below to build a hand. A winning hand has 14 tiles (4 sets + a pair); every kong adds one more.')]));
    selBar.replaceChildren(...[
      h('span.muted.small', {}, `${total} of 14 tiles${B.melds.some((m) => m.type === 'kong') ? ' (kongs count as 3)' : ''}`),
      h('span', { style: { flex: 1 } }),
      B.sel >= 0 ? h('button.btn.btn-small.btn-gold', { type: 'button', onclick: () => { B.winIdx = B.sel; B.sel = -1; drawAll(); } }, 'Make winning tile') : null,
      B.sel >= 0 ? h('button.btn.btn-small', { type: 'button', onclick: () => { B.concealed.splice(B.sel, 1); if (B.winIdx >= B.sel) B.winIdx = Math.max(-1, B.winIdx - 1); if (B.winIdx < 0) B.winIdx = B.concealed.length - 1; B.sel = -1; drawAll(); } }, 'Remove') : null,
      h('button.btn.btn-small', { type: 'button', onclick: () => { B.concealed.sort(compareKinds); const w = B.concealed[B.winIdx]; B.winIdx = B.concealed.lastIndexOf(w); drawAll(); } }, 'Sort'),
      h('button.btn.btn-small.btn-quiet', { type: 'button', onclick: () => { B.concealed = []; B.melds = []; B.bonus = []; B.winIdx = -1; B.sel = -1; drawAll(); } }, 'Clear')].filter(Boolean));
  }
  function drawFlags() {
    const sw = (key, label, tip) => {
      const i = h('input', { type: 'checkbox' }); i.checked = !!B.flags[key];
      i.onchange = () => { B.flags[key] = i.checked; if (key === 'kongReplacement' && i.checked) B.flags.selfDrawn = true; if (key === 'robbingKong' && i.checked) B.flags.selfDrawn = false; drawAll(); };
      return h('label.switch', { title: tip }, h('span', {}, label), i);
    };
    flagsBox.replaceChildren(
      sw('selfDrawn', 'Self-drawn 自摸', 'You drew the winning tile from the wall yourself'),
      sw('lastTile', 'Last tile of the wall', 'Won with the very last tile (or its discard)'),
      sw('kongReplacement', 'Kong replacement 槓上開花', 'Won on the replacement tile after a kong'),
      sw('robbingKong', 'Robbing a kong 搶槓', 'Won on a tile someone added to their pung'),
      sw('heavenly', 'Heavenly hand 天糊', 'Dealer wins on the very first deal'),
      sw('earthly', 'Earthly hand 地糊', 'Win on the dealer\'s very first discard'));
    const wseg = (get, set) => h('div.seg', {}, WINDS.map((w) => h('button', { type: 'button', 'aria-pressed': String(get() === w), onclick: () => { set(w); drawAll(); }, html: `<span class="zh">${WZ[w]}</span> ${WE[w]}` })));
    const mseg = h('div.seg', {}, [0, 1, 3].map((n) => h('button', { type: 'button', 'aria-pressed': String(B.minFaan === n), onclick: () => { B.minFaan = n; drawAll(); } }, String(n))));
    windsBox.replaceChildren(
      h('div.set-row', {}, h('div.lbl', { html: '<b>Your seat wind</b>' }), wseg(() => B.seatWind, (w) => { B.seatWind = w; })),
      h('div.set-row', {}, h('div.lbl', { html: '<b>Round (prevailing) wind</b>' }), wseg(() => B.roundWind, (w) => { B.roundWind = w; })),
      h('div.set-row', {}, h('div.lbl', { html: '<b>Table minimum</b><span>faan needed to win</span>' }), mseg));
  }
  function drawResult() {
    result.replaceChildren();
    if (!B.concealed.length && !B.melds.length) {
      result.append(meiSays('Build a hand on the left (or pick an example) and I\'ll count it for you, item by item.', { pose: 'tea', size: 80, compact: true }),
        h('div.sh-empty', { html: `${lessonArtSVG(9, 120)}<p>Tap tiles to build a hand, or choose <b>Load an example hand</b> to see one counted.</p>` }));
      return;
    }
    const rules = E.HK_RULES.withOptions({ minFaan: B.minFaan });
    let a;
    try { a = E.analyseHand(inputFromBuilder(), rules); } catch (e) { result.append(h('p', {}, `Could not analyse: ${e.message}`)); return; }
    if (!a.valid) {
      result.append(h('div.verdict.no', {}, 'Not a winning hand (yet)'), h('p', { html: richText(a.reason || '') }));
      if (a.waits?.length) result.append(h('p', {}, h('b', {}, 'Waiting for: '), h('span.tile-row', { html: a.waits.map((k) => tileSVG(k, { size: 34, depth: 'flat' })).join('') })));
      return;
    }
    const sc = a.score;
    result.append(
      h('div.sh-verdict', {},
        h('div.sh-seal', { html: sealSVG(sc.limit ? '滿' : String(sc.faan), 64), title: sc.limit ? 'Limit hand' : `${sc.faan} faan` }),
        h('div.verdict', { class: sc.meetsMinimum ? 'ok' : 'no' }, sc.meetsMinimum ? `Winning hand · ${sc.faan} faan${sc.limit ? ' (limit!)' : ''}` : `Complete, but only ${sc.faan} faan — needs ${B.minFaan}`)),
      h('h3', { style: { marginTop: '.6rem' } }, 'How it splits'),
      splitEl(sc.decomposition, narrow ? 24 : 30),
      h('h3', {}, 'Faan items'),
      billEl(sc.items, sc.faan),
      sc.rawFaan > sc.faan ? h('p.small.muted', {}, `${sc.rawFaan} faan before the ${rules.options.maxFaan}-faan cap.`) : null,
      h('h3', { style: { marginTop: '.8rem' } }, 'Payment'),
      h('p', {}, `${sc.faan} faan = ${sc.basePoints} base points. ${B.flags.selfDrawn ? `Self-drawn: each of the other three pays ${sc.payments.fromEach} (total ${sc.payments.total}).` : `Won on a discard: the discarder pays ${sc.payments.fromDiscarder}${sc.payments.fromEach ? ` and the others ${sc.payments.fromEach} each` : ''}.`}`),
      a.nearMisses?.length ? h('div', {}, h('h3', {}, 'So close!'), h('ul', {}, a.nearMisses.map((t) => h('li', { html: richText(t) })))) : null);
  }
  function drawAll() { drawModes(); drawPalette(); drawHand(); drawFlags(); drawResult(); }

  // examples
  examples.append(h('option', { value: '' }, 'Load an example hand…'));
  for (const it of E.HK_RULES.allScoringItems || E.HK_RULES.scoringItems) if (it.hand) examples.append(h('option', { value: it.id }, `${it.name} (${it.limit ? 'limit' : `${it.faan} faan`})`));
  examples.onchange = () => { const it = (E.HK_RULES.allScoringItems || E.HK_RULES.scoringItems).find((x) => x.id === examples.value); if (it) { loadExample(it); drawAll(); } examples.value = ''; };

  main.append(
    h('div.sh-banner', {},
      h('div.sh-banner-ink', { html: inkMountainsSVG({ height: 96, tint: '#f3e6c8' }) }),
      h('div.sh-banner-plum', { html: plumBranchSVG({ width: 190 }) }),
      h('div.sh-banner-art', { html: lessonArtSVG(9, 74) }),
      h('div.sh-banner-text', {}, h('h2', { html: 'Count the faan <span class="zh">計番</span>' }), h('p', {}, 'Build any hand and Master Kong adds up every scoring item, then works out who pays what.'))),
    h('div.sh-layout', {},
      h('div.grid', { style: { gap: '.8rem' } },
        h('div.card', {},
          h('div.btn-row', { style: { justifyContent: 'space-between', marginBottom: '.5rem' } }, h('h2', { style: { margin: 0 }, html: 'Your hand' }), examples),
          handBox, h('div', { style: { marginTop: '.5rem' } }, selBar)),
        h('div.card', {}, h('div.field-label', {}, 'Add:'), modeSeg, pal),
        h('div.card', {}, h('h3', {}, 'How did you win?'), flagsBox, windsBox)),
      h('div.grid', { style: { gap: '.8rem', position: 'sticky', top: '76px' } }, result,
        h('a.btn', { href: '#/scoring/reference' }, 'See all scoring hands ›'))));
  drawAll();
}

// ----------------------------------------------------------- reference
async function renderReference(main, ctx) {
  ctx.setBar({ title: 'All scoring hands', zh: '番種', back: '#/scoring' });
  const E = await loadEngine();
  const items = E.HK_RULES.allScoringItems || E.HK_RULES.scoringItems;
  const groups = [];
  for (const it of items) {
    let g = groups.find((x) => x.name === (it.group || 'Other'));
    if (!g) groups.push(g = { name: it.group || 'Other', items: [] });
    g.items.push(it);
  }
  const size = window.innerWidth < 600 ? Math.floor((window.innerWidth - 70) / 15) : 34;
  main.append(
    meiSays(`In Hong Kong mahjong you add up **faan** (番) for everything special about your hand. This table needs **${E.HK_RULES.options.minFaan} faan** to win, and a hand is capped at **${E.HK_RULES.options.maxFaan} faan** (the limit). Tap **Try it** to load any example into the scoring helper.`, { pose: 'explain', size: 90, compact: true }),
    h('div.divider'),
    ...groups.map((g) => h('section.ref-section.card', {},
      h('h2', {}, g.name),
      g.items.map((it) => {
        let ex = null;
        if (it.hand) {
          try {
            const kinds = parseKinds(it.hand).filter((k) => !BONUS_KINDS.includes(k));
            const inp = it.exampleInput || it.input || {};
            const bonus = inp.bonus || [];
            const melds = (inp.melds || []).map((m) => `<span class="meld ${m.concealed ? 'concealed' : ''}" title="${m.concealed ? 'concealed' : 'exposed'} ${m.type}">${m.kinds.map((k, j) => tileSVG(k, { size, depth: 'flat', labels: false, faceDown: m.type === 'kong' && m.concealed && (j === 0 || j === 3) })).join('')}</span>`).join('');
            ex = h('div.tile-row', { html: kinds.map((k) => tileSVG(k, { size, depth: 'flat', labels: false, highlighted: false })).join('') + (melds ? `<span style="width:8px"></span>${melds}` : '') + (bonus.length ? `<span style="width:8px"></span>${bonus.map((k) => tileSVG(k, { size, depth: 'flat' })).join('')}` : '') });
          } catch { ex = null; }
        }
        return h('div.ref-item', {},
          h('h3', { html: `${esc(it.name)}<span class="zh">${esc(it.zh || '')}</span>${it.optional ? ' <span class="chip">house rule</span>' : ''}` }),
          h('span.faan', {}, it.limit ? `Limit (${E.HK_RULES.options.maxFaan})` : it.faanOf ? 'varies' : `${it.faan} faan`),
          h('p', { html: richText(it.explain || '') }),
          it.definition ? h('p.small', { html: `<span class="muted">Rule:</span> ${richText(it.definition)}` }) : null,
          ex,
          it.hand ? h('div', { style: { gridColumn: '1 / -1' } }, h('button.btn.btn-small', { type: 'button', onclick: () => { loadExample(it); ctx.navigate('#/scoring'); } }, 'Try it ›')) : null);
      }))),
    E.HK_RULES.pointsTable ? h('section.card.ref-section', {}, h('h2', {}, 'Faan → points'),
      h('table.bill', {}, h('tbody', {}, E.HK_RULES.pointsTable.slice(0, E.HK_RULES.options.maxFaan + 1).map((pts, f) => h('tr', {}, h('td', {}, `${f} faan`), h('td.f', {}, `${pts} points`)))))) : null);
}

export function render(main, params, ctx) {
  if (params[0] === 'reference') return renderReference(main, ctx);
  return renderHelper(main, ctx);
}
