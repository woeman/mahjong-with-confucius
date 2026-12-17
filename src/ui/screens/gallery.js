// Tile gallery: every tile face, with names; tap for the meaning card. Also used to verify the art.
import { h } from '../dom.js';
import { tileSVG } from '../tiles-svg.js';
import { describe, SUITS, WINDS, DRAGONS, FLOWERS, SEASONS, SUIT_INFO } from '../../engine/tiles.js';
import { showMeaning } from '../meaning.js';
import { meiSays } from '../teacher.js';

export function render(main, _p, ctx) {
  ctx.setBar({ title: 'Tile gallery', zh: '牌', back: '#/' });
  const sections = [
    ...SUITS.map((s) => ({ title: `${SUIT_INFO[s].en}`, zh: SUIT_INFO[s].zh, kinds: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => s + n) })),
    { title: 'Winds', zh: '風', kinds: WINDS },
    { title: 'Dragons', zh: '龍', kinds: DRAGONS },
    { title: 'Flowers', zh: '花', kinds: FLOWERS },
    { title: 'Seasons', zh: '季', kinds: SEASONS },
  ];
  main.append(
    meiSays('Here is every tile in the set. There are **four copies** of each suit, wind and dragon tile, and just **one** of each flower and season — 144 tiles in all. Tap any tile to see what its characters mean.', { pose: 'point', size: 92, compact: true }),
    h('div.divider'),
    ...sections.map((s) => h('section.gal-section', {},
      h('h2.panel-title', { html: `${s.title} <span class="zh">${s.zh}</span>` }),
      h('div.gal-grid', {}, s.kinds.map((k) => {
        const d = describe(k);
        return h('button.gal-item', { type: 'button', onclick: () => showMeaning(k), 'aria-label': d.name },
          h('span', { html: tileSVG(k, { size: 64 }) }),
          h('span.nm', {}, d.name.replace(/ \(.*\)/, '')),
          h('span.zh', {}, d.zh));
      })))),
    h('section.gal-section', {},
      h('h2.panel-title', { html: 'Tile backs and sideways tiles' }),
      h('div.gal-grid', { html: [tileSVG('m1', { size: 64, faceDown: true }), tileSVG('m1', { size: 64, faceDown: true, back: 'cinnabar' }),
        tileSVG('p5', { size: 86, rotated: true }), tileSVG('dR', { size: 64, highlighted: true })].map((s) => `<span class="gal-item">${s}</span>`).join('') })));
}
