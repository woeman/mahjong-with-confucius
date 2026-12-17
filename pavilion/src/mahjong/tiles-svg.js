// @ts-nocheck
// SVG mahjong tiles, drawn entirely in code. Chinese characters are real <text>
// taken from tiles.js (never images), rendered with our subset Noto Serif TC
// font (assets/fonts) with a system CJK serif fallback.
//
//   tileSVG(kind, { size, faceDown, highlighted, rotated, labels, depth, back })
//     -> SVG markup string.  size = rendered width in CSS px (height follows).
//   tileEl(kind, opts) -> <span class="tile"> element (browser only).
//
// Face artwork is drawn in a 60 x 80 coordinate box.

import { describe, isSuited, rankOf, suitOf, NUMERALS, HONOR_INFO, BONUS_INFO } from './engine/tiles.js';

export const CJK_FONT = "'MJ Serif TC','Noto Serif TC','Songti TC','STSong','Source Han Serif TC','PMingLiU','MingLiU','SimSun',serif";
const SANS = "'Avenir Next','Segoe UI',system-ui,-apple-system,Roboto,sans-serif";

export const INK = {
  red: '#b8262b',
  green: '#16704a',
  blue: '#1f4d8a',
  black: '#1e1d2a',
  gold: '#b8892f',
  ivory: '#fbf5e6',
  ivoryEdge: '#e8dcc0',
  ivoryShade: '#d9c9a5',
  jade: '#2f7a5e',
  jadeDark: '#1d5541',
  cinnabar: '#a8352c',
  cinnabarDark: '#7a2018',
};

// Global defaults that the settings screen can change (e.g. "show tile labels").
export const tileDefaults = { labels: true, back: 'jade' };
export function setTileDefaults(o) { Object.assign(tileDefaults, o); }

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// --- text helper: centre a CJK glyph at (x, y) without relying on dominant-baseline
function cjk(ch, x, y, size, fill, weight = 700, extra = '') {
  return `<text x="${x}" y="${(y + size * 0.36).toFixed(2)}" font-size="${size}" font-family="${CJK_FONT}" font-weight="${weight}" text-anchor="middle" fill="${fill}" ${extra}>${ch}</text>`;
}

// ---------------------------------------------------------------- Dots (筒)
function dot(cx, cy, r, col) {
  // An ornate coin: coloured rim, ivory ring, coloured core with petals, ivory eye.
  const petals = [];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    petals.push(`<circle cx="${(cx + Math.cos(a) * r * 0.42).toFixed(2)}" cy="${(cy + Math.sin(a) * r * 0.42).toFixed(2)}" r="${(r * 0.12).toFixed(2)}" fill="${INK.ivory}"/>`);
  }
  return `<g><circle cx="${cx}" cy="${cy}" r="${r}" fill="${col}"/>
<circle cx="${cx}" cy="${cy}" r="${(r * 0.8).toFixed(2)}" fill="${INK.ivory}"/>
<circle cx="${cx}" cy="${cy}" r="${(r * 0.66).toFixed(2)}" fill="${col}"/>
${petals.join('')}
<circle cx="${cx}" cy="${cy}" r="${(r * 0.2).toFixed(2)}" fill="${INK.ivory}"/></g>`;
}

function bigDot() {
  // 1 Dot: a large ornate medallion (green rim, red/blue rings, lotus petals).
  const cx = 30, cy = 40;
  let s = `<circle cx="${cx}" cy="${cy}" r="23" fill="${INK.green}"/>`;
  // scalloped rim
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    s += `<circle cx="${(cx + Math.cos(a) * 20.2).toFixed(2)}" cy="${(cy + Math.sin(a) * 20.2).toFixed(2)}" r="2" fill="${INK.ivory}"/>`;
  }
  s += `<circle cx="${cx}" cy="${cy}" r="17" fill="${INK.ivory}"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="15.5" fill="${INK.blue}"/>`;
  // lotus petals
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 360;
    s += `<ellipse cx="${cx}" cy="${cy - 9}" rx="3" ry="5.5" fill="${INK.ivory}" transform="rotate(${a} ${cx} ${cy})"/>`;
  }
  s += `<circle cx="${cx}" cy="${cy}" r="6.5" fill="${INK.red}"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="3.6" fill="${INK.ivory}"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="1.8" fill="${INK.red}"/>`;
  return s;
}

