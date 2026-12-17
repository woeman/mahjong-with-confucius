// Decorative SVG motifs drawn in code: auspicious clouds 祥雲, lattice windows, icons.

export function cloudSVG({ color = 'currentColor', width = 120, opacity = 1 } = {}) {
  return `<svg viewBox="0 0 120 50" width="${width}" height="${width * 50 / 120}" aria-hidden="true" style="opacity:${opacity}"><g fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round">
<path d="M8 40 C8 30 18 26 26 30 C26 18 40 12 50 20 C54 10 70 8 76 20 C84 14 98 18 98 30 C108 28 114 36 110 42"/>
<path d="M30 40 C30 34 36 32 40 35 C42 30 50 30 51 36"/><path d="M70 36 C72 30 80 30 82 35 C86 32 92 34 90 40"/>
<path d="M4 44 L116 44"/></g></svg>`;
}

/** Repeating "ice-crack"/lattice window pattern as a data URI for CSS backgrounds. */
export function latticeDataURI(color = '#b8892f', opacity = 0.18) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'><g fill='none' stroke='${color}' stroke-opacity='${opacity}' stroke-width='2'><path d='M0 12h12v24H0M48 12H36v24h12M12 0v12h24V0M12 48V36h24v12M18 18h12v12H18z'/></g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export const ICONS = {
  learn: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 14 C18 10 26 11 32 16 C38 11 46 10 56 14 V50 C46 46 38 47 32 52 C26 47 18 46 8 50 Z" fill="#fbf5e6" stroke="#7c2219" stroke-width="2.5" stroke-linejoin="round"/><path d="M32 16 V52" stroke="#7c2219" stroke-width="2"/><path d="M14 22 h12 M14 28 h12 M14 34 h9 M38 22 h12 M38 28 h12 M38 34 h8" stroke="#b8892f" stroke-width="2" stroke-linecap="round"/><path d="M46 40 L58 8" stroke="#3a1a12" stroke-width="3" stroke-linecap="round"/><path d="M46 40 l-2 6 4 -3z" fill="#3a1a12"/></svg>`,
  scoring: `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="6" y="10" width="52" height="44" rx="5" fill="#5b2c20"/><rect x="10" y="14" width="44" height="36" rx="2" fill="#f3e6c8"/><path d="M10 26 h44" stroke="#5b2c20" stroke-width="2.5"/>${[18, 26, 34, 42, 50].map((x, i) => `<path d="M${x - 2} 14 V50" stroke="#8a6a4a" stroke-width="1.2"/><ellipse cx="${x - 2}" cy="20" rx="3.6" ry="3" fill="#a8352c"/><ellipse cx="${x - 2}" cy="${i % 2 ? 31 : 38}" rx="3.6" ry="3" fill="#2f7a5e"/><ellipse cx="${x - 2}" cy="${i % 2 ? 38 : 44}" rx="3.6" ry="3" fill="#2f7a5e"/>`).join('')}</svg>`,
  profile: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M20 4 L32 22 L44 4" fill="none" stroke="#a8352c" stroke-width="6"/><circle cx="32" cy="38" r="20" fill="#e6c172" stroke="#8a6420" stroke-width="2.5"/><circle cx="32" cy="38" r="14" fill="none" stroke="#8a6420" stroke-width="1.5" stroke-dasharray="3 2"/><text x="32" y="45" font-size="18" text-anchor="middle" font-family="'MJ Serif TC','Noto Serif TC',serif" font-weight="800" fill="#5b2c20">段</text></svg>`,
  settings: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="#f3e6c8" stroke="#5b2c20" stroke-width="3"/><g fill="none" stroke="#5b2c20" stroke-width="2.5"><path d="M32 6 V58 M6 32 H58"/><rect x="20" y="20" width="24" height="24"/><path d="M20 20 L44 44 M44 20 L20 44" stroke-width="1.5" stroke="#b8892f"/></g><circle cx="32" cy="32" r="5" fill="#a8352c"/></svg>`,
  hint: `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 2a7 7 0 0 0-4 12.7V18h8v-3.3A7 7 0 0 0 12 2z" fill="#f5dfa5" stroke="currentColor" stroke-width="1.6"/><path d="M9 21h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  why: `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9.2 9.3a2.9 2.9 0 1 1 3.9 2.7c-.7.3-1.1.9-1.1 1.6v.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="17.3" r="1.2" fill="currentColor"/></svg>`,
  eye: `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>`,
  menu: `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  tick: `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};

