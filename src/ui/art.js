// Optional painted art. Every asset is looked up at assets/art/<name>.webp then .png; if neither
// exists the element keeps its CSS/SVG fallback, so the app looks finished without any art files.
// The list of expected files lives in assets/art/README.md (and chatgpt-art-prompts.md).

// To avoid a cascade of 404s, the app first reads assets/art/manifest.json ({ "files": ["bg-home.webp", …] }),
// which `python3 assets/art/build-manifest.py` regenerates after you drop new files in.
let manifest = null;
function loadManifest() {
  return (manifest ??= fetch('assets/art/manifest.json', { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : { files: [] }))
    .then((j) => new Set(j.files || []))
    .catch(() => new Set()));
}

/** Resolve the URL of an art asset, or null when it does not exist. */
export async function artURL(name) {
  const files = await loadManifest();
  for (const ext of ['webp', 'png', 'jpg']) if (files.has(`${name}.${ext}`)) return `assets/art/${name}.${ext}`;
  return null;
}

/** Use the art as a CSS background (sets --art and .has-art) when the file exists. */
export function applyArt(el, name, { prop = '--art' } = {}) {
  artURL(name).then((url) => {
    if (!url) return;
    el.style.setProperty(prop, `url("${url}")`);
    el.classList.add('has-art');
  });
  return el;
}

/** Put an <img> for the art into `el` (replacing its fallback children) when it exists. */
export function swapInArt(el, name, alt = '') {
  artURL(name).then((url) => {
    if (!url) return;
    const img = new Image();
    img.src = url; img.alt = alt; img.className = 'art-img'; img.decoding = 'async';
    el.replaceChildren(img);
    el.classList.add('has-art');
  });
  return el;
}

/** Every art file the app will use if present (kept in sync with assets/art/README.md). */
export const ART_FILES = [
  'bg-home', 'bg-silk', 'table-felt', 'table-rosewood', 'menu-learn', 'menu-play', 'menu-scoring',
  'menu-profile', 'menu-settings', 'app-icon',
  ...['smile', 'explain', 'point', 'proud', 'thinking', 'surprised', 'laugh', 'wink', 'tea', 'cheer'].map((p) => `teacher-mei-${p}`),
  ...['plum', 'orchid', 'chrysanthemum', 'bamboo', 'crane', 'carp', 'moon', 'teapot'].map((a) => `avatar-${a}`),
];