const B = INK.blue, G = INK.green, R = INK.red;
const DOT_LAYOUTS = {
  2: [[30, 23, 11.5, G], [30, 57, 11.5, B]],
  3: [[15, 17, 10, B], [30, 40, 10, R], [45, 63, 10, G]],
  4: [[18, 22, 10.5, B], [42, 22, 10.5, G], [18, 58, 10.5, G], [42, 58, 10.5, B]],
  5: [[16, 17, 9.5, B], [44, 17, 9.5, G], [30, 40, 9.5, R], [16, 63, 9.5, G], [44, 63, 9.5, B]],
  6: [[18, 15, 8.8, G], [42, 15, 8.8, G], [18, 46, 8.8, R], [42, 46, 8.8, R], [18, 66, 8.8, R], [42, 66, 8.8, R]],
  7: [[13, 12, 7.2, G], [30, 21, 7.2, G], [47, 30, 7.2, G], [18, 48.5, 8.2, R], [42, 48.5, 8.2, R], [18, 67, 8.2, R], [42, 67, 8.2, R]],
  8: [[18, 12.5, 8.2, B], [42, 12.5, 8.2, B], [18, 30.8, 8.2, B], [42, 30.8, 8.2, B], [18, 49.2, 8.2, B], [42, 49.2, 8.2, B], [18, 67.5, 8.2, B], [42, 67.5, 8.2, B]],
  9: [[13, 16, 7.8, B], [30, 16, 7.8, B], [47, 16, 7.8, B], [13, 40, 7.8, R], [30, 40, 7.8, R], [47, 40, 7.8, R], [13, 64, 7.8, G], [30, 64, 7.8, G], [47, 64, 7.8, G]],
};
function dotsFace(n) {
  if (n === 1) return bigDot();
  return DOT_LAYOUTS[n].map(([x, y, r, c]) => dot(x, y, r, c)).join('');
}

// ------------------------------------------------------------- Bamboo (索)
function stick(cx, cy, h, col, angle = 0) {
  const w = 6.6, x = cx - w / 2, y = cy - h / 2;
  const light = col === R ? '#e8857c' : col === B ? '#7fa6d6' : '#79c39a';
  const node = (yy) => `<rect x="${(x - 0.8).toFixed(2)}" y="${(yy - 1.1).toFixed(2)}" width="${(w + 1.6).toFixed(2)}" height="2.2" rx="1.1" fill="${col}"/><line x1="${(x + 0.6).toFixed(2)}" y1="${yy.toFixed(2)}" x2="${(x + w - 0.6).toFixed(2)}" y2="${yy.toFixed(2)}" stroke="${INK.ivory}" stroke-width="0.7"/>`;
  return `<g transform="rotate(${angle} ${cx} ${cy})"><rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w}" height="${h}" rx="3" fill="${col}"/>
<line x1="${cx}" y1="${(y + 2.5).toFixed(2)}" x2="${cx}" y2="${(y + h - 2.5).toFixed(2)}" stroke="${light}" stroke-width="1.3" stroke-linecap="round"/>
${node(y + 1.6)}${node(cy)}${node(y + h - 1.6)}</g>`;
}
const T = '#1c6a7a'; // a teal-blue used on some sticks in many HK sets
const BAMBOO_LAYOUTS = {
  2: [[30, 22, 27, T], [30, 58, 27, G]],
  3: [[30, 22, 27, T], [17, 58, 27, G], [43, 58, 27, G]],
  4: [[19, 22, 27, T], [41, 22, 27, G], [19, 58, 27, G], [41, 58, 27, T]],
  5: [[14, 22, 27, G], [46, 22, 27, T], [30, 40, 27, R], [14, 58, 27, T], [46, 58, 27, G]],
  6: [[14, 22, 27, G], [30, 22, 27, G], [46, 22, 27, G], [14, 58, 27, T], [30, 58, 27, T], [46, 58, 27, T]],
  7: [[30, 15, 21, R], [14, 40, 21, G], [30, 40, 21, G], [46, 40, 21, G], [14, 64.5, 21, T], [30, 64.5, 21, T], [46, 64.5, 21, T]],
  8: [[10.5, 22, 28, G], [23.5, 22, 28, G, 22], [36.5, 22, 28, G, -22], [49.5, 22, 28, G],
      [10.5, 58, 28, T], [23.5, 58, 28, T, -22], [36.5, 58, 28, T, 22], [49.5, 58, 28, T]],
  9: [[14, 15.5, 21, G], [30, 15.5, 21, R], [46, 15.5, 21, T], [14, 40, 21, G], [30, 40, 21, R], [46, 40, 21, T], [14, 64.5, 21, G], [30, 64.5, 21, R], [46, 64.5, 21, T]],
};