/** Avatar emblems (fallback art for assets/art/avatar-<id>.png). */
export function avatarSVG(id, size = 64) {
  const bg = { plum: '#f3dcd6', orchid: '#ece0f2', chrysanthemum: '#f7ebc8', bamboo: '#dcebe2', crane: '#e4ecf3', carp: '#f8e2cc', moon: '#e8e6f0', teapot: '#e9e2d2' }[id] || '#eee';
  const art = {
    plum: `<g fill="#c0392f">${[0, 1, 2, 3, 4].map((i) => { const a = i * 72 - 90; const r = a * Math.PI / 180; return `<circle cx="${32 + Math.cos(r) * 9}" cy="${32 + Math.sin(r) * 9}" r="8"/>`; }).join('')}</g><circle cx="32" cy="32" r="5" fill="#f4d27a"/>`,
    orchid: `<path d="M32 50 C26 38 18 32 10 30 M32 50 C34 36 40 28 50 22" stroke="#2f6b3f" stroke-width="2.5" fill="none"/><path d="M34 26 C30 18 32 10 36 8 C40 14 40 20 34 26 Z M34 26 C42 22 48 24 50 28 C44 31 38 30 34 26 Z M34 26 C30 30 24 32 20 30 C24 24 30 23 34 26 Z" fill="#7d4a9e"/>`,
    chrysanthemum: `${Array.from({ length: 16 }, (_, i) => `<ellipse cx="32" cy="18" rx="3" ry="11" fill="#d39b1c" transform="rotate(${i * 22.5} 32 32)"/>`).join('')}<circle cx="32" cy="32" r="6" fill="#8a5a12"/>`,
    bamboo: `<path d="M26 56 V8 M40 56 V14" stroke="#1f7a4c" stroke-width="5" stroke-linecap="round"/><path d="M23 24h6M23 40h6M37 28h6M37 44h6" stroke="#e8f4ec" stroke-width="1.5"/><path d="M28 20 C36 14 44 12 54 14 C46 18 36 20 28 20Z M40 34 C46 30 52 30 58 34 C52 36 46 36 40 34Z" fill="#1f7a4c"/>`,
    crane: `<path d="M14 40 C22 30 34 28 44 32 C40 22 44 14 52 12 L48 18 C46 24 48 30 52 34 C44 44 28 46 14 40 Z" fill="#fff" stroke="#2b211c" stroke-width="2"/><circle cx="51" cy="13" r="2.5" fill="#c0392f"/><path d="M30 44 L28 56 M36 44 L38 56" stroke="#2b211c" stroke-width="2"/><path d="M14 40 C20 38 26 40 30 44" stroke="#2b211c" stroke-width="3" fill="none"/>`,
    carp: `<path d="M10 34 C20 20 40 20 50 32 C40 44 20 46 10 34 Z" fill="#e06a2c"/><path d="M50 32 L60 22 L58 34 L60 44 Z" fill="#e06a2c"/><circle cx="20" cy="31" r="2.5" fill="#2b211c"/><path d="M28 28 q4 4 0 8 M36 27 q4 5 0 10" stroke="#f8c89a" stroke-width="2" fill="none"/>`,
    moon: `<circle cx="32" cy="30" r="16" fill="#f1d58a"/><circle cx="38" cy="26" r="14" fill="${bg}"/><path d="M8 50 C16 44 24 48 32 46 C40 44 48 48 56 46" stroke="#8a7766" stroke-width="2.5" fill="none"/>`,
    teapot: `<path d="M18 30 H46 C48 44 42 52 32 52 C22 52 16 44 18 30 Z" fill="#3e7fa8"/><path d="M46 34 C54 32 56 40 50 44" stroke="#3e7fa8" stroke-width="3.5" fill="none"/><path d="M18 36 C10 34 8 26 12 22" stroke="#3e7fa8" stroke-width="3.5" fill="none"/><rect x="24" y="24" width="16" height="6" rx="3" fill="#3e7fa8"/><circle cx="32" cy="22" r="3" fill="#3e7fa8"/><path d="M24 40 h16" stroke="#f3e6c8" stroke-width="2"/>`,
  }[id] || '';
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="${bg}" stroke="#b8892f" stroke-width="2"/>${art}</svg>`;
}

// ---- ink-painting motifs (水墨): plum branch, mountains, cranes, a seal divider

/** A plum branch in ink with red blossoms (梅). `flip` mirrors it for the other corner. */
export function plumBranchSVG({ width = 180, flip = false, opacity = 1 } = {}) {
  const blossoms = [[118, 30, 7], [138, 46, 6], [96, 52, 5.5], [72, 30, 6.5], [150, 22, 5], [52, 60, 5], [124, 70, 4.5], [30, 42, 4]];
  const bud = [[160, 38], [86, 70], [44, 28], [108, 18]];
  const flower = ([x, y, r], i) => {
    const pet = [0, 1, 2, 3, 4].map((k) => { const a = (k * 72 + i * 23) * Math.PI / 180; return `<circle cx="${(x + Math.cos(a) * r * 0.72).toFixed(1)}" cy="${(y + Math.sin(a) * r * 0.72).toFixed(1)}" r="${(r * 0.58).toFixed(1)}"/>`; }).join('');
    return `<g fill="#c0392f" fill-opacity=".88">${pet}</g><circle cx="${x}" cy="${y}" r="${(r * 0.28).toFixed(1)}" fill="#f4d27a"/>`;
  };
  return `<svg viewBox="0 0 180 90" width="${width}" height="${width / 2}" aria-hidden="true" style="opacity:${opacity}${flip ? ';transform:scaleX(-1)' : ''}">
<g fill="none" stroke="#2b211c" stroke-linecap="round">
<path d="M178 4 C150 14 132 26 114 40 C96 54 74 58 50 62 C36 64 22 58 8 50" stroke-width="5" stroke-opacity=".86"/>
<path d="M114 40 C120 30 132 22 152 20" stroke-width="3"/><path d="M84 54 C80 44 74 36 70 28" stroke-width="2.6"/>
<path d="M132 28 C140 34 146 40 160 38" stroke-width="2"/><path d="M50 62 C48 50 46 38 44 28" stroke-width="2"/>
<path d="M96 52 C102 60 112 68 124 70" stroke-width="2"/><path d="M114 40 C108 30 108 22 108 18" stroke-width="1.6"/>
<path d="M30 56 C30 50 30 46 30 42" stroke-width="1.6"/></g>
${blossoms.map(flower).join('')}
<g fill="#8e2318">${bud.map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="3.4"/>`).join('')}</g>
<g fill="#2b211c" fill-opacity=".7">${[[142, 26], [62, 58], [104, 46], [20, 52]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6"/>`).join('')}</g></svg>`;
}

/** Layered ink-wash mountains with a pale sun, for the foot of a card or screen. */
export function inkMountainsSVG({ height = 90, sun = true, tint = '#2b211c' } = {}) {
  return `<svg viewBox="0 0 600 120" preserveAspectRatio="xMidYMax slice" width="100%" height="${height}" aria-hidden="true">
