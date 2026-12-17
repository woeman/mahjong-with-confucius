// More of the garden: the things that make it feel lived in and alive. All built in code.
//   moon bridge (拱橋) whose reflection completes a full circle · distant pagoda (塔) · pines (松) ·
//   stone lanterns (石燈) that glow at night · a rockery waterfall · reeds · standing lotus (荷) ·
//   a little boat (小舟) drifting · a pair of mandarin ducks (鴛鴦) · floating lotus lanterns (河燈) at night ·
//   dragonflies and butterflies by day · koi that leap now and then · incense smoke (香) · a tea set ·
//   wind bells (風鈴) under the eaves · the pavilion's name board (湖心亭) and couplet (對聯) ·
//   a heron (蒼鷺) fishing in the shallows · frogs on the stones · swallows (燕子) skimming the pond · tea steam.
import * as THREE from '../vendor/three/three.module.min.js';
import { bake } from './garden-bake.js';

const TAU = Math.PI * 2;
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = mulberry(4242);
const rr = (a, b) => a + (b - a) * R();
const lam = (c, extra = {}) => new THREE.MeshLambertMaterial({ color: c, ...extra });
const STONE = 0xb8b0a0, LACQUER = 0x9e2a20, LACQUER_D = 0x6d1a13, GOLD = 0xc9a04a;

// ------------------------------------------------------------------------------------------------ text boards
/** Gold characters carved into black lacquer, drawn on a canvas once the bundled font has loaded. */
function boardTexture(text, { vertical = false, w = 512, h = 128 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const draw = () => {
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#1d1410'); grd.addColorStop(1, '#2c1d16');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c9a04a'; g.lineWidth = Math.max(4, w * 0.012); g.strokeRect(g.lineWidth, g.lineWidth, w - g.lineWidth * 2, h - g.lineWidth * 2);
    g.fillStyle = '#e8c477'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 4; g.shadowOffsetY = 2;
    const chars = [...text];
    if (vertical) {
      const size = Math.min(w * 0.72, (h * 0.9) / chars.length);
      g.font = `600 ${size}px "MJ Serif TC", "Noto Serif TC", serif`;
      chars.forEach((ch, i) => g.fillText(ch, w / 2, h * 0.05 + size * (i + 0.5)));
    } else {
      const size = Math.min(h * 0.68, (w * 0.86) / chars.length);
      g.font = `700 ${size}px "MJ Serif TC", "Noto Serif TC", serif`;
      chars.forEach((ch, i) => g.fillText(ch, w / 2 + (i - (chars.length - 1) / 2) * size * 1.15, h / 2));
    }
    tex.needsUpdate = true;
  };
  draw();
  try { document.fonts?.load('600 40px "MJ Serif TC"').then(draw, () => {}); } catch { /* old browsers */ }
  return tex;
}

// ------------------------------------------------------------------------------------------------ builders
function moonBridge() {
  // a semicircular stone arch; on still water its reflection makes the full moon (月) shape
  const G = new THREE.Group();
  const r = 2.4, thick = 0.32, width = 1.5;
  const shape = new THREE.Shape();
  shape.moveTo(-r - 1.4, 0); shape.lineTo(-r - 1.4, 0.35);
  shape.quadraticCurveTo(-r * 0.7, r + 0.45, 0, r + thick + 0.18);
  shape.quadraticCurveTo(r * 0.7, r + 0.45, r + 1.4, 0.35); shape.lineTo(r + 1.4, 0);
  const hole = new THREE.Path(); hole.absarc(0, 0, r, 0, Math.PI, false); hole.lineTo(-r, 0); shape.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false, curveSegments: 40 });
  g.translate(0, 0, -width / 2);
  G.add(new THREE.Mesh(g, lam(0xc9c1b0)));
  // carved balustrade along both sides
  for (const side of [-1, 1]) {
    const pts = []; for (let i = 0; i <= 24; i++) { const x = -r - 1.2 + (i / 24) * (2 * r + 2.4); const t = x / (r + 1.4); pts.push(new THREE.Vector3(x, (r + thick + 0.18) * (1 - t * t) * 0.98 + 0.4, side * width * 0.46)); }
    G.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.05, 6), lam(0xd8d0c0)));
    for (let i = 1; i < 12; i++) { const p = pts[Math.round(i * 2)]; const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.4, 0.08), lam(0xbdb5a5)); post.position.set(p.x, p.y - 0.2, p.z); G.add(post); }
  }
  return G;
}

function pagoda() {
  const G = new THREE.Group();
  const wall = lam(0xe6dccb), roof = lam(0x3a4448), red = lam(0x8e3a2a);
  let y = 0;
  for (let i = 0; i < 7; i++) {
    const w = 3.2 - i * 0.34, h = 2.0 - i * 0.12;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.5, w * 0.52, h, 8), i % 2 ? wall : red); body.position.y = y + h / 2; G.add(body);
    const eave = new THREE.Mesh(new THREE.ConeGeometry(w * 0.95, 0.9, 8, 1, true), roof); eave.position.y = y + h + 0.25; G.add(eave);
    y += h + 0.35;
  }
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.25, 3, 8), lam(GOLD)); spire.position.y = y + 1.2; G.add(spire);
  return G;
}