function bird() {
  // 1 Bamboo: a stylised peacock-sparrow (雀) perched on a bamboo twig.
  return `<g>
<path d="M33 46 C44 46 53 52 55 66 C50 60 45 58 39 57 Z" fill="${INK.green}"/>
<path d="M33 47 C42 50 48 58 49 72 C45 66 41 63 36 60 Z" fill="${INK.blue}"/>
<path d="M32 48 C38 54 40 63 38 74 C35 68 33 64 30 60 Z" fill="${INK.green}"/>
<circle cx="52" cy="63" r="2.6" fill="${INK.ivory}"/><circle cx="52" cy="63" r="1.4" fill="${INK.red}"/>
<circle cx="46.5" cy="68" r="2.4" fill="${INK.ivory}"/><circle cx="46.5" cy="68" r="1.3" fill="${INK.red}"/>
<circle cx="38" cy="70" r="2.2" fill="${INK.ivory}"/><circle cx="38" cy="70" r="1.2" fill="${INK.red}"/>
<path d="M17 36 C17 27 24 22 31 24 C38 26 41 34 40 42 C39 50 32 54 25 52 C19 50 16 44 17 36 Z" fill="${INK.green}"/>
<path d="M21 38 C24 31 33 31 37 37 C36 45 30 49 24 47 C21 45 20 42 21 38 Z" fill="${INK.blue}"/>
<path d="M23 39 C27 36 32 37 34 40 M23 43 C27 40 31 41 33 44" stroke="${INK.ivory}" stroke-width="1" fill="none" stroke-linecap="round"/>
<path d="M17 37 C15 43 17 49 22 52 C18 48 17 43 19 38 Z" fill="${INK.red}"/>
<path d="M15 26 C15 19 20 15 25 16 C29 17 31 21 30 25 C29 29 25 31 21 31 C18 31 15 29 15 26 Z" fill="${INK.green}"/>
<path d="M17 25 C17 22 19 20 21 20" stroke="${INK.ivory}" stroke-width="0.8" fill="none"/>
<path d="M15.5 23.5 L9 25 L15.5 27 Z" fill="${INK.gold}"/>
<circle cx="20" cy="22.8" r="2.1" fill="${INK.ivory}"/><circle cx="19.6" cy="22.8" r="1.1" fill="${INK.black}"/>
<path d="M22 16 C21 12 23 9 26 8 M24 16 C24 12 27 10 30 10 M26 17 C27 14 30 13 32 14" stroke="${INK.red}" stroke-width="1.3" fill="none" stroke-linecap="round"/>
<circle cx="26" cy="8" r="1.4" fill="${INK.red}"/><circle cx="30" cy="10" r="1.4" fill="${INK.red}"/><circle cx="32" cy="14" r="1.3" fill="${INK.red}"/>
<path d="M25 52 L23 60 M30 52 L30 60" stroke="${INK.gold}" stroke-width="1.4" stroke-linecap="round"/>
<path d="M8 61 C20 59 34 60 46 62" stroke="${INK.green}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
<path d="M14 60.2 L14 62.6 M34 60.5 L34 63" stroke="${INK.ivory}" stroke-width="0.8"/>
<path d="M10 60 C7 55 9 51 13 50 C13 54 12 57 10 60 Z" fill="${INK.green}"/>
</g>`;
}

