#!/usr/bin/env node
// Bundles the whole app into ONE self-contained HTML file (dist/mahjong.html): every script, style, font,
// portrait, garden picture and 3D model is inlined. Usage: node assets/build-single.cjs
// How it works: each ES module is turned into a data: URL and listed in an import map under a bare name
// (@mj/src/...), with its relative imports rewritten to those names. Asset requests (fetch and <img src>)
// are answered from an embedded table. Offline install (service worker) is not available in one file.
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p));
const walk = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const MIME = { '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const dataURL = (p) => `data:${MIME[path.extname(p)] || 'application/octet-stream'};base64,${read(p).toString('base64')}`;

// 1. modules
const imports = {};
for (const f of walk('src').filter((f) => f.endsWith('.js'))) {
  const dir = path.posix.dirname(f.split(path.sep).join('/'));
  let code = read(f).toString('utf8');
  code = code.replace(/(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"\n]+?)\2/g,
    (m, pre, q, spec) => `${pre}${q}@mj/${path.posix.normalize(path.posix.join(dir, spec))}${q}`);
  imports[`@mj/${f.split(path.sep).join('/')}`] = `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
}

// 2. assets answered from memory
const assetFiles = [
  ...walk('assets/portraits'), ...walk('assets/garden'), 'assets/music/tracks.json', 'assets/art/manifest.json',
  ...walk('assets/models').filter((f) => f.endsWith('.glb')),
  ...walk('assets/music').filter((f) => f.endsWith('.mp3')),
  ...walk('assets/art').filter((f) => /\.(webp|png|jpg)$/.test(f)),
].map((f) => f.split(path.sep).join('/'));
const assets = Object.fromEntries(assetFiles.map((f) => [f, dataURL(f)]));

// 3. styles, with their url(...) inlined
const css = ['styles/base.css', 'styles/screens.css', 'styles/play.css', 'styles/garden.css', 'styles/family.css'].map((f) =>
  read(f).toString('utf8').replace(/url\((['"]?)\.\.\/(assets\/[^'")]+)\1\)/g, (m, q, p) => `url("${dataURL(p)}")`)).join('\n');

// 4. page
const shim = `
(() => {
  const A = ${JSON.stringify(assets)};
  const blobs = {};
  const toBlob = (k) => blobs[k] || (blobs[k] = (() => { const [h, b] = A[k].split(','); const bin = atob(b); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: h.slice(5, -7) }); })());
  const key = (url) => { try { const u = new URL(url, location.href); const i = u.pathname.indexOf('/assets/'); return i >= 0 ? decodeURIComponent(u.pathname.slice(i + 1)) : null; } catch { return null; } };
  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const k = key(typeof input === 'string' ? input : input.url);
    if (k && A[k]) return Promise.resolve(new Response(toBlob(k), { status: 200, headers: { 'Content-Type': toBlob(k).type } }));
    if (k) return Promise.resolve(new Response('', { status: 404 }));
    return realFetch(input, init);
  };
  const urls = {};
  const fix = (img) => { const s = img.getAttribute('src'); const k = s && !s.startsWith('data:') && !s.startsWith('blob:') ? key(s) : null; if (k && A[k]) img.src = urls[k] || (urls[k] = URL.createObjectURL(toBlob(k))); };
  new MutationObserver((ms) => { for (const m of ms) {
    if (m.type === 'attributes') { if (m.target.tagName === 'IMG') fix(m.target); continue; }
    for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.tagName === 'IMG') fix(n); n.querySelectorAll?.('img').forEach(fix); }
  } }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  // answer <img src="assets/..."> before the browser asks the network for it
  const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', { configurable: true, get() { return d.get.call(this); },
    set(v) { const k = typeof v === 'string' && !v.startsWith('blob:') && !v.startsWith('data:') ? key(v) : null; d.set.call(this, k && A[k] ? (urls[k] || (urls[k] = URL.createObjectURL(toBlob(k)))) : v); } });
  const sa = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (n, v) { if (this.tagName === 'IMG' && n === 'src') { this.src = v; return; } return sa.call(this, n, v); };
  window.__MJ_SINGLE__ = true;
})();`;

let html = read('index.html').toString('utf8');
html = html.replace(/\s*<link rel="manifest"[^>]*>/, '')
  .replace(/<link rel="icon"[^>]*>/, `<link rel="icon" type="image/png" href="${dataURL('assets/icons/icon-192.png')}">`)
  .replace(/<link rel="apple-touch-icon"[^>]*>/, `<link rel="apple-touch-icon" href="${dataURL('assets/icons/apple-touch-icon.png')}">`)
  .replace(/\s*<link rel="preload"[^>]*>/, '')
  .replace(/\s*<link rel="stylesheet"[^>]*>/g, '')
  .replace('</head>', `<style>\n${css}\n</style>\n<script>${shim}</script>\n<script type="importmap">${JSON.stringify({ imports })}</script>\n</head>`)
  .replace(/<script type="module" src="src\/ui\/app.js"><\/script>/, `<script type="module">import '@mj/src/ui/app.js';</script>`);
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/mahjong.html'), html);
console.log(`dist/mahjong.html: ${(html.length / 1048576).toFixed(1)} MB, ${Object.keys(imports).length} modules, ${assetFiles.length} assets`);