<defs><linearGradient id="imf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tint}" stop-opacity=".55"/><stop offset="1" stop-color="${tint}" stop-opacity="0"/></linearGradient>
<linearGradient id="imn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tint}" stop-opacity=".8"/><stop offset="1" stop-color="${tint}" stop-opacity=".15"/></linearGradient></defs>
${sun ? '<circle cx="452" cy="40" r="20" fill="#c0392f" fill-opacity=".55"/>' : ''}
<path d="M0 96 C40 70 60 52 92 58 C120 30 150 24 176 50 C200 40 214 46 232 62 C262 30 300 16 330 44 C352 36 368 44 384 58 C420 34 470 40 500 62 C530 50 566 58 600 72 V120 H0 Z" fill="url(#imf)"/>
<path d="M0 108 C30 92 56 80 84 88 C110 70 140 64 164 84 C196 72 222 80 240 94 C270 80 296 76 322 92 C350 82 380 84 404 98 C436 86 470 84 500 98 C530 90 568 92 600 100 V120 H0 Z" fill="url(#imn)"/>
<g stroke="${tint}" stroke-opacity=".45" stroke-width="1.4" fill="none" stroke-linecap="round"><path d="M120 108 l6 -10 l6 10 M128 100 v10"/><path d="M372 104 l5 -9 l5 9 M377 97 v9"/></g>
<path d="M210 112 q24 -6 48 0 M420 114 q20 -5 40 0" stroke="${tint}" stroke-opacity=".3" stroke-width="1.2" fill="none"/></svg>`;
}

/** A few cranes in flight, drawn with single brush strokes. */
export function cranesSVG({ width = 220 } = {}) {
  const crane = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-22 -2 C-12 -10 -4 -6 0 0 C4 -6 12 -10 22 -4" fill="none" stroke="#2b211c" stroke-width="2.2" stroke-linecap="round"/><path d="M0 0 C6 2 12 2 18 6" stroke="#2b211c" stroke-width="1.6" fill="none"/><circle cx="18.5" cy="6.2" r="1.3" fill="#c0392f"/><path d="M0 0 C-6 3 -12 4 -18 4" stroke="#2b211c" stroke-width="1.2" fill="none"/></g>`;
  return `<svg viewBox="0 0 220 90" width="${width}" height="${width * 90 / 220}" aria-hidden="true">${crane(40, 50, 1)}${crane(110, 30, 0.8)}${crane(170, 58, 0.65)}${crane(80, 72, 0.5)}</svg>`;
}