function bambooFace(n) {
  if (n === 1) return bird();
  return BAMBOO_LAYOUTS[n].map(([x, y, h, c, a]) => stick(x, y, h, c, a || 0)).join('');
}

// --------------------------------------------------------- Characters (萬)
function charactersFace(n) {
  return cjk(NUMERALS[n], 30, 24, 27, INK.black, 800) + cjk('萬', 30, 56, 31, INK.red, 800);
}

// ------------------------------------------------------- Honours (風 / 龍)
function honourFace(k) {
  const zh = HONOR_INFO[k].zh;
  if (k === 'dW') {
    // Traditional HK white dragon: an empty blue frame (double line).
    return `<rect x="10" y="12" width="40" height="56" rx="3" fill="none" stroke="${INK.blue}" stroke-width="3.2"/>
<rect x="15" y="17" width="30" height="46" rx="1.5" fill="none" stroke="${INK.blue}" stroke-width="1.4"/>`;
  }
  const fill = k === 'dR' ? INK.red : k === 'dG' ? INK.green : INK.black;
  return cjk(zh, 30, 41, 44, fill, 800);
}

// --------------------------------------------- Flowers (花) & Seasons (季)
const BONUS_TINT = {
  f1: '#c0392f', f2: '#7d4a9e', f3: '#c48a12', f4: '#1f7a4c',
  n1: '#2e7d5b', n2: '#c0392f', n3: '#b8641c', n4: '#2c5c9a',
};
function motif(k, c) {
  // Small drawn emblem in the upper part of the face (box ~ x 8..52, y 8..46)
  switch (k) {
    case 'f1': { // plum blossom: five round petals on a branch
      let s = `<path d="M10 44 C20 38 26 32 34 22 M24 33 C30 34 36 38 42 40" stroke="#5b3a26" stroke-width="2" fill="none" stroke-linecap="round"/>`;
      const flower = (x, y, r) => {
        let f = '';
        for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; f += `<circle cx="${(x + Math.cos(a) * r).toFixed(2)}" cy="${(y + Math.sin(a) * r).toFixed(2)}" r="${(r * 0.75).toFixed(2)}" fill="${c}"/>`; }
        return f + `<circle cx="${x}" cy="${y}" r="${(r * 0.45).toFixed(2)}" fill="#f4d27a"/>`;
      };
      return s + flower(36, 19, 5) + flower(22, 32, 3.6) + flower(44, 38, 3);
    }
    case 'f2': // orchid: long arching leaves and a bloom
      return `<path d="M30 46 C24 34 16 26 8 22 M30 46 C30 32 34 22 44 14 M30 46 C36 38 44 34 52 34" stroke="#2f6b3f" stroke-width="2" fill="none" stroke-linecap="round"/>
<path d="M36 22 C32 16 34 10 38 9 C40 13 40 18 36 22 Z M36 22 C42 18 47 19 48 22 C44 25 40 25 36 22 Z M36 22 C33 26 28 27 26 25 C28 21 32 20 36 22 Z" fill="${c}"/>
<circle cx="36" cy="22" r="1.8" fill="#f4d27a"/>`;
    case 'f3': { // chrysanthemum: many narrow petals
      let s = '';
      for (let i = 0; i < 16; i++) s += `<ellipse cx="30" cy="17" rx="2" ry="8" fill="${c}" transform="rotate(${i * 22.5} 30 26)"/>`;
      return s + `<circle cx="30" cy="26" r="4.2" fill="#8a5a12"/><path d="M30 35 C29 40 28 43 26 46 M28 41 C24 40 21 41 19 44" stroke="#2f6b3f" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
    }
    case 'f4': // bamboo plant: stalk + leaves
      return `<path d="M26 46 L26 8" stroke="${c}" stroke-width="3.4" stroke-linecap="round"/><path d="M24 20 L28 20 M24 33 L28 33" stroke="${INK.ivory}" stroke-width="1"/>
<path d="M27 18 C34 12 42 11 50 12 C43 16 35 18 27 18 Z M27 30 C35 27 42 28 48 32 C41 33 34 32 27 30 Z M25 25 C18 21 12 21 8 24 C14 26 20 26 25 25 Z" fill="${c}"/>`;
    case 'n1': // spring: willow sprigs and a bud
      return `<path d="M14 8 C18 20 20 32 18 46 M30 8 C30 22 32 32 36 44" stroke="#5b3a26" stroke-width="1.4" fill="none"/>
${[14, 22, 30, 38].map((y, i) => `<ellipse cx="${i % 2 ? 22 : 12}" cy="${y}" rx="4" ry="1.6" fill="${c}" transform="rotate(${i % 2 ? 40 : -40} ${i % 2 ? 22 : 12} ${y})"/>`).join('')}
${[16, 26, 36].map((y, i) => `<ellipse cx="${i % 2 ? 38 : 26}" cy="${y}" rx="4" ry="1.6" fill="${c}" transform="rotate(${i % 2 ? 40 : -40} ${i % 2 ? 38 : 26} ${y})"/>`).join('')}
<circle cx="44" cy="16" r="5" fill="#e78a8a"/><circle cx="44" cy="16" r="2" fill="#f4d27a"/>`;
    case 'n2': // summer: lotus over water
      return `<path d="M30 40 C22 38 16 30 16 22 C22 24 27 30 30 40 Z M30 40 C38 38 44 30 44 22 C38 24 33 30 30 40 Z M30 40 C26 32 26 20 30 12 C34 20 34 32 30 40 Z" fill="${c}"/>
<path d="M10 44 C16 42 20 46 26 44 C32 42 36 46 42 44 C46 43 48 44 50 44" stroke="#2c5c9a" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
    case 'n3': { // autumn: maple leaf + full moon
      return `<circle cx="42" cy="15" r="6.5" fill="#e9c66a"/>
<path d="M24 46 L25 36 M25 36 L14 34 L18 30 L12 22 L20 24 L21 16 L25 22 L29 12 L31 22 L37 18 L35 26 L42 28 L35 32 L37 36 Z" fill="${c}"/>`;
    }
    case 'n4': { // winter: snowflake
      let s = '';
      for (let i = 0; i < 6; i++) s += `<g transform="rotate(${i * 60} 30 27)"><line x1="30" y1="27" x2="30" y2="9" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/><path d="M26 14 L30 18 L34 14" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>`;
      return s + `<circle cx="30" cy="27" r="3" fill="${c}"/>`;
    }
  }
  return '';
}
function bonusFace(k) {
  const info = BONUS_INFO[k], c = BONUS_TINT[k];
  const num = info.seat + 1;
  const isFlower = info.group === 'flower';
  // number badge top-left (flowers red, seasons blue), character bottom.
  return `${motif(k, c)}
<rect x="3.5" y="51" width="53" height="25" rx="3" fill="${isFlower ? '#f6e3dc' : '#e1e8f1'}" opacity="0.9"/>
${cjk(info.zh, 36, 63.5, 21, isFlower ? INK.red : INK.blue, 800)}
<text x="13" y="71" font-size="15" font-family="${SANS}" font-weight="800" text-anchor="middle" fill="${isFlower ? INK.red : INK.blue}">${num}</text>`;
}