function pine(scale = 1) {
  // gnarled trunk with flat, layered canopy pads, the classic garden pine
  const G = new THREE.Group();
  const bark = lam(0x4a3a30), needle = lam(0x2f5a3a), needle2 = lam(0x3b6b44);
  const pts = [[0, -0.2, 0], [0.3, 1.4, 0.1], [-0.4, 2.8, 0.2], [0.6, 4.2, -0.2], [0.2, 5.4, 0]].map((p) => new THREE.Vector3(...p));
  G.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.24, 7), bark));
  const pads = [[-1.6, 2.9, 0.4, 1.5], [1.7, 3.6, -0.3, 1.6], [-0.9, 4.6, -0.5, 1.3], [1.0, 5.2, 0.4, 1.1], [0.2, 5.9, 0, 1.0], [2.4, 2.6, 0.6, 1.0]];
  for (const [x, y, z, s] of pads) {
    const br = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.2, y - 0.3, 0), new THREE.Vector3(x * 0.6, y - 0.1, z * 0.6), new THREE.Vector3(x, y, z)]), 8, 0.07, 5), bark); G.add(br);
    const pad = new THREE.Mesh(new THREE.SphereGeometry(s, 12, 6), R() > 0.5 ? needle : needle2); pad.scale.set(1, 0.32, 0.85); pad.position.set(x, y + 0.12, z); G.add(pad);
  }
  G.scale.setScalar(scale);
  return G;
}

function stoneLantern(haloMat) {
  const G = new THREE.Group(); const m = lam(0xa9a294), dark = lam(0x7d776c);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.25, 6), dark); base.position.y = 0.12;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.9, 8), m); post.position.y = 0.7;
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.3, 0.14, 6), m); plat.position.y = 1.2;
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.42), m); box.position.y = 1.46;
  const light = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.44), new THREE.MeshLambertMaterial({ color: 0x3a2a1a, emissive: 0xffa050, emissiveIntensity: 0 }));
  light.position.y = 1.46; const light2 = light.clone(); light2.rotation.y = Math.PI / 2;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.32, 6), dark); roof.position.y = 1.82;
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), m); tip.position.y = 2.03;
  G.add(base, post, plat, box, light, light2, roof, tip);
  const halo = new THREE.Sprite(haloMat(0xffb070)); halo.scale.set(1.6, 1.6, 1); halo.position.y = 1.46; G.add(halo);
  return { group: G, glowMat: light.material, halo };
}