/** A thin brush line with a red seal in the middle, to divide sections. */
export function sealDividerSVG(ch = '和') {
  return `<svg viewBox="0 0 300 30" width="100%" height="30" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
<path d="M10 15 C60 13 100 17 130 15" stroke="#2b211c" stroke-opacity=".55" stroke-width="2" fill="none" stroke-linecap="round"/>
<path d="M170 15 C200 13 240 17 290 15" stroke="#2b211c" stroke-opacity=".55" stroke-width="2" fill="none" stroke-linecap="round"/>
<circle cx="138" cy="15" r="2" fill="#b8892f"/><circle cx="162" cy="15" r="2" fill="#b8892f"/>
<rect x="141" y="2" width="18" height="26" rx="3" fill="#a8352c"/><rect x="143.5" y="4.5" width="13" height="21" rx="1.5" fill="none" stroke="#f3e6c8" stroke-width=".8"/>
<text x="150" y="20" font-size="12" text-anchor="middle" font-family="'MJ Serif TC','Noto Serif TC',serif" font-weight="800" fill="#f3e6c8">${ch}</text></svg>`;
}

// ---- one small ink painting per lesson (shown on the lesson cards, the intro and the finish)
const INK = '#2b211c', WASH = 'rgba(43,33,28,.18)', RED = '#b8392c';
const inkMotifs = {
  // 1 welcome: a teacup with steam beside the pavilion roof
  1: `<path d="M14 40 Q40 24 66 40 L60 42 Q40 32 20 42Z" fill="${INK}"/><path d="M22 42 V58 M58 42 V58" stroke="${RED}" stroke-width="3"/><path d="M18 58 H62" stroke="${INK}" stroke-width="2"/>
      <path d="M30 70 h20 q-2 8 -10 8 q-8 0 -10 -8z" fill="#a9c9b0" stroke="${INK}" stroke-width="1.4"/><path d="M36 66 q-3 -4 0 -8 M42 66 q3 -4 0 -8" stroke="${INK}" stroke-opacity=".5" fill="none" stroke-width="1.2"/>`,
  // 2 suits: bamboo stalks with leaves, a coin and a 萬 brush mark
  2: `<path d="M26 76 V16 M38 76 V24" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M23 34h6M23 52h6M35 40h6M35 58h6" stroke="#f3e6c8" stroke-width="1.4"/>
      <path d="M28 26 q12 -8 24 -6 q-10 6 -24 6z M40 36 q10 -6 22 -2 q-12 4 -22 2z" fill="${INK}" fill-opacity=".8"/>
      <circle cx="58" cy="62" r="10" fill="none" stroke="${RED}" stroke-width="3"/><rect x="55" y="59" width="6" height="6" fill="none" stroke="${RED}" stroke-width="2"/>`,
  // 3 honours: a dragon-cloud curling round a compass point
  3: `<circle cx="40" cy="42" r="22" fill="${WASH}"/><path d="M40 16 V68 M14 42 H66" stroke="${INK}" stroke-width="1.2" stroke-dasharray="2 3"/>
      <path d="M18 60 C10 44 26 30 38 38 C48 44 60 34 56 24 C66 30 64 50 50 54 C40 57 30 50 22 58" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="56" cy="24" r="3" fill="${RED}"/>`,
  // 4 bonus: plum blossom and chrysanthemum
  4: `<path d="M10 70 C24 60 30 46 46 40 C56 36 64 28 70 16" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/>
      ${[[46, 40], [62, 26], [30, 54]].map(([x, y]) => [0, 1, 2, 3, 4].map((k) => `<circle cx="${(x + Math.cos(k * 1.2566) * 4.5).toFixed(1)}" cy="${(y + Math.sin(k * 1.2566) * 4.5).toFixed(1)}" r="3.4" fill="${RED}" fill-opacity=".85"/>`).join('') + `<circle cx="${x}" cy="${y}" r="1.6" fill="#f4d27a"/>`).join('')}
      ${Array.from({ length: 12 }, (_, i) => `<ellipse cx="22" cy="24" rx="1.8" ry="7" fill="#d39b1c" transform="rotate(${i * 30} 22 30)"/>`).join('')}<circle cx="22" cy="30" r="3" fill="#8a5a12"/>`,
  // 5 sets: three stones in a row, and a pair
  5: `<ellipse cx="40" cy="70" rx="34" ry="5" fill="${WASH}"/>${[16, 32, 48].map((x) => `<rect x="${x}" y="40" width="14" height="22" rx="3" fill="#f6efe0" stroke="${INK}" stroke-width="1.6"/><circle cx="${x + 7}" cy="51" r="3" fill="${RED}"/>`).join('')}
      <rect x="22" y="12" width="12" height="18" rx="2.5" fill="#f6efe0" stroke="${INK}" stroke-width="1.4"/><rect x="36" y="12" width="12" height="18" rx="2.5" fill="#f6efe0" stroke="${INK}" stroke-width="1.4"/><path d="M28 21h0M42 21h0" stroke="#2f7a5e" stroke-width="5" stroke-linecap="round"/>`,
  // 6 winning: a crane rising past the sun
  6: `<circle cx="54" cy="24" r="12" fill="${RED}" fill-opacity=".7"/><path d="M8 62 C20 50 30 48 40 52 C46 40 58 34 72 36 C62 40 54 46 50 56 C40 64 22 66 8 62Z" fill="#fff" stroke="${INK}" stroke-width="1.8"/>
      <path d="M40 52 C34 40 30 30 34 18" stroke="${INK}" stroke-width="2.4" fill="none"/><circle cx="34" cy="17" r="2.4" fill="${RED}"/><path d="M50 56 L62 66 M46 58 L56 70" stroke="${INK}" stroke-width="1.6"/>`,
  // 7 turns: a little boat on rings of water
  7: `<path d="M8 56 q16 -6 32 0 q16 6 32 0" stroke="${INK}" stroke-opacity=".5" fill="none" stroke-width="1.6"/><path d="M14 66 q14 -5 26 0 q14 5 26 0" stroke="${INK}" stroke-opacity=".35" fill="none" stroke-width="1.4"/>
      <path d="M18 48 H62 L54 56 H26Z" fill="${INK}"/><path d="M40 48 V18" stroke="${INK}" stroke-width="2"/><path d="M41 20 L58 44 H41Z" fill="#efe4cc" stroke="${INK}" stroke-width="1.2"/><circle cx="30" cy="44" r="2.6" fill="${RED}"/>`,
  // 8 claiming: a koi leaping for a falling petal
  8: `<path d="M12 70 q28 -8 56 0" stroke="${INK}" stroke-opacity=".45" fill="none" stroke-width="1.6"/><path d="M20 62 C24 40 42 28 58 30 C50 40 40 52 30 62Z" fill="#e06a2c"/><path d="M20 62 L12 70 L24 68Z" fill="#e06a2c"/>
      <circle cx="52" cy="33" r="1.6" fill="${INK}"/><path d="M34 46 q4 -2 6 2 M28 54 q4 -2 6 2" stroke="#f8c89a" stroke-width="1.6" fill="none"/><circle cx="62" cy="16" r="3.4" fill="${RED}" fill-opacity=".85"/>`,
  // 9 scoring: an abacus
  9: `<rect x="10" y="18" width="60" height="46" rx="4" fill="none" stroke="${INK}" stroke-width="3"/><path d="M10 32 H70" stroke="${INK}" stroke-width="2"/>
      ${[20, 30, 40, 50, 60].map((x, i) => `<path d="M${x} 18 V64" stroke="${INK}" stroke-opacity=".5" stroke-width="1"/><ellipse cx="${x}" cy="25" rx="4" ry="3" fill="${RED}"/><ellipse cx="${x}" cy="${i % 2 ? 40 : 48}" rx="4" ry="3" fill="#2f7a5e"/><ellipse cx="${x}" cy="${i % 2 ? 48 : 56}" rx="4" ry="3" fill="#2f7a5e"/>`).join('')}`,
  // 10 big hands: mountains above a sea of cloud
  10: `<path d="M4 60 L24 26 L34 40 L46 14 L62 42 L76 60Z" fill="${INK}" fill-opacity=".75"/><path d="M46 14 L40 30 L46 26 L50 32Z" fill="#fff" fill-opacity=".7"/>
      <path d="M4 62 C14 54 22 60 30 56 C38 52 46 60 54 56 C62 52 70 58 76 56" stroke="#efe4cc" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="66" cy="18" r="6" fill="${RED}" fill-opacity=".75"/>`,
  // 11 strategy: a pine clinging to a rock
  11: `<path d="M10 72 L28 50 L44 56 L60 44 L72 72Z" fill="${WASH}" stroke="${INK}" stroke-width="1.4"/><path d="M36 54 C34 40 40 30 52 22" stroke="${INK}" stroke-width="3.2" fill="none" stroke-linecap="round"/>
      ${[[52, 22, 16], [40, 34, 13], [56, 38, 11]].map(([x, y, w]) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="4.5" fill="#24553f"/>`).join('')}`,
  // 12 first game: the full moon over the pavilion on the pond
  12: `<circle cx="40" cy="26" r="16" fill="#f1d58a"/><path d="M18 50 Q40 36 62 50 L56 52 Q40 44 24 52Z" fill="${INK}"/><path d="M27 52 V64 M53 52 V64 M40 52 V64" stroke="${RED}" stroke-width="2.6"/>
      <path d="M14 66 H66" stroke="${INK}" stroke-width="2"/><path d="M20 72 q20 -4 40 0" stroke="${INK}" stroke-opacity=".4" fill="none" stroke-width="1.4"/><ellipse cx="40" cy="74" rx="6" ry="1.6" fill="#f1d58a" fill-opacity=".6"/>`,
};
export function lessonArtSVG(n, size = 80) {
  const art = inkMotifs[n] || inkMotifs[1];
  return `<svg class="ink-art" viewBox="0 0 80 80" width="${size}" height="${size}" aria-hidden="true">${art}</svg>`;
}

/** A square red name-seal (印章) reading e.g. 成 "done". */
export function sealSVG(ch = '成', size = 64) {
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><rect x="4" y="4" width="56" height="56" rx="6" fill="#b8392c" transform="rotate(-4 32 32)"/>
<rect x="9" y="9" width="46" height="46" rx="3" fill="none" stroke="#f6e7cf" stroke-width="2" transform="rotate(-4 32 32)"/>
<text x="32" y="44" font-size="32" text-anchor="middle" font-family="'MJ Serif TC','Noto Serif TC',serif" font-weight="800" fill="#f6e7cf" transform="rotate(-4 32 32)">${ch}</text></svg>`;
}