// -------------------------------------------------------------- labels
/** Short beginner index printed in the tile corner, e.g. "5D", "E", "Red". */
export function tileLabel(k) {
  if (isSuited(k)) return `${rankOf(k)}${{ m: 'C', p: 'D', s: 'B' }[suitOf(k)]}`;
  return { wE: 'E', wS: 'S', wW: 'W', wN: 'N', dR: 'Red', dG: 'Grn', dW: 'WD',
    f1: 'F1', f2: 'F2', f3: 'F3', f4: 'F4', n1: 'Sea1', n2: 'Sea2', n3: 'Sea3', n4: 'Sea4' }[k] || k;
}
const LABEL_COLOR = { m: INK.red, p: INK.blue, s: INK.green };

function faceArt(k) {
  if (isSuited(k)) {
    const n = rankOf(k), s = suitOf(k);
    return s === 'm' ? charactersFace(n) : s === 'p' ? dotsFace(n) : bambooFace(n);
  }
  if (HONOR_INFO[k]) return honourFace(k);
  if (BONUS_INFO[k]) return bonusFace(k);
  throw new Error(`Unknown tile kind ${k}`);
}

function labelArt(k) {
  if (BONUS_INFO[k]) return ''; // bonus tiles already show their number large
  const txt = tileLabel(k);
  const col = isSuited(k) ? LABEL_COLOR[suitOf(k)] : INK.black;
  const w = 4.5 + txt.length * 7.4;
  return `<g class="tl"><rect x="1.6" y="1.6" width="${w.toFixed(2)}" height="13.4" rx="3.5" fill="${INK.ivory}" stroke="${col}" stroke-width="0.8"/>
<text x="${(1.6 + w / 2).toFixed(2)}" y="12.4" font-size="12" font-family="${SANS}" font-weight="800" text-anchor="middle" fill="${col}">${txt}</text></g>`;
}