function waterfall() {
  // a rockery (假山) with a thin ribbon of falling water and a foaming pool
  const G = new THREE.Group();
  const rock = lam(0x8f8a80), rock2 = lam(0x77736b);
  const geo = (seed) => { const g = new THREE.IcosahedronGeometry(1, 2); const rnd = mulberry(seed), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + 0.25 * Math.sin(v.x * 3 + rnd() * 6) * Math.sin(v.y * 2.5)); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
  const stack = [[0, 1.4, -0.6, 1.8, 2.2, 1.4], [-1.6, 0.9, -0.2, 1.3, 1.5, 1.2], [1.5, 1.0, -0.3, 1.2, 1.7, 1.1], [0.4, 3.1, -0.9, 1.3, 1.3, 1.1], [-0.9, 2.6, -0.8, 1.0, 1.2, 0.9]];
  stack.forEach(([x, y, z, sx, sy, sz], i) => { const m = new THREE.Mesh(geo(70 + i), i % 2 ? rock : rock2); m.position.set(x, y, z); m.scale.set(sx, sy, sz); G.add(m); });
  const fallG = new THREE.PlaneGeometry(0.7, 3.4, 1, 20); fallG.translate(0, 1.7, 0);
  const fallM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uLight: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; p.z += sin(uv.y * 6.0) * 0.05 + (1.0 - uv.y) * (1.0 - uv.y) * 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float uTime; uniform float uLight; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        float streak = h(vec2(floor(vUv.x * 18.0), 0.0));
        float flow = fract(vUv.y * 3.0 + uTime * (1.2 + streak) + streak * 4.0);
        float a = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x) * (0.45 + 0.4 * smoothstep(0.3, 1.0, flow));
        gl_FragColor = vec4(vec3(0.86, 0.93, 0.96) * uLight, a * 0.85);
      }` });
  const fall = new THREE.Mesh(fallG, fallM); fall.position.set(0.1, -0.05, 0.75); G.add(fall);
  const foam = new THREE.Mesh(new THREE.CircleGeometry(1.0, 24), new THREE.MeshBasicMaterial({ color: 0xe8f0f0, transparent: true, opacity: 0.45, depthWrite: false }));
  foam.rotation.x = -Math.PI / 2; foam.position.set(0.1, 0.03, 1.1); G.add(foam);
  return { group: G, mat: fallM, foam };
}

function reeds(quality, swayMaterial) {
  const n = quality === 'low' ? 140 : 360;
  const g = new THREE.PlaneGeometry(0.05, 1, 1, 4); g.translate(0, 0.5, 0);
  const m = swayMaterial(0x7d9a4a, 0.06, { side: THREE.DoubleSide });
  const im = new THREE.InstancedMesh(g, m, n);
  const headG = new THREE.CylinderGeometry(0.035, 0.035, 0.2, 5); headG.translate(0, 0.1, 0);
  const heads = new THREE.InstancedMesh(headG, lam(0x6b4228), Math.floor(n / 4));
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(); let hi = 0;
  const clusters = [2.9, 3.6, 4.4, 5.6, 0.2, -0.5];
  for (let i = 0; i < n; i++) {
    const a = clusters[i % clusters.length] + rr(-0.12, 0.12), d = rr(14.4, 15.8);
    const h = rr(1.0, 2.0);
    p.set(Math.cos(a) * d, -0.1, Math.sin(a) * d); q.setFromEuler(new THREE.Euler(rr(-0.15, 0.15), rr(0, TAU), rr(-0.15, 0.15))); s.set(1, h, 1);
    M.compose(p, q, s); im.setMatrixAt(i, M);
    if (i % 4 === 0 && hi < heads.count) { const top = new THREE.Vector3(0, h * 0.92, 0).applyQuaternion(q).add(p); M.compose(top, q, new THREE.Vector3(1, 1, 1)); heads.setMatrixAt(hi++, M); }
  }
  const G = new THREE.Group(); G.add(im, heads);
  return { group: G, mat: m };
}

function standingLotus(quality) {
  // tall lotus leaves and flowers rising above the water (荷花), in a few clumps
  const G = new THREE.Group();
  const leafG = new THREE.SphereGeometry(0.55, 18, 6, 0, TAU, 0, 0.9); leafG.scale(1, 0.35, 1);
  const leafM = lam(0x4f8a3a, { side: THREE.DoubleSide }), stemM = lam(0x5f7f3a);
  const petalG = new THREE.SphereGeometry(0.12, 8, 6); petalG.scale(0.5, 1.5, 0.3); petalG.translate(0, 0.16, 0);
  const pink = lam(0xf4a7bb, { emissive: 0x401520 }), white = lam(0xfbe6ee, { emissive: 0x302020 });
  const clumps = [[-7.5, -3.5], [6.5, -6.5], [-4.5, 8.5], [9.5, 3.0], [-10, 3.5]].slice(0, quality === 'low' ? 3 : 5);
  const flowers = [];
  for (const [cx, cz] of clumps) {
    for (let i = 0; i < 6; i++) {
      const x = cx + rr(-1.2, 1.2), z = cz + rr(-1.2, 1.2), h = rr(0.5, 1.3);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, h, 5), stemM); stem.position.set(x, h / 2 - 0.05, z); G.add(stem);
      const leaf = new THREE.Mesh(leafG, leafM); leaf.position.set(x, h, z); leaf.rotation.set(rr(-0.3, 0.3), rr(0, TAU), rr(-0.3, 0.3)); leaf.scale.setScalar(rr(0.7, 1.2)); G.add(leaf);
    }
    for (let i = 0; i < 2; i++) {
      const x = cx + rr(-0.8, 0.8), z = cz + rr(-0.8, 0.8), h = rr(1.0, 1.6);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, h, 5), stemM); stem.position.set(x, h / 2 - 0.05, z); G.add(stem);
      const f = new THREE.Group();
      for (let k = 0; k < 11; k++) { const pm = new THREE.Mesh(petalG, k < 7 ? pink : white); pm.rotation.set(k < 7 ? 0.55 : 0.25, (k % 7) * TAU / 7 + (k >= 7 ? 0.4 : 0), 0, 'YXZ'); f.add(pm); }
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.06, 10), lam(0xe0c050)); pod.position.y = 0.08; f.add(pod);
      bake(f); f.position.set(x, h, z); f.scale.setScalar(1.6); G.add(f); flowers.push({ f, ph: rr(0, TAU) });
    }
  }
  return { group: G, flowers };
}

function boat(haloMat) {
  const G = new THREE.Group();
  const prof = []; for (let i = 0; i <= 8; i++) { const t = i / 8; prof.push(new THREE.Vector2(0.05 + Math.sin(t * Math.PI * 0.5) * 0.55, -0.25 + t * 0.4)); }
  const hull = new THREE.Mesh(new THREE.LatheGeometry(prof, 16, 0, Math.PI), lam(0x6b4a30, { side: THREE.DoubleSide }));
  hull.rotation.z = Math.PI / 2; hull.scale.set(1, 3.2, 1); hull.rotation.y = 0; hull.rotation.x = Math.PI;
  G.add(hull);
  // a woven canopy (烏篷) in the middle
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 14, 1, true, 0, Math.PI), lam(0x2e2a24, { side: THREE.DoubleSide }));
  canopy.rotation.z = Math.PI / 2; canopy.position.y = 0.12; G.add(canopy);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.6, 4), lam(0x3a2a1a)); pole.position.set(1.4, 0.5, 0); pole.rotation.z = 0.5; G.add(pole);
  const lan = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshLambertMaterial({ color: 0xd8382a, emissive: 0xff6030, emissiveIntensity: 0.4 }));
  lan.position.set(1.85, 1.0, 0); lan.scale.y = 1.3; G.add(lan);
  const halo = new THREE.Sprite(haloMat()); halo.scale.set(0.9, 0.9, 1); halo.position.copy(lan.position); G.add(halo);
  return { group: G, lanMat: lan.material, halo };
}

function duck(male) {
  const G = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), lam(male ? 0xb5652e : 0x8a7560)); body.scale.set(1.5, 0.75, 1);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 6), lam(male ? 0x3a3020 : 0x6e5e4c)); tail.rotation.z = Math.PI / 2 + 0.5; tail.position.set(-0.24, 0.05, 0);
  const neck = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), lam(male ? 0xf2efe6 : 0x8a7560)); neck.position.set(0.2, 0.13, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), lam(male ? 0x2f6a5a : 0x7a6a58)); head.position.set(0.24, 0.2, 0);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.08, 6), lam(male ? 0xd8402a : 0x50483e)); beak.rotation.z = -Math.PI / 2; beak.position.set(0.32, 0.19, 0);
  G.add(body, tail, neck, head, beak);
  if (male) { // the drake's orange "sail" feathers
    for (const s of [-1, 1]) { const sail = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), lam(0xe08a2a)); sail.position.set(-0.05, 0.12, s * 0.09); sail.rotation.x = s * 0.4; G.add(sail); }
  }
  return G;
}

function riverLantern(haloMat) {
  // a paper lotus lantern with a candle, set afloat at night
  const G = new THREE.Group();
  const petal = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), new THREE.MeshLambertMaterial({ color: 0xffd0d8, emissive: 0xff9070, emissiveIntensity: 0 }));
  petal.geometry.scale(0.6, 1.2, 0.3); petal.geometry.translate(0, 0.08, 0);
  const mats = [petal.material];
  for (let k = 0; k < 8; k++) { const p = new THREE.Mesh(petal.geometry, petal.material); p.rotation.set(0.6, k * TAU / 8, 0, 'YXZ'); G.add(p); }
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.03, 10), lam(0x7fae6a)); G.add(base);
  const halo = new THREE.Sprite(haloMat(0xffb070)); halo.scale.set(0.9, 0.9, 1); halo.position.y = 0.12; G.add(halo);
  return { group: G, mats, halo };
}

function heron() {
  // a grey heron (蒼鷺) standing in the shallows; now and then it stalks a step or strikes at a fish
  const G = new THREE.Group();
  const grey = lam(0xb9bec4), white = lam(0xe9ebe6), dark = lam(0x3b3f46), bill = lam(0xd9a640);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), grey); body.scale.set(1.6, 0.85, 0.85); body.position.y = 0.95; body.rotation.z = 0.35;
  const wing = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 6), dark); wing.scale.set(1.5, 0.5, 0.95); wing.position.set(-0.08, 0.98, 0); wing.rotation.z = 0.4;
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.25, 6), dark); tail.rotation.z = Math.PI / 2 + 0.7; tail.position.set(-0.34, 0.86, 0);
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.82, 4), lam(0x8a7a50)); leg.position.set(0.02, 0.43, s * 0.05); G.add(leg); }
  const neck = new THREE.Group(); neck.position.set(0.22, 1.05, 0);
  const n1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.32, 6), white); n1.position.y = 0.14; n1.rotation.z = -0.35; neck.add(n1);
  const headG = new THREE.Group(); headG.position.set(0.1, 0.3, 0); neck.add(headG);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), white); head.scale.set(1.3, 0.9, 0.9); headG.add(head);
  const crest = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.16, 4), dark); crest.rotation.z = Math.PI / 2 + 0.3; crest.position.set(-0.1, 0.02, 0); headG.add(crest);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.2, 5), bill); beak.rotation.z = -Math.PI / 2; beak.position.set(0.15, -0.01, 0); headG.add(beak);
  G.add(body, wing, tail, neck);
  return { group: G, neck, headG };
}

function frog() {
  const G = new THREE.Group(), m = lam(0x5b7f3a), belly = lam(0xc8c890);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), m); b.scale.set(1.3, 0.75, 1.1); b.position.y = 0.05; G.add(b);
  const bl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), belly); bl.scale.set(1.2, 0.5, 1); bl.position.set(0.02, 0.03, 0); G.add(bl);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), m); eye.position.set(0.05, 0.1, s * 0.04); G.add(eye);
    const pup = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 4), lam(0x101010)); pup.position.set(0.065, 0.11, s * 0.045); G.add(pup);
    const leg = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), m); leg.scale.set(1.6, 0.6, 0.8); leg.position.set(-0.06, 0.025, s * 0.07); G.add(leg);
  }
  return G;
}

function swallows() {
  // two swallows (燕子) swooping low over the pond by day, dipping to drink
  const make = () => {
    const G = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: 0x1c2230, side: THREE.DoubleSide });
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.22, 6), m); body.rotation.z = -Math.PI / 2; G.add(body);
    const throat = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), lam(0xa8402a)); throat.position.x = 0.09; G.add(throat);
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute([0.05, 0, 0, -0.06, 0, 0, -0.04, 0, 0.32], 3)); wg.computeVertexNormals();
    const l = new THREE.Mesh(wg, m), r = new THREE.Mesh(wg, m); r.scale.z = -1;
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute([-0.1, 0, 0, -0.26, 0, 0.07, -0.18, 0, 0, -0.26, 0, -0.07], 3)); tg.setIndex([0, 1, 2, 0, 2, 3]); tg.computeVertexNormals();
    G.add(l, r, new THREE.Mesh(tg, m));
    return { G, l, r };
  };
  return [make(), make()];
}

function insects(quality) {
  // dragonflies (蜻蜓) skimming the water and butterflies (蝴蝶) by the flowers: two little wings each
  const make = (color, size) => {
    const G = new THREE.Group();
    const wg = new THREE.PlaneGeometry(size, size * 0.4); wg.translate(size / 2, 0, 0);
    const wm = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const l = new THREE.Mesh(wg, wm), r = new THREE.Mesh(wg, wm); r.scale.x = -1;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, size * 1.4, 4), new THREE.MeshBasicMaterial({ color: 0x2a2a2a }));
    body.rotation.z = Math.PI / 2; G.add(l, r, body); return { G, l, r, wm };
  };
  const list = [];
  const nD = quality === 'low' ? 3 : 6, nB = quality === 'low' ? 3 : 6;
  for (let i = 0; i < nD; i++) { const d = make(0x9fd8e8, 0.09); list.push({ ...d, kind: 'dragon', c: [rr(-9, 9), rr(-9, 9)], rad: rr(1.5, 3.5), sp: rr(0.4, 0.8), ph: rr(0, TAU) }); }
  const flowerSpots = [[10, -14], [-6, 16.5], [-7.5, -3.5], [6.5, -6.5], [-4.5, 8.5]];
  const colors = [0xf4d24a, 0xf2f0ea, 0xe98a3a, 0x8ab8f0, 0xf2a0c0, 0xf4d24a];
  for (let i = 0; i < nB; i++) { const b = make(colors[i % colors.length], 0.07); const spot = flowerSpots[i % flowerSpots.length]; list.push({ ...b, kind: 'butterfly', c: spot, rad: rr(0.8, 1.8), sp: rr(0.25, 0.45), ph: rr(0, TAU) }); }
  const G = new THREE.Group(); list.forEach((x) => G.add(x.G));
  function update(t, day) {
    const show = day > 0.25;
    for (const x of list) {
      x.G.visible = show; if (!show) continue;
      const a = x.ph + t * x.sp;
      if (x.kind === 'dragon') {
        // dart, hover, dart again
        const hop = Math.floor(t * 0.4 + x.ph), f = (t * 0.4 + x.ph) % 1, e = f < 0.3 ? f / 0.3 : 1;
        const a0 = hop * 2.1 + x.ph, a1 = (hop + 1) * 2.1 + x.ph, aa = a0 + (a1 - a0) * (e * e * (3 - 2 * e));
        x.G.position.set(x.c[0] + Math.cos(aa) * x.rad, 0.35 + Math.sin(t * 2 + x.ph) * 0.05, x.c[1] + Math.sin(aa) * x.rad);
        x.G.rotation.y = -aa; const fl = Math.sin(t * 60 + x.ph) * 0.4; x.l.rotation.x = fl; x.r.rotation.x = fl;
      } else {
        x.G.position.set(x.c[0] + Math.cos(a) * x.rad + Math.sin(a * 2.3) * 0.4, 1.4 + Math.sin(a * 3.1) * 0.5, x.c[1] + Math.sin(a * 1.3) * x.rad);
        x.G.rotation.y = -a; const fl = Math.sin(t * 14 + x.ph) * 1.0; x.l.rotation.x = fl; x.r.rotation.x = -fl;
        x.l.rotation.z = 0; x.G.rotation.z = 0;
      }
    }
  }
  return { group: G, update };
}

function smoke(quality, { height = 1.6, speed = 0.08, spread = 1, alpha = 0.28, size = 1, color = 0xd8d4cc } = {}) {
  // incense smoke (or tea steam) curling up: soft points on a rising, twisting path
  const n = quality === 'low' ? 40 : 90;
  const pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) seed[i] = i / n;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uScale: { value: 300 }, uCol: { value: new THREE.Color(color) } },
    vertexShader: `attribute float seed; uniform float uTime; uniform float uScale; varying float vA;
      void main(){
        float life = fract(seed + uTime * ${speed.toFixed(3)});
        float y = life * ${height.toFixed(3)};
        vec3 p = vec3(sin(y * 4.0 + uTime * 0.7) * 0.05 * (1.0 + y * 2.0) * ${spread.toFixed(3)}, y, cos(y * 3.0 + uTime * 0.5) * 0.04 * (1.0 + y * 2.0) * ${spread.toFixed(3)});
        vA = smoothstep(0.0, 0.1, life) * (1.0 - life);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (0.05 + life * 0.25) * ${size.toFixed(3)} * uScale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 uCol; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(uCol, smoothstep(0.5, 0.0, d) * ${alpha.toFixed(3)} * vA); }` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false;
  return { points: pts, mat: m };
}

function incenseBurner() {
  // a bronze tripod censer (鼎) on a little rosewood stand
  const G = new THREE.Group(); const bronze = lam(0x6d5a3a, { emissive: 0x100800 }), wood = lam(0x4a2416);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.32, 8), wood); stand.position.y = 0.16; G.add(stand);
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 8, 0, TAU, Math.PI * 0.35, Math.PI * 0.65), bronze); bowl.position.y = 0.48; G.add(bowl);
  for (let k = 0; k < 3; k++) { const a = k * TAU / 3; const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.015, 0.14, 5), bronze); leg.position.set(Math.cos(a) * 0.09, 0.38, Math.sin(a) * 0.09); G.add(leg); }
  for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 5, 10), bronze); ear.position.set(s * 0.1, 0.62, 0); G.add(ear); }
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.25, 3), lam(0x8a3a20)); stick.position.y = 0.66; G.add(stick);
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff6a20 })); ember.position.y = 0.79; G.add(ember);
  return G;
}

function teaSet() {
  // a Yixing clay teapot and four little celadon cups on a tray
  const G = new THREE.Group();
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.3), lam(0x3a2216)); G.add(tray);
  const clay = lam(0x7a3e26);
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), clay); pot.scale.set(1.1, 0.8, 1.1); pot.position.set(-0.08, 0.06, 0); G.add(pot);
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), clay); lid.position.set(-0.08, 0.11, 0); G.add(lid);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.07, 6), clay); spout.position.set(-0.01, 0.07, 0); spout.rotation.z = -0.9; G.add(spout);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 5, 12), clay); handle.position.set(-0.15, 0.06, 0); G.add(handle);
  const cel = lam(0xa9c9b0);
  for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.014, 0.025, 10), cel); c.position.set(0.06 + (i % 2) * 0.06, 0.025, -0.05 + Math.floor(i / 2) * 0.1); G.add(c); }
  // a few wisps of steam
  return G;
}

function windBell() {
  const G = new THREE.Group(); const bronze = lam(0x4a6a5a, { emissive: 0x0a1410 });
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 3), lam(0x2a1a10)); cord.position.y = -0.1; G.add(cord);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.16, 8, 1, true), bronze); bell.position.y = -0.27; G.add(bell);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 4, 0, TAU, 0, Math.PI / 2), bronze); cap.position.y = -0.19; G.add(cap);
  const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.14), lam(GOLD, { side: THREE.DoubleSide })); leaf.position.y = -0.45; G.add(leaf);
  return G;
}

// ------------------------------------------------------------------------------------------------ assembly
/**
 * Adds everything to the scene. `ctx` gives the pieces it needs from garden3d.js: FLOOR, RAD (pavilion radius),
 * haloMat(), swayMaterial(), ripple(x, z, strength).
 */
export function addProps(scene, quality, ctx) {
  const { FLOOR, RAD, haloMat, swayMaterial, ripple } = ctx;
  const low = quality === 'low';
  const nightGlows = [], nightHalos = [];

  const mb = moonBridge(); mb.position.set(-12.6, -0.02, 2.5); mb.rotation.y = Math.PI / 2 + 0.15; scene.add(mb);
  const pg = pagoda(); pg.position.set(-48, 4, -62); pg.scale.setScalar(2.2); scene.add(pg);
  const hill = new THREE.Mesh(new THREE.ConeGeometry(16, 9, 18), lam(0x5f7466)); hill.position.set(-48, 0, -62); scene.add(hill);
  for (const [x, z, s, ry] of [[12.5, -11.5, 1.1, 0.4], [-16.5, -3.5, 1.0, 2.0], [9.5, 16, 0.9, 4.1], [-19, 9, 1.2, 1]]) { const p = pine(s); p.position.set(x, 0.1, z); p.rotation.y = ry; scene.add(p); }

  const lanterns = [];
  for (const [x, z] of [[6.6, 15.3], [4.6, 16.1], [-12.2, -9.8], [13.6, 6.8], [-9.8, 6.0], [-13.8, -0.5]]) {
    const L = stoneLantern(haloMat); L.group.position.set(x, 0.05, z); scene.add(L.group); lanterns.push(L); nightGlows.push(L.glowMat); nightHalos.push(L.halo);
  }
  const wf = waterfall(); wf.group.position.set(9.5, 0, -13.4); wf.group.rotation.y = -0.6; scene.add(wf.group);
  const rd = reeds(quality, swayMaterial); scene.add(rd.group);
  const lot = standingLotus(quality); scene.add(lot.group);

  const bt = boat(haloMat); bt.group.scale.setScalar(1.1); scene.add(bt.group); nightHalos.push(bt.halo); nightGlows.push(bt.lanMat);
  const drake = duck(true), hen = duck(false); scene.add(drake, hen);
  bake(bt.group, new Set([bt.lanMat])); bake(drake); bake(hen);
  bt.group.userData.dynamic = drake.userData.dynamic = hen.userData.dynamic = true;

  const floating = [];
  for (let i = 0; i < (low ? 5 : 10); i++) { const L = riverLantern(haloMat); bake(L.group, new Set(L.mats)); L.group.userData.dynamic = true; scene.add(L.group); floating.push({ ...L, r: rr(4.5, 11), sp: rr(0.006, 0.014) * (i % 2 ? 1 : -1), ph: rr(0, TAU) }); }

  const bugs = insects(quality); bugs.group.userData.dynamic = true; scene.add(bugs.group);

  // a heron in the shallows, frogs on the stones, swallows over the water
  const hr = heron(); hr.group.position.set(12.9, -0.35, -5.2); hr.group.rotation.y = 2.6; bake(hr.group); scene.add(hr.group);
  hr.neck.userData.dynamic = true; hr.group.userData.dynamic = true;
  let heronStrike = 14, heronStep = 30, heronYaw = 2.6;
  const frogs = [[-14.6, 4.2, 0.9], [7.2, -13.0, 2.4], [-3.5, 15.0, -1.6]].slice(0, low ? 1 : 3).map(([x, z, ry], i) => {
    const f = frog(); bake(f); f.position.set(x, 0.02, z); f.rotation.y = ry; f.userData.dynamic = true; scene.add(f);
    return { f, home: [x, z], away: [x * 0.9, z * 0.9], out: false, next: rr(20, 60) + i * 7, hop: null };
  });
  // a shooting star (流星) now and then on clear nights
  const starG = new THREE.PlaneGeometry(9, 0.22); starG.translate(-4.5, 0, 0);
  const starM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uA; varying vec2 vUv; void main(){ float a = pow(vUv.x, 3.0) * (1.0 - abs(vUv.y - 0.5) * 2.0); gl_FragColor = vec4(1.0, 0.95, 0.85, a * uA); }' });
  const star = new THREE.Mesh(starG, starM); star.visible = false; star.frustumCulled = false; star.userData.dynamic = true; scene.add(star);
  let nextStar = 25, starRun = null;
  const sw = swallows(); for (const x of sw) { x.G.userData.dynamic = true; scene.add(x.G); }

  // pavilion details
  const plaqueTex = boardTexture('湖心亭', { w: 512, h: 160 });
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.39), new THREE.MeshLambertMaterial({ map: plaqueTex, emissive: 0x221100, emissiveMap: plaqueTex, emissiveIntensity: 0.25 }));
  const edgeZ = RAD * Math.cos(Math.PI / 6) + 0.09;
  plaque.position.set(0, FLOOR + 2.27, edgeZ); scene.add(plaque);
  const lines = ['竹影掃階塵不動', '月穿潭底水無痕'];
  [1, -1].forEach((side, i) => {
    const tex = boardTexture(lines[i], { vertical: true, w: 96, h: 640 });
    const b = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 1.26), new THREE.MeshLambertMaterial({ map: tex, emissive: 0x221100, emissiveMap: tex, emissiveIntensity: 0.25 }));
    b.position.set(side * RAD * 0.5, FLOOR + 1.25, edgeZ - 0.03 + 0.13); scene.add(b);
  });
  const burner = incenseBurner(); burner.position.set(-1.65, FLOOR, -1.0); scene.add(burner);
  const sm = smoke(quality); sm.points.position.set(-1.65, FLOOR + 0.8, -1.0); scene.add(sm.points);
  const steam = smoke(quality, { height: 0.35, speed: 0.22, spread: 0.35, alpha: 0.2, size: 0.35, color: 0xffffff });
  steam.points.position.set(1.63, FLOOR + 0.47, -0.86); scene.add(steam.points);
  const side = new THREE.Group();
  const stTop = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 0.42), lam(0x4a2416)); stTop.position.y = 0.3; side.add(stTop);
  for (const [x, z] of [[-0.26, -0.17], [0.26, -0.17], [-0.26, 0.17], [0.26, 0.17]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.04), lam(0x34170d)); l.position.set(x, 0.15, z); side.add(l); }
  const tea = teaSet(); tea.position.y = 0.33; side.add(tea);
  side.position.set(1.7, FLOOR, -0.9); side.rotation.y = 0.5; scene.add(side);
  const bells = [];
  for (let k = 0; k < 6; k++) {
    const a = k * TAU / 6, r = (RAD + 1.15) * 1.0;
    const b = windBell(); bake(b); b.userData.dynamic = true; b.position.set(Math.cos(a) * r, FLOOR + 3.0, Math.sin(a) * r); scene.add(b); bells.push({ b, ph: rr(0, TAU) });
  }

  // a koi leaps now and then
  const jumper = new THREE.Group();
  const jb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), lam(0xf26b21, { emissive: 0x401000 })); jb.scale.set(2.6, 0.6, 0.9);
  const jt = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 6), lam(0xf6f0e6)); jt.rotation.z = Math.PI / 2; jt.scale.set(1, 0.3, 1.4); jt.position.x = -0.5;
  jumper.add(jb, jt); jumper.visible = false; jumper.userData.dynamic = true; scene.add(jumper);
  let nextJump = 12, jump = null;

  function update(t, dt, atmo) {
    const night = atmo?.night ?? 0, day = atmo?.day ?? 1, rain = atmo?.rain ?? 0;
    // lanterns light up at dusk
    const glow = Math.max(0, night - 0.15) * 1.6;
    for (const m of nightGlows) m.emissiveIntensity = glow;
    for (const s of nightHalos) s.material.opacity = Math.min(0.75, glow * 0.45);
    wf.mat.uniforms.uTime.value = t; wf.mat.uniforms.uLight.value = 0.45 + 0.55 * Math.min(1, day + 0.2);
    wf.foam.scale.setScalar(1 + Math.sin(t * 3) * 0.05);
    rd.mat.userData.uTime.value = t;
    for (const x of lot.flowers) x.f.rotation.z = Math.sin(t * 0.7 + x.ph) * 0.05;
    // the boat drifts slowly back and forth across the far side of the pond, never near the bridge
    const ba = 4.3 + 1.1 * Math.sin(t * 0.008), br = 10.5 + Math.sin(t * 0.013) * 1.2;
    bt.group.position.set(Math.cos(ba) * br, 0.06 + Math.sin(t * 0.8) * 0.02, Math.sin(ba) * br);
    bt.group.rotation.y = -ba + (Math.cos(t * 0.008) > 0 ? 0 : Math.PI) + Math.PI / 2; bt.group.rotation.z = Math.sin(t * 0.9) * 0.02;
    // the ducks paddle together, the drake a little ahead
    for (const [d, lag] of [[drake, 0], [hen, 0.25]]) {
      const a = t * 0.05 - lag, x = -6 + Math.cos(a) * 3.2 + Math.sin(a * 2.1) * 0.6, z = -6.5 + Math.sin(a) * 2.2;
      const nx = -6 + Math.cos(a + 0.01) * 3.2 + Math.sin((a + 0.01) * 2.1) * 0.6, nz = -6.5 + Math.sin(a + 0.01) * 2.2;
      d.position.set(x, 0.04 + Math.sin(t * 2 + lag * 9) * 0.01, z); d.rotation.y = -Math.atan2(nz - z, nx - x);
    }
    // floating lotus lanterns: set afloat as night falls
    for (const L of floating) {
      const a = L.ph + t * L.sp; L.group.position.set(Math.cos(a) * L.r, 0.03, Math.sin(a) * L.r * 0.85);
      L.group.visible = night > 0.25 && rain < 0.6;
      L.mats[0].emissiveIntensity = glow * 0.8; L.halo.material.opacity = Math.min(0.7, glow * 0.4);
    }
    bugs.update(t, day * (1 - rain));
    sm.mat.uniforms.uTime.value = t; steam.mat.uniforms.uTime.value = t;
    // heron: still for long spells, then a slow step or a sudden strike
    if (t > heronStrike) { heronStrike = t + rr(16, 40); hr.strikeT = t; }
    const su = hr.strikeT ? (t - hr.strikeT) / 1.6 : 2;
    const dip = su < 1 ? Math.sin(Math.min(1, su * 1.6) * Math.PI) : 0;
    hr.neck.rotation.z = -dip * 1.6 + Math.sin(t * 0.5) * 0.03;
    if (su > 0.25 && su < 0.3 && !hr.rippled) { ripple(hr.group.position.x + Math.cos(-hr.group.rotation.y) * 0.5, hr.group.position.z + Math.sin(-hr.group.rotation.y) * 0.5, 0.6); hr.rippled = true; }
    if (su > 1) hr.rippled = false;
    if (t > heronStep) { heronStep = t + rr(30, 70); heronYaw = 2.6 + rr(-0.6, 0.6); }
    hr.group.rotation.y += (heronYaw - hr.group.rotation.y) * Math.min(1, dt * 0.4);
    // frogs: sit on the shore stones, now and then plop into the pond and climb back out later
    for (const F of frogs) {
      if (!F.hop && t > F.next) { F.hop = { t0: t, from: F.out ? F.away : F.home, to: F.out ? F.home : F.away }; }
      if (F.hop) {
        const u = (t - F.hop.t0) / 0.55;
        if (u >= 1) { F.out = !F.out; F.hop = null; F.next = t + rr(25, 70); F.f.visible = !F.out; if (F.out) ripple(F.away[0], F.away[1], 0.8); }
        else { const [a, b] = [F.hop.from, F.hop.to]; F.f.visible = true; F.f.position.set(a[0] + (b[0] - a[0]) * u, 0.02 + Math.sin(u * Math.PI) * 0.35 - (F.out ? 0 : u * 0.1), a[1] + (b[1] - a[1]) * u); }
      }
    }
    // shooting star
    if (!starRun && t > nextStar) {
      if (night > 0.7 && (atmo?.cloud ?? 0) < 0.5 && rain < 0.1) {
        const a = rr(0, TAU), d = 150, y = rr(45, 75);
        starRun = { t0: t, p: new THREE.Vector3(Math.cos(a) * d, y, Math.sin(a) * d), v: new THREE.Vector3(-Math.sin(a), -rr(0.25, 0.5), Math.cos(a)).multiplyScalar(rr(60, 90) * (R() < 0.5 ? 1 : -1)) };
        star.visible = true;
      }
      nextStar = t + rr(18, 50);
    }
    if (starRun) {
      const u = (t - starRun.t0) / 0.9;
      if (u >= 1) { starRun = null; star.visible = false; }
      else {
        star.position.copy(starRun.p).addScaledVector(starRun.v, u * 0.9);
        const dir = starRun.v.clone().normalize();
        star.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
        starM.uniforms.uA.value = Math.sin(u * Math.PI) * 0.9; star.scale.setScalar(3);
      }
    }
    // swallows: figure-eights low over the water by day
    sw.forEach((x, i) => {
      x.G.visible = day > 0.3 && rain < 0.5;
      if (!x.G.visible) return;
      const a = t * (0.32 + i * 0.05) + i * 2.4, px = Math.sin(a) * (9 - i * 2), pz = Math.sin(a * 2) * (4.5 + i);
      const nx = Math.sin(a + 0.02) * (9 - i * 2), nz = Math.sin((a + 0.02) * 2) * (4.5 + i);
      const y = 0.6 + Math.sin(a * 3 + i) * 0.45 + 0.1;
      x.G.position.set(px, Math.max(0.12, y), pz); x.G.rotation.set(0, -Math.atan2(nz - pz, nx - px), Math.sin(a * 3 + i) * 0.4);
      const flap = Math.sin(t * 16 + i) * 0.7; x.l.rotation.x = flap; x.r.rotation.x = -flap;
      if (y < 0.15 && !x.dipped) { ripple(px, pz, 0.5); x.dipped = true; } else if (y > 0.4) x.dipped = false;
    });
    for (const x of bells) { x.b.rotation.z = Math.sin(t * 1.3 + x.ph) * (0.08 + rain * 0.1); x.b.rotation.x = Math.cos(t * 1.1 + x.ph) * 0.05; }
    // leaping koi
    if (!jump && t > nextJump && rain < 0.5) {
      const a = rr(0, TAU), d = rr(5, 11); jump = { x: Math.cos(a) * d, z: Math.sin(a) * d, dir: rr(0, TAU), t0: t };
      ripple(jump.x, jump.z, 1); jumper.visible = true;
    }
    if (jump) {
      const u = (t - jump.t0) / 1.1;
      if (u >= 1) { ripple(jump.x + Math.cos(jump.dir) * 1.1, jump.z + Math.sin(jump.dir) * 1.1, 1.2); jumper.visible = false; jump = null; nextJump = t + rr(18, 45); }
      else {
        jumper.position.set(jump.x + Math.cos(jump.dir) * 1.1 * u, Math.sin(u * Math.PI) * 0.7 - 0.05, jump.z + Math.sin(jump.dir) * 1.1 * u);
        jumper.rotation.set(0, -jump.dir, Math.cos(u * Math.PI) * 0.9);
      }
    }
  }
  function resize(scale) { sm.mat.uniforms.uScale.value = scale; steam.mat.uniforms.uScale.value = scale; }
  wf.foam.userData.dynamic = true;
  for (const x of lot.flowers) x.f.userData.dynamic = true;
  const setLotus = (on) => { for (const x of lot.flowers) x.f.visible = on; };
  return { update, resize, mats: nightGlows, setLotus };
}
