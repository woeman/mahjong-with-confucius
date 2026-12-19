// The rules on one card, opened from the Rules button at the table so a beginner never has to leave a game
// to look something up. Faan values match src/learn/reference.js (Hong Kong Old Style).
import { h, richText, modal } from './dom.js';
import { tilesRowHTML } from './tiles-svg.js';
import { parseKinds } from '../engine/tiles.js';

const row = (s, size = 26) => tilesRowHTML(parseKinds(s), { size, labels: false });

const FAAN = [
  ['Dragon pung', 'three of one dragon', 1],
  ['Your wind, or the round wind', 'a pung of it', 1],
  ['Self-drawn', 'you drew the winning tile', 1],
  ['Concealed hand', 'nothing claimed', 1],
  ['No flowers', 'no flowers or seasons', 1],
  ['Own flower or season', 'its number matches your seat', 1],
  ['All chows', 'four runs and a pair', 1],
  ['All pungs', 'four pungs and a pair', 3],
  ['Mixed one suit', 'one suit plus honours', 3],
  ['All one suit', 'one suit, no honours', 7],
];

export function rulesCardEl({ minFaan = 1 } = {}) {
  return h('div.rules-card', {},
    h('section', {},
      h('h3', {}, 'The goal'),
      h('p', { html: richText('Make **four sets and a pair**: 14 tiles. Then tap **Win**.') }),
      h('div.rc-tiles', { html: `${row('123m')}${row('RRR')}${row('456p')}${row('999s')}${row('EE')}` })),
    h('section', {},
      h('h3', {}, 'The sets'),
      h('ul.rc-list', {},
        h('li', { html: `${row('345s', 22)} <span><b>Chow</b>: three in a row, one suit. Claim it only from the player on your <b>left</b>.</span>` }),
        h('li', { html: `${row('GGG', 22)} <span><b>Pung</b>: three the same. Claim it from <b>anyone</b>.</span>` }),
        h('li', { html: `${row('7777m', 22)} <span><b>Kong</b>: four the same. Counts as one set; you draw a spare tile.</span>` }),
        h('li', { html: `${row('55p', 22)} <span><b>Pair</b>: two the same. You need exactly one.</span>` }))),
    h('section', {},
      h('h3', {}, 'A turn'),
      h('p', { html: richText('Draw one tile, then discard one. Play passes to the player on your **right**. When someone discards a tile you need, buttons pop up: **Win** beats **Pung/Kong**, which beat **Chow**.') })),
    h('section', {},
      h('h3', {}, 'Faan: points for special things'),
      h('p', { html: richText(`This game needs at least **${minFaan} faan** to win.`) }),
      h('table.rc-faan', {}, h('tbody', {}, FAAN.map(([name, what, n]) => h('tr', {}, h('td', { html: `<b>${name}</b> <span class="muted">${what}</span>` }), h('td.n', {}, String(n))))))),
    h('section', {},
      h('h3', {}, 'Who pays'),
      h('p', { html: richText('If you win on someone\'s **discard**, that player pays it all. If you **draw** the winning tile yourself, everyone pays.') })),
    h('p.small.muted', { html: 'Every scoring hand is in <a href="#/scoring/reference">All scoring hands</a>. Every word, from pung to faan, is in <a href="#/learn/words">Words to know</a>.' }));
}

export function openRulesCard(opts) {
  return modal(rulesCardEl(opts), { title: 'The rules on one card' });
}
