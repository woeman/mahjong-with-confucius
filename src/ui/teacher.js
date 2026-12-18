// Master Kong (孔子, Confucius): his painted portrait (assets/painted/bust-confucius.webp) and the
// speech-bubble component. Also the opponents' painted faces (assets/painted/face-<model>.webp).
// The older 3D-render stills (assets/portraits/) are kept for the 3D garden's dev pages.
import { h, richText } from './dom.js';
import { TEACHER } from '../learn/teacher.js';
import { speak, voiceSupported } from './voice.js';

export const POSE_IDS = Object.keys(TEACHER.poses);

/** Round portrait of Master Kong in a pose. */
export function teacherPortrait(pose = 'smile', { size = 120 } = {}) {
  const p = POSE_IDS.includes(pose) ? pose : 'smile';
  return h('div.mei.sage', { style: { width: `${size}px`, height: `${size * 1.1}px` }, 'data-pose': p },
    h('img', { src: 'assets/painted/bust-confucius.webp', alt: `${TEACHER.name} (${TEACHER.fullName})`, width: 280, height: 308, decoding: 'async', draggable: 'false' }));
}

/** Portrait of an opponent by model id (laozi, zhuangzi, buddha). */
export function playerPortrait(model, { size = 56, alt = '' } = {}) {
  return `<span class="sage-face" style="width:${size}px;height:${size}px"><img src="assets/painted/face-${model}.webp" alt="${alt}" decoding="async" draggable="false"></span>`;
}

/** Master Kong with a speech bubble. text uses lesson markup (**bold**, [[m5]]). */
export function meiSays(text, { pose = 'smile', size = 110, note, compact = false, speak: say = false } = {}) {
  const words = note ? `${text}\n${note}` : text;
  if (say) setTimeout(() => speak(words), 60);
  return h('div.mei-says', { class: compact ? 'compact' : '' },
    teacherPortrait(pose, { size }),
    h('div.bubble', {},
      h('div.bubble-name', { html: `${TEACHER.name} <span class="zh">${TEACHER.zh}</span> <span class="bubble-alt">${TEACHER.fullName}</span>` },
        voiceSupported() ? h('button.bubble-say', { type: 'button', 'aria-label': 'Read aloud', title: 'Read aloud', onclick: (e) => { e.stopPropagation(); speak(words, { force: true }); } }, '🔊') : null),
      h('div.bubble-text', { html: richText(text) }),
      note ? h('div.bubble-note', { html: richText(note) }) : null));
}
