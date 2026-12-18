// Settings: tile labels, tile back, animation speed, computer speed, minimum faan, game length,
// sound, text size, garden backdrop, theme, reset.
import { h, toast } from '../dom.js';
import { tileSVG } from '../tiles-svg.js';
import { sound } from '../sound.js';
import { speak, setVoiceEnabled } from '../voice.js';

export function render(main, _p, ctx) {
  ctx.setBar({ title: 'Settings', zh: '設定', back: '#/' });
  const draw = () => {
    const s = ctx.store.load().settings;
    const set = (k, v) => { ctx.store.setSetting(k, v); if (k === 'difficulty') ctx.store.setSetting('difficulties', [v, v, v]); draw(); };
    const seg = (key, opts) => h('div.seg', { role: 'group' }, opts.map(([v, label]) => h('button', { type: 'button', 'aria-pressed': String(s[key] === v), onclick: () => set(key, v) }, label)));
    const sw = (key, onChange) => { const i = h('input', { type: 'checkbox' }); i.checked = !!s[key]; i.onchange = () => { set(key, i.checked); onChange?.(i.checked); }; return i; };
    const row = (title, sub, ctrl, tag = 'div') => h(`${tag}.set-row`, {}, h('div.lbl', { html: `<b>${title}</b>${sub ? `<span>${sub}</span>` : ''}` }), ctrl);
    main.replaceChildren(h('div.settings', {},
      h('section.card', {},
        h('h2.panel-title', { html: 'Tiles <span class="zh">牌</span>' }),
        h('label.switch.set-row', {}, h('div.lbl', { html: '<b>Show tile labels</b><span>A small “5D” / “E” in the corner of each tile while you learn the characters.</span>' }),
          h('span.set-preview', { html: tileSVG('m5', { size: 40, labels: s.tileLabels }) + tileSVG('wE', { size: 40, labels: s.tileLabels }) }), sw('tileLabels')),
        row('Tile backs', 'The colour of face-down tiles.', h('div', { style: { display: 'flex', gap: '.6rem', alignItems: 'center' } },
          h('span.set-preview', { html: tileSVG(null, { size: 34, faceDown: true, back: s.tileBack }) }),
          seg('tileBack', [['jade', 'Jade'], ['cinnabar', 'Cinnabar']])))),
      h('section.card', {},
        h('h2.panel-title', { html: 'Game <span class="zh">遊戲</span>' }),
        row('Minimum faan to win', '1 is best while learning. Standard Hong Kong tables use 3.', seg('minFaan', [[0, '0'], [1, '1'], [3, '3']])),
        row('Coach', 'Master Kong marks the tile he would throw and says what he would claim. Auto: for your first 3 games.', seg('coach', [['auto', 'Auto'], ['on', 'Always'], ['off', 'Off']])),
        row('Game length', 'East round only (4+ hands) or a full game of all four winds (16+ hands).', seg('length', [['east', 'East round'], ['full', 'Full game']])),
        row('Opponents', 'Default difficulty for new games.', seg('difficulty', [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']])),
        row('Computer speed', 'How long each computer player takes per move.', seg('aiDelay', [[1100, 'Slow'], [600, 'Normal'], [250, 'Fast']])),
        row('Animations', 'Tile movement on the table.', seg('animSpeed', [['slow', 'Gentle'], ['normal', 'Normal'], ['fast', 'Quick'], ['off', 'Off']]))),
      h('section.card', {},
        h('h2.panel-title', { html: 'Comfort <span class="zh">舒適</span>' }),
        h('label.switch.set-row', {}, h('div.lbl', { html: '<b>Sound</b><span>Soft tile clicks and chimes.</span>' }), sw('sound', (on) => { if (on) setTimeout(() => sound.good(), 50); })),
        h('label.switch.set-row', {}, h('div.lbl', { html: '<b>Larger text</b><span>Makes all writing and buttons bigger.</span>' }), sw('largeText')),
        h('label.switch.set-row', {}, h('div.lbl', { html: '<b>Bigger tiles</b><span>Larger tiles at the table, easier to read and tap. On phones your hand shows in three rows.</span>' }), sw('bigTiles')),
        h('label.switch.set-row', {}, h('div.lbl', { html: '<b>Master Kong reads aloud</b><span>He speaks his lessons, tips and reviews in your phone\'s own voice. Tap 🔊 on any of his speech bubbles to hear it again.</span>' }), sw('voice', (on) => { setVoiceEnabled(on); if (on) speak('Very well. I will read my words aloud.'); })),
        h('label.switch.set-row', {}, h('div.lbl', { html: '<b>Buzz on my turn</b><span>A short vibration when it\'s your move or you can claim a tile. Works on most Android phones; iPhones don\'t allow it.</span>' }), sw('buzz', (on) => { if (on) try { navigator.vibrate?.(40); } catch { /* not supported */ } })),
        row('Garden backdrop', 'Painted: the lake pavilion painted for the time of day. Living: the 3D garden with the sages at the table. Auto uses the living garden, and the painting when a device can’t run it.', seg('garden', [['auto', 'Auto'], ['still', 'Painted'], ['on', 'Living'], ['off', 'Off']])),
        row('Theme', 'Light silk, or dark lacquer for the evening.', seg('theme', [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Match device']]))),
      h('section.card', {},
        h('h2.panel-title', { html: 'Progress <span class="zh">進度</span>' }),
        row('Reset progress', 'Clears lessons, rank, stats and game history. Your name and settings stay.',
          h('button.btn', { type: 'button', onclick: () => { if (confirm('Really reset all lessons, rank and history? This cannot be undone.')) { ctx.store.resetProgress(); toast('Progress reset'); draw(); } } }, 'Reset progress…')),
        row('Reset everything', 'Back to a fresh start, including settings.',
          h('button.btn.btn-quiet', { type: 'button', onclick: () => { if (confirm('Reset everything, including your name and settings?')) { ctx.store.resetAll(); toast('Everything reset'); draw(); } } }, 'Reset all…'))),
      h('p.center.small.muted', {}, 'Your progress is saved on this device only. ', h('a', { href: '#/tiles' }, 'Tile gallery'))));
  };
  draw();
}
