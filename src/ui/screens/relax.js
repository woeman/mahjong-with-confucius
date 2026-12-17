// "Sit in the garden" (靜坐): no game, no lesson. The camera drifts slowly round the pond and pavilion,
// sayings of the four sages come and go, and the music and garden sounds play. Tap to show or hide the controls.
import { h } from '../dom.js';
import { SAYINGS } from '../../learn/sayings.js';
import { cranesSVG, plumBranchSVG } from '../decor.js';
import * as garden from '../garden.js';

export function render(main, _p, ctx) {
  ctx.hideBar();
  document.documentElement.classList.add('relaxing');
  if (garden.current() !== 'live') {
    main.append(h('div.card.relax-note', {}, h('p', {}, 'The living garden is switched off on this device. Turn it on in ',
      h('a', { href: '#/settings' }, 'Settings'), ' (Garden backdrop: Living) to sit by the pond.')));
  }
  const quote = h('figure.relax-quote', { 'aria-live': 'polite' });
  const bar = h('div.relax-bar', {},
    h('a.btn.btn-quiet', { href: '#/', 'aria-label': 'Back to the menu' }, '‹ Menu'),
    h('span.relax-title', { html: '<span class="zh">靜坐</span> Sitting in the garden' }));
  const hint = h('p.relax-hint', {}, 'Tap anywhere to hide or show this. The ♪ button changes the music, time and weather.');
  main.classList.add('relax');
  const cranes = h('div.relax-cranes', { html: cranesSVG({ width: 240 }) });
  const plum = h('div.relax-plum', { html: plumBranchSVG({ width: 260, opacity: 0.85 }) });
  main.append(plum, cranes, bar, quote, hint);
  let order = SAYINGS.map((_, i) => i).sort(() => Math.random() - 0.5), k = 0;
  const show = () => {
    const s = SAYINGS[order[k++ % order.length]];
    quote.classList.remove('in');
    setTimeout(() => {
      quote.replaceChildren(h('blockquote', {}, h('p.zh', {}, s.zh), h('p', {}, s.en)), h('figcaption', {}, `${s.who} · ${s.src}`));
      quote.classList.add('in');
    }, 1600);
  };
  show();
  const timer = setInterval(show, 26000);
  let hidden = false;
  const tap = (e) => { if (e.target.closest('a, button, .music-panel, .music-fab')) return; hidden = !hidden; main.classList.toggle('quiet', hidden); };
  main.addEventListener('click', tap);
  setTimeout(() => hint.classList.add('fade'), 7000);
  return () => { clearInterval(timer); document.documentElement.classList.remove('relaxing'); };
}
