// Regenerate the PWA icons from SVG with Playwright:  node assets/icons/make-icons.cjs
// (needs `playwright` + Chromium; the font is loaded from assets/fonts so 中 renders identically everywhere)
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const dir = __dirname;
const font = fs.readFileSync(path.join(dir, '../fonts/mj-serif-tc.woff2')).toString('base64');

function iconSVG({ maskable }) {
  // maskable: full-bleed background, tile inside the 80% safe zone
  const s = maskable ? 0.62 : 0.74;
  const tw = 512 * s * 0.74, th = 512 * s;
  const x = (512 - tw) / 2, y = (512 - th) / 2 - 6;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
<defs>
 <radialGradient id="bg" cx="0.5" cy="0.35" r="0.8"><stop offset="0" stop-color="#7a3a28"/><stop offset="1" stop-color="#3a1a12"/></radialGradient>
 <linearGradient id="face" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="#fffdf6"/><stop offset="0.6" stop-color="#fbf5e6"/><stop offset="1" stop-color="#ecdfc1"/></linearGradient>
 <style>@font-face{font-family:MJ;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:200 900}</style>
</defs>
<rect width="512" height="512" rx="${maskable ? 0 : 112}" fill="url(#bg)"/>
${maskable ? '' : '<rect x="18" y="18" width="476" height="476" rx="96" fill="none" stroke="#e9cf8e" stroke-opacity=".55" stroke-width="5"/>'}
<rect x="${x}" y="${y + 22}" width="${tw}" height="${th}" rx="${tw * 0.12}" fill="#2f7a5e"/>
<rect x="${x}" y="${y + 11}" width="${tw}" height="${th}" rx="${tw * 0.12}" fill="#d9c9a5"/>
<rect x="${x}" y="${y}" width="${tw}" height="${th}" rx="${tw * 0.12}" fill="url(#face)"/>
<text x="256" y="${y + th * 0.5 + th * 0.24}" font-size="${th * 0.66}" font-family="MJ, serif" font-weight="800" text-anchor="middle" fill="#b8262b">中</text>
</svg>`;
}

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 512, height: 512 } });
  const jobs = [['icon-512.png', 512, false], ['icon-192.png', 192, false], ['icon-maskable-512.png', 512, true], ['icon-maskable-192.png', 192, true], ['apple-touch-icon.png', 180, true]];
  fs.writeFileSync(path.join(dir, 'icon.svg'), iconSVG({ maskable: false }));
  for (const [name, size, maskable] of jobs) {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<html><body style="margin:0;background:transparent">${iconSVG({ maskable }).replace('width="512" height="512"', `width="${size}" height="${size}"`)}</body></html>`);
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(dir, name), omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
    console.log('wrote', name);
  }
  await b.close();
})();
