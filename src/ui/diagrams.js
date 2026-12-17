// Static teaching diagrams referenced by lesson steps (`diagram: id`), drawn in SVG.
import { tileSVG } from './tiles-svg.js';

const FELT = '#1f5945', WOOD = '#6b3a26', IVORY = '#fbf5e6', GOLD = '#b8892f', RED = '#a8352c', INKC = '#2b211c';
const F = "'MJ Serif TC','Noto Serif TC','Songti TC',serif";
const S = "'Avenir Next','Segoe UI',system-ui,sans-serif";

function table(inner, { hl } = {}) {
  const seat = (x, y, zh, en, who, active) => `<g>
<circle cx="${x}" cy="${y}" r="30" fill="${active ? RED : IVORY}" stroke="${GOLD}" stroke-width="3"/>
<text x="${x}" y="${y + 10}" font-size="28" font-family="${F}" font-weight="800" text-anchor="middle" fill="${active ? IVORY : INKC}">${zh}</text>
<text x="${x}" y="${y + 50}" font-size="15" font-family="${S}" font-weight="700" text-anchor="middle" fill="${INKC}">${en}</text>
${who ? `<text x="${x}" y="${y + 68}" font-size="13" font-family="${S}" text-anchor="middle" fill="#6b5a4c">${who}</text>` : ''}</g>`;
  return `<svg viewBox="0 0 420 420" xmlns="http://www.w3.org/2000/svg" role="img">
<rect x="90" y="90" width="240" height="240" rx="18" fill="${WOOD}"/><rect x="104" y="104" width="212" height="212" rx="10" fill="${FELT}"/>
${inner}
${seat(210, 348, '東', 'East', 'you', hl === 'E')}
${seat(372, 196, '南', 'South', 'on your right', hl === 'S')}
${seat(210, 40, '西', 'West', 'opposite', hl === 'W')}
${seat(48, 196, '北', 'North', 'on your left', hl === 'N')}
</svg>`;
}

const arrowDefs = `<defs><marker id="dArr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="${GOLD}"/></marker></defs>`;