// ------------------------------------------------------------ assemble
let uid = 0;
const cache = new Map();

/**
 * @param {string} kind  tile kind (e.g. 'p5'); ignored when faceDown.
 * @param {object} o  { size: px width (default 48), faceDown, highlighted, rotated, labels, depth: 'full'|'flat', back: 'jade'|'cinnabar', title }
 */
export function tileSVG(kind, o = {}) {
  const size = o.size ?? 48;
  const labels = o.labels ?? tileDefaults.labels;
  const back = o.back ?? tileDefaults.back;
  const depth = o.depth ?? 'full';
  const faceDown = !!o.faceDown;
  const key = [kind, faceDown, !!o.highlighted, !!o.rotated, labels, back, depth].join('|');
  let inner = cache.get(key);
  if (!inner) { inner = buildInner(kind, { faceDown, highlighted: !!o.highlighted, rotated: !!o.rotated, labels, back, depth }); cache.set(key, inner); }
  const { body, vw, vh } = inner;
  const h = (size * vh / vw).toFixed(1);
  const title = o.title ?? (faceDown ? 'Face-down tile' : safeName(kind));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}" width="${size}" height="${h}" role="img" aria-label="${esc(title)}" class="tile-svg">${body}</svg>`;
}
function safeName(k) { try { return describe(k).name; } catch { return k; } }

