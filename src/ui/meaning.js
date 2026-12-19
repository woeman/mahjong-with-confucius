// "What does this tile say?" card: character, meaning, Jyutping (Cantonese) and pinyin (Mandarin).
import { describe, isSuited, NUMERAL_INFO, SUIT_INFO } from '../engine/tiles.js';
import { tileSVG } from './tiles-svg.js';
import { h, modal, esc } from './dom.js';

function part(zh, en, jp, py, meaning) {
  return `<div class="char-part"><span class="zh">${esc(zh)}</span><div><b>${esc(en)}</b></div>
<div class="small"><span class="muted">Cantonese</span> ${esc(jp)} · <span class="muted">Mandarin</span> ${esc(py)}</div>
${meaning ? `<div class="small muted">${esc(meaning)}</div>` : ''}</div>`;
}

export function meaningHTML(kind) {
  const d = describe(kind);
  let rows, parts = '';
  if (isSuited(kind)) {
    const n = NUMERAL_INFO[d.rank], s = SUIT_INFO[d.suit];
    rows = [['Name', d.name], ['Suit', `${s.en} (${s.alt})`], ['Number', String(d.rank)]];
    parts = kind[0] === 'm'
      ? part(n.zh, `${n.en} — the number on the tile`, n.jyutping, n.pinyin) + part('萬', 'Characters suit', s.jyutping, s.pinyin, s.meaning)
      : part(s.zh, `${s.en} suit`, s.jyutping, s.pinyin, s.meaning) +
        `<div class="char-part"><b>How to read it</b><div class="small muted">Count the ${kind[0] === 'p' ? 'circles' : 'sticks'}: there are ${d.rank}.${kind === 's1' ? ' The 1 of Bamboo is drawn as a bird (a sparrow, 雀 — the same word as in 麻雀 "mahjong").' : ''} Dots tiles have no characters printed on them.</div></div>`;
  } else {
    const i = d.info;
    rows = [['Name', d.name], ['Meaning', i.meaning], ['Cantonese', i.jyutping], ['Mandarin', i.pinyin]];
    if (i.group) rows.push(['Belongs to', `Seat ${i.seat + 1} (${['East', 'South', 'West', 'North'][i.seat]}) — a bonus ${i.group}`]);
  }
  return `<div class="meaning"><div>${tileSVG(kind, { size: 92 })}</div>
<div><div class="big-zh">${esc(d.zh)}</div><dl>${rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl></div></div>
${parts ? `<div class="char-parts">${parts}</div>` : ''}`;
}

export function showMeaning(kind, { extra = '' } = {}) {
  const d = describe(kind);
  return modal(extra + meaningHTML(kind), { title: `${esc(d.name)} <span class="zh" style="color:var(--cinnabar)">${esc(d.zh)}</span>` });
}

/** Make every .tile[data-kind] inside root open its meaning card when tapped (unless handled). */
export function enableMeaningTaps(root) {
  root.addEventListener('click', (e) => {
    const t = e.target.closest('.tile[data-kind]');
    if (!t || t.tagName === 'BUTTON' || t.closest('button') || !t.dataset.kind) return;
    showMeaning(t.dataset.kind);
  });
  root.classList.add('meaning-taps');
}
export { h };