export const DIAGRAMS = {
  'table-seats': () => table(`<text x="210" y="216" font-size="16" font-family="${S}" fill="#cfe3d8" text-anchor="middle">the table</text>`),
  'turn-order': () => table(`${arrowDefs}<g fill="none" stroke="${GOLD}" stroke-width="5" marker-end="url(#dArr)" stroke-linecap="round">
<path d="M250 290 Q290 280 296 236"/><path d="M296 176 Q290 132 250 126"/><path d="M170 126 Q130 132 124 176"/><path d="M124 236 Q130 280 170 290"/></g>
<text x="210" y="205" font-size="15" font-family="${S}" font-weight="700" fill="#f6e8cf" text-anchor="middle">counter-</text>
<text x="210" y="224" font-size="15" font-family="${S}" font-weight="700" fill="#f6e8cf" text-anchor="middle">clockwise</text>`),
  'claim-left': () => table(`${arrowDefs}<path d="M86 230 Q120 300 176 330" fill="none" stroke="${GOLD}" stroke-width="5" marker-end="url(#dArr)"/>
<rect x="118" y="170" width="184" height="58" rx="10" fill="rgba(0,0,0,.25)"/>
<text x="210" y="195" font-size="15" font-family="${S}" font-weight="700" fill="#f6e8cf" text-anchor="middle">Chow only from</text>
<text x="210" y="216" font-size="15" font-family="${S}" font-weight="700" fill="#f6e8cf" text-anchor="middle">the player on your left</text>`, { hl: 'N' }),
  wall: () => {
    let s = `<svg viewBox="0 0 420 420" xmlns="http://www.w3.org/2000/svg" role="img"><rect x="0" y="0" width="420" height="420" rx="18" fill="${FELT}"/>`;
    const t = (x, y, w, hgt) => `<rect x="${x}" y="${y}" width="${w}" height="${hgt}" rx="2.5" fill="#2f7a5e" stroke="#e9dcc0" stroke-width="1.5"/>`;
    for (let i = 0; i < 16; i++) {
      if (!(i === 9 || i === 10)) s += t(62 + i * 18, 330, 16, 22) + t(62 + i * 18, 324, 16, 22); // bottom wall (gap = break)
      s += t(62 + i * 18, 70, 16, 22) + t(62 + i * 18, 64, 16, 22);
      s += t(30, 90 + i * 15, 22, 14) + t(30, 84 + i * 15, 22, 14);
      s += t(368, 90 + i * 15, 22, 14) + t(368, 84 + i * 15, 22, 14);
    }
    s += `<path d="M232 316 L232 290 L262 290" fill="none" stroke="${GOLD}" stroke-width="3"/>
<text x="210" y="190" font-size="17" font-family="${S}" font-weight="700" fill="#f6e8cf" text-anchor="middle">Four walls, each 2 tiles high</text>
<text x="210" y="214" font-size="15" font-family="${S}" fill="#cfe3d8" text-anchor="middle">Tiles are dealt from the gap (the "break")</text>
<text x="268" y="284" font-size="14" font-family="${S}" fill="#f2d68a">draw from here</text></svg>`;
    return s;
  },
  'hand-anatomy': () => {
    const groups = [['m1', 'm2', 'm3'], ['p4', 'p5', 'p6'], ['s7', 's7', 's7'], ['dR', 'dR', 'dR'], ['wE', 'wE']];
    const labels = ['set', 'set', 'set', 'set', 'pair'];
    let x = 6, out = '';
    groups.forEach((g, gi) => {
      const x0 = x;
      g.forEach((k) => { out += `<g transform="translate(${x} 10)">${tileSVG(k, { size: 26, labels: false }).replace('<svg ', '<svg x="0" y="0" ')}</g>`; x += 26.5; });
      out += `<path d="M${x0 + 2} 64 L${x0 + 2} 72 L${x - 2.5} 72 L${x - 2.5} 64" fill="none" stroke="${gi === 4 ? RED : GOLD}" stroke-width="2.2"/>
<text x="${(x0 + x) / 2}" y="90" font-size="13" font-family="${S}" font-weight="700" text-anchor="middle" fill="${gi === 4 ? RED : '#7a561a'}">${labels[gi]}</text>`;
      x += 8;
    });
    return `<svg viewBox="0 0 ${x} 100" xmlns="http://www.w3.org/2000/svg" role="img" style="background:${IVORY};border-radius:12px">${out}</svg>`;
  },
  'wind-compass': () => `<svg viewBox="0 0 440 230" xmlns="http://www.w3.org/2000/svg" role="img">
<g transform="translate(110 112)"><circle r="86" fill="${IVORY}" stroke="${GOLD}" stroke-width="3"/>
<path d="M0 -70 L10 0 L0 70 L-10 0 Z" fill="${RED}" opacity=".85"/><path d="M-70 0 L0 -8 L70 0 L0 8 Z" fill="#5d4b40" opacity=".6"/>
<text y="-48" font-size="20" font-family="${S}" font-weight="800" text-anchor="middle" fill="${INKC}">N</text>
<text y="60" font-size="20" font-family="${S}" font-weight="800" text-anchor="middle" fill="${INKC}">S</text>
<text x="56" y="7" font-size="20" font-family="${S}" font-weight="800" text-anchor="middle" fill="${INKC}">E</text>
<text x="-56" y="7" font-size="20" font-family="${S}" font-weight="800" text-anchor="middle" fill="${INKC}">W</text>
<text y="112" font-size="14" font-family="${S}" text-anchor="middle" fill="#5d4b40">a map compass</text></g>
<g transform="translate(330 112)"><rect x="-80" y="-80" width="160" height="160" rx="12" fill="${FELT}" stroke="${WOOD}" stroke-width="8"/>
<text y="-46" font-size="26" font-family="${F}" font-weight="800" text-anchor="middle" fill="#f6e8cf">西</text>
<text y="66" font-size="26" font-family="${F}" font-weight="800" text-anchor="middle" fill="#f2d68a">東</text>
<text x="56" y="9" font-size="26" font-family="${F}" font-weight="800" text-anchor="middle" fill="#f6e8cf">南</text>
<text x="-56" y="9" font-size="26" font-family="${F}" font-weight="800" text-anchor="middle" fill="#f6e8cf">北</text>
<text y="5" font-size="12" font-family="${S}" text-anchor="middle" fill="#cfe3d8">you = East</text>
<text y="112" font-size="14" font-family="${S}" text-anchor="middle" fill="#5d4b40">the mahjong table</text></g>
<text x="220" y="20" font-size="14" font-family="${S}" font-weight="700" text-anchor="middle" fill="${RED}">East and West are swapped!</text></svg>`,
};

export function diagramSVG(id) { return DIAGRAMS[id] ? DIAGRAMS[id]() : ''; }