function buildInner(kind, { faceDown, highlighted, rotated, labels, back, depth }) {
  const id = `t${(uid++).toString(36)}`;
  const backCol = back === 'cinnabar' ? INK.cinnabar : INK.jade;
  const backDark = back === 'cinnabar' ? INK.cinnabarDark : INK.jadeDark;
  const d = depth === 'flat' ? 4 : 8; // visible thickness under the face
  const FW = rotated ? 80 : 60, FH = rotated ? 60 : 80;
  const vw = FW + 2, vh = FH + d + 2;
  const grad = `<defs>
<linearGradient id="${id}f" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#fffdf6"/><stop offset="0.55" stop-color="${INK.ivory}"/><stop offset="1" stop-color="#efe4c9"/></linearGradient>
<linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${backCol}"/><stop offset="1" stop-color="${backDark}"/></linearGradient>
</defs>`;
  let s = grad;
  // body: back-colour slab, then ivory thickness, then the face
  s += `<rect x="1" y="${1 + d}" width="${FW}" height="${FH}" rx="7" fill="url(#${id}b)"/>`;
  if (faceDown) {
    s += `<rect x="1" y="${1 + d / 2}" width="${FW}" height="${FH}" rx="7" fill="${backDark}"/>`;
    s += `<rect x="1" y="1" width="${FW}" height="${FH}" rx="7" fill="url(#${id}b)"/>`;
    // lattice-window motif on the back
    const cx = 1 + FW / 2, cy = 1 + FH / 2;
    s += `<rect x="7" y="7" width="${FW - 12}" height="${FH - 12}" rx="4" fill="none" stroke="#ffffff" stroke-opacity="0.22" stroke-width="1.2"/>`;
    s += `<path d="M${cx} ${cy - 12} L${cx + 12} ${cy} L${cx} ${cy + 12} L${cx - 12} ${cy} Z M${cx} ${cy - 6} L${cx + 6} ${cy} L${cx} ${cy + 6} L${cx - 6} ${cy} Z" fill="none" stroke="#f1d58a" stroke-opacity="0.55" stroke-width="1.2"/>`;
    s += `<rect x="1.6" y="1.6" width="${FW - 1.2}" height="${FH - 1.2}" rx="6.5" fill="none" stroke="#ffffff" stroke-opacity="0.25" stroke-width="1"/>`;
  } else {
    s += `<rect x="1" y="${1 + d / 2}" width="${FW}" height="${FH}" rx="7" fill="${INK.ivoryShade}"/>`;
    s += `<rect x="1" y="1" width="${FW}" height="${FH}" rx="7" fill="url(#${id}f)"/>`;
    s += `<rect x="1.6" y="1.6" width="${FW - 1.2}" height="${FH - 1.2}" rx="6.5" fill="none" stroke="#ffffff" stroke-width="1.1"/>`;
    // with the beginner label on, the artwork shrinks a little to leave the corner free
    const lab = labels ? labelArt(kind) : '';
    const art = lab ? `<g transform="translate(6.2 8.6) scale(0.88)">${faceArt(kind)}</g>${lab}` : faceArt(kind);
    s += rotated ? `<g transform="translate(1 61) rotate(-90)">${art}</g>` : `<g transform="translate(1 1)">${art}</g>`;
  }
  if (highlighted) {
    s += `<rect x="1" y="1" width="${FW}" height="${FH + d}" rx="7" fill="none" stroke="#d9a520" stroke-width="3.2"/>`;
    s += `<rect x="1" y="1" width="${FW}" height="${FH}" rx="7" fill="#f2c94c" fill-opacity="0.14"/>`;
  }
  return { body: s, vw, vh };
}

// ------------------------------------------------------------ DOM helpers
/** Create a <span class="tile"> wrapping the SVG (browser only). */
export function tileEl(kind, o = {}) {
  const el = document.createElement(o.button ? 'button' : 'span');
  el.className = 'tile' + (o.className ? ' ' + o.className : '') + (o.highlighted ? ' is-hl' : '') + (o.rotated ? ' is-rot' : '');
  if (o.button) el.type = 'button';
  el.dataset.kind = kind || '';
  if (o.tileId != null) el.dataset.id = o.tileId;
  el.innerHTML = tileSVG(kind, o);
  if (o.button) el.setAttribute('aria-label', o.faceDown ? 'Face-down tile' : safeName(kind));
  return el;
}

/** Render a row of kinds (or a meld) as HTML string. */
export function tilesRowHTML(kinds, o = {}) {
  return `<span class="tile-row">${kinds.map((k) => `<span class="tile" data-kind="${k}">${tileSVG(k, o)}</span>`).join('')}</span>`;
}

/** Every Chinese character the tiles draw (for font subsetting). */
export const TILE_GLYPHS = '一二三四五六七八九萬東南西北中發白梅蘭菊竹春夏秋冬筒索';
