// Watch mode only: a richer picture. Still water that mirrors the pavilion, a sky that sits with the mist, carved
// roof tiles, smooth rocks and leaves, grass on the banks, real five-petal blossom and a planked floor.
import * as THREE from '../vendor/three/three.module.min.js';
import { mergeVertices } from '../vendor/three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
function rnd(seed) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const NOISE = `float bh(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
float bn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(mix(bh(i),bh(i+vec3(1,0,0)),f.x),mix(bh(i+vec3(0,1,0)),bh(i+vec3(1,1,0)),f.x),f.y),mix(mix(bh(i+vec3(0,0,1)),bh(i+vec3(1,0,1)),f.x),mix(bh(i+vec3(0,1,1)),bh(i+vec3(1,1,1)),f.x),f.y),f.z); }\n`;
/** Add world-space colour detail to a Lambert material. `glsl` may change diffuseColor.rgb using vW (world place). */
function detail(m, glsl, normal = '') {
  if (!m || m.userData.detailed) return; m.userData.detailed = true;
  const was = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? m.onBeforeCompile : null;
  m.onBeforeCompile = (sh, r) => {
    was?.(sh, r);
    sh.vertexShader = 'varying vec3 vWd;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wq = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wq = instanceMatrix * wq;
      #endif
      vWd = (modelMatrix * wq).xyz; }`);
    sh.fragmentShader = `varying vec3 vWd;\n${NOISE}` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n { vec3 vW = vWd; ${glsl} }`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${normal}`);
  };
  m.customProgramCacheKey = () => glsl + normal; m.needsUpdate = true;
}

export function beautify(S, { quality }) {
  const { P } = S, { scene, camera, renderer, water, sky, atmo, FLOOR } = P, low = quality === 'low', R = rnd(77);

  // ---- sky: the painted colours, lifted so the horizon melts into the mist instead of standing in front of it
  const grade = 'gl_FragColor = vec4(pow(max(col, 0.0), vec3(0.66)), 1.0);';
  sky.material.fragmentShader = sky.material.fragmentShader.replace('gl_FragColor = vec4(col, 1.0);', grade); sky.material.needsUpdate = true;

  // ---- water: a true mirror of the garden, broken by the waves, rings and rain the pond already has
  const size = new THREE.Vector2(), target = new THREE.WebGLRenderTarget(960, 540, { samples: 0, generateMipmaps: false });
  target.texture.internalFormat = 'RGBA8'; target.texture.colorSpace = THREE.SRGBColorSpace; target.isXRRenderTarget = true; // same colours and shaders as the main picture
  const mir = new THREE.PerspectiveCamera(), M = new THREE.Matrix4(), clip = new THREE.Vector4(), qv = new THREE.Vector4(), plane = new THREE.Plane(), look = new THREE.Vector3(), up = new THREE.Vector3();
  const U = water.material.uniforms; U.uRefl = { value: target.texture }; U.uMir = { value: M };
  water.material.fragmentShader = water.material.fragmentShader.replace('uniform vec3 fogColor;', 'uniform sampler2D uRefl; uniform mat4 uMir; uniform vec3 fogColor;')
    .replace(/float alpha = mix[\s\S]*?gl_FragColor = [^;]*;/, `
        vec4 rc = uMir * vec4(vWorld.x, 0.0, vWorld.z, 1.0); vec2 ru = rc.xy / rc.w;
        ru += -d * vec2(0.55, 1.1) * clamp(5.0 / max(vFogDepth, 1.0), 0.12, 1.0);
        vec2 soft = vec2(0.0009, 0.0026) * clamp(14.0 / max(vFogDepth, 1.0), 0.6, 2.2); ru = clamp(ru, 0.006, 0.994);
        vec3 refl = (texture2D(uRefl, ru).rgb * 2.0 + texture2D(uRefl, ru + soft).rgb + texture2D(uRefl, ru - soft).rgb + texture2D(uRefl, ru + vec2(soft.x, -soft.y)).rgb + texture2D(uRefl, ru + vec2(-soft.x, soft.y)).rgb) / 6.0;
        float ndv = max(dot(n, v), 0.0), F = 0.16 + 0.8 * pow(1.0 - ndv, 2.4);
        vec3 body = pow(mix(uDeep, uShallow, centre * 0.7), vec3(0.62)) * 0.8;
        body = mix(body, pow(uSkyCol, vec3(0.7)), 0.07);
        col = mix(body, refl * vec3(0.93, 0.97, 0.98), F);
        col += pow(uSpecCol, vec3(0.8)) * (spec * 1.4 + pow(max(dot(n, h), 0.0), 900.0) * 1.2);
        col += vec3(1.0, 0.55, 0.25) * pool * uGlow * 0.12;
        float alpha = mix(0.72, 1.0, clamp(F * 1.5, 0.0, 1.0));
        float fogF = smoothstep(fogNear, fogFar, vFogDepth) * 0.8;
        gl_FragColor = vec4(mix(col, pow(fogColor, vec3(0.55)), fogF), alpha);`);
  water.material.needsUpdate = true;
  let skip = 0;
  function mirror(every = 1) {
    if (skip++ % every || camera.position.y < 0.05) return;
    renderer.getDrawingBufferSize(size); const w = Math.round(Math.min(1100, size.x * (low ? 0.4 : 0.6))), h = Math.round(w * size.y / size.x);
    if (target.width !== w || target.height !== h) target.setSize(w, h);
    camera.updateMatrixWorld();
    mir.position.set(camera.position.x, -camera.position.y, camera.position.z);
    look.set(0, 0, -1).applyQuaternion(camera.quaternion); look.y *= -1; look.add(mir.position);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion); up.y *= -1; up.negate(); mir.up.copy(up.negate()); mir.up.y = Math.abs(mir.up.y) < 1e-3 ? -1 : mir.up.y;
    mir.lookAt(look); mir.near = camera.near; mir.far = camera.far; mir.updateMatrixWorld(); mir.projectionMatrix.copy(camera.projectionMatrix);
    M.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mir.projectionMatrix).multiply(mir.matrixWorldInverse);
    // cut everything below the surface with a slanted near plane
    plane.set(new THREE.Vector3(0, 1, 0), 0.02).applyMatrix4(mir.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = mir.projectionMatrix.elements; qv.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    clip.multiplyScalar(2 / clip.dot(qv)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w; mir.projectionMatrixInverse.copy(mir.projectionMatrix).invert();
    const hide = [water, S.tiles.body, S.tiles.face].filter((o) => o.visible), sh = renderer.shadowMap.autoUpdate; hide.forEach((o) => { o.visible = false; }); renderer.shadowMap.autoUpdate = false;
    sky.position.copy(mir.position); renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, mir); renderer.setRenderTarget(null);
    hide.forEach((o) => { o.visible = true; }); renderer.shadowMap.autoUpdate = sh; sky.position.copy(camera.position);
  }

  // ---- smooth what was faceted: rocks, tree crowns, blossom
  const smooth = (g) => { const h = new THREE.BufferGeometry(); h.setAttribute('position', g.attributes.position.clone()); if (g.index) h.setIndex(g.index.clone()); const k = mergeVertices(h, 1e-3); k.computeVertexNormals(); return k; };
  // the rockery behind the waterfall is rebuilt from smooth boulders (its little shards are folded away first)
  scene.updateMatrixWorld(true); const fall = new THREE.Vector3(9.5, 0, -13.4); let stone = null;
  scene.traverse((o) => { const hx = o.isMesh && !o.isInstancedMesh && o.material.color?.getHex?.(); if (hx !== 0x8f8a80 && hx !== 0x77736b) return; const a = o.geometry.attributes.position, w = new THREE.Vector3(), near = (i) => { w.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); return Math.hypot(w.x - fall.x, w.z - fall.z) < 3.9; }; if (hx === 0x77736b) stone = o.material;
    for (let i = 0; i + 2 < a.count && !o.geometry.index; i += 3) if (near(i)) for (let k = 0; k < 3; k++) a.setXYZ(i + k, 0, -9, 0);
    if (o.geometry.index) { const ix = o.geometry.index, bad = new Set(); for (let i = 0; i < a.count; i++) if (near(i)) bad.add(i); for (let i = 0; i < ix.count; i += 3) if (bad.has(ix.getX(i))) { ix.setX(i, 0); ix.setX(i + 1, 0); ix.setX(i + 2, 0); } } });
  if (stone) { const G = new THREE.Group(); G.position.copy(fall); G.rotation.y = -0.6;
    [[0, 1.4, -0.7, 1.8, 2.2, 1.4], [-1.6, 0.9, -0.2, 1.3, 1.5, 1.2], [1.5, 1.0, -0.3, 1.2, 1.7, 1.1], [0.4, 3.1, -0.9, 1.3, 1.3, 1.1], [-0.9, 2.6, -0.8, 1.0, 1.2, 0.9], [-2.6, 0.4, 0.3, 0.8, 0.8, 0.8], [2.5, 0.4, 0.4, 0.7, 0.9, 0.8]].forEach(([x, y, z, sx, sy, sz], i) => {
      const g = new THREE.IcosahedronGeometry(1, 6), a = g.attributes.position, v = new THREE.Vector3(); for (let j = 0; j < a.count; j++) { v.fromBufferAttribute(a, j); v.multiplyScalar(1 + 0.2 * Math.sin(v.x * 3 + i * 2) * Math.sin(v.y * 2.5 + i) + 0.09 * Math.sin(v.z * 7 + v.y * 5 + i) + 0.05 * Math.sin(v.x * 13 + v.y * 11)); a.setXYZ(j, v.x, v.y, v.z); }
      const m = new THREE.Mesh(mergeVertices((g.deleteAttribute('normal'), g.deleteAttribute('uv'), g), 1e-4), stone); m.geometry.computeVertexNormals(); m.position.set(x, y, z); m.scale.set(sx, sy, sz); G.add(m); }); scene.add(G); }
  // ---- willows: a curtain of fine strands instead of a few broad ribbons
  scene.traverse((o) => { if (!o.isInstancedMesh || o.userData.fine) return; const k = P.swayMats.indexOf(o.material); if (k < 2) return; const n = low ? 420 : 900, g = o.geometry.clone(), a = g.attributes.position, mm = new THREE.Matrix4(), v = new THREE.Vector3(), qq = new THREE.Quaternion(), sc = new THREE.Vector3(), cc = new THREE.Color(), was = o.count;
    for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) * 0.34 * (1 - a.getY(i) / 3.2 * 0.7));
    const im = new THREE.InstancedMesh(g, o.material, n); im.userData.fine = true; for (let i = 0; i < n; i++) { o.getMatrixAt(i % was, mm); mm.decompose(v, qq, sc); v.x += (R() - 0.5) * 0.5; v.z += (R() - 0.5) * 0.5; sc.y *= 0.75 + R() * 0.45; mm.compose(v, qq, sc); im.setMatrixAt(i, mm); im.setColorAt(i, cc.setHSL(0.22 + R() * 0.05, 0.5, 0.45 + R() * 0.4)); }
    S.later = S.later || []; S.later.push(() => { o.parent.add(im); o.visible = false; }); });
  S.later?.forEach((f) => f());
  let crownM = null; const rockish = new Set([0x9c978c, 0x77736b, 0x8d877b, 0x6f6a60]), crowns = new Set(P.trees.userData.mats), seen = {};
  scene.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh) return; const c = o.material.color?.getHex?.(); seen[c?.toString(16)] = o.name || o.type;
    if (o.isInstancedMesh) return;
    if (rockish.has(c)) { o.geometry = smooth(o.geometry); detail(o.material, `float a = bn(vW * 2.1) * 0.6 + bn(vW * 7.0) * 0.4; diffuseColor.rgb *= 0.58 + a * 0.75; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.24, 0.10), smoothstep(0.55, 0.8, bn(vW * 1.3 + 9.0)) * 0.55 * smoothstep(3.5, 0.2, vW.y));`); }
    if (c === 0x6f9a42) crownM = o.material;
    if (crowns.has(o.material) || c === 0x6f9a42) { o.geometry = smooth(o.geometry); detail(o.material, `float a = bn(vW * 3.2) * 0.55 + bn(vW * 9.0) * 0.45; diffuseColor.rgb *= 0.45 + a * 1.05;`, 'normal = normalize(normal + (vec3(bn(vWd * 5.0), bn(vWd * 5.0 + 31.0), bn(vWd * 5.0 + 57.0)) - 0.5) * 1.5);'); }
  });
  S.seen = seen;
  // ---- roof: rows of glazed tiles running down each face to the eaves
  const roof = P.pav.roofMat; roof.color.setHex(0x55706c);
  detail(roof, `float ang = atan(vW.z, vW.x), sec = 1.0471975512, aa = mod(ang, sec) - sec * 0.5, rr = length(vW.xz), side = rr * sin(aa);
    float rib = 0.5 + 0.5 * cos(side * 34.0), row = fract(rr * cos(aa) * 5.5); diffuseColor.rgb *= 0.42 + rib * 0.72; diffuseColor.rgb *= 0.78 + 0.3 * smoothstep(0.0, 0.18, row); diffuseColor.rgb *= 0.85 + bn(vW * 6.0) * 0.3;`);
  const haze = { value: 1 }; // in mist and rain the ridges fade with everything else
  // ---- mountains: pale and misty at the foot, deeper blue towards the ridges
  for (const mm of P.mountains) { detail(mm, 'diffuseColor.rgb *= 0.86 + bn(vec3(vW.x * 0.12, vW.y * 0.5, vW.z * 0.12)) * 0.28;'); const pre = mm.onBeforeCompile; mm.onBeforeCompile = (sh, r) => { pre(sh, r); sh.uniforms.uHaze = haze; sh.fragmentShader = 'uniform float uHaze;\n' + sh.fragmentShader.replace('#include <fog_fragment>', '#include <fog_fragment>\n gl_FragColor.rgb *= mix(vec3(1.0), vec3(0.46, 0.55, 0.72), smoothstep(-1.0, 26.0, vWd.y) * 0.95 * uHaze);'); }; mm.customProgramCacheKey = () => 'mtn'; }
  // ---- banks: mottled ground and thousands of grass blades
  detail(P.shore.material, `float a = bn(vW * 0.5) * 0.5 + bn(vW * 2.6) * 0.3 + bn(vW * 11.0) * 0.2; diffuseColor.rgb *= 0.55 + a * 0.95;`);
  const tuft = new THREE.BufferGeometry(), tp = [], tc = [];
  for (let b = 0; b < 7; b++) { const a = b / 7 * TAU + R(), x = Math.cos(a) * 0.05, z = Math.sin(a) * 0.05, hgt = 0.22 + R() * 0.22, lx = Math.cos(a) * 0.13, lz = Math.sin(a) * 0.13, px = -Math.sin(a) * 0.014, pz = Math.cos(a) * 0.014; tp.push(x - px, 0, z - pz, x + px, 0, z + pz, x + lx, hgt, z + lz); tc.push(0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1.25, 1.25, 1.05); }
  tuft.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); tuft.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3)); tuft.setAttribute('normal', new THREE.Float32BufferAttribute(tp.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const gN = low ? 1500 : 4200, grassM = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, color: 0x6a8f3c }), grass = new THREE.InstancedMesh(tuft, grassM, gN), m = new THREE.Matrix4(), q = new THREE.Quaternion(), yy = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  for (let i = 0; i < gN; i++) {
    const a = R() * TAU, d = 15.9 + Math.pow(R(), 1.7) * 13, y = Math.max(0, (d - 16) * 0.12) + Math.sin(a * 5) * 0.3 + Math.sin(a * 11 + 1) * 0.2 - 0.25 + (d > 20 ? Math.sin(a * 3) * 1.2 : 0), s = 0.8 + R() * 1.1;
    m.compose(new THREE.Vector3(Math.cos(a) * d, y - 0.05, Math.sin(a) * d), q.setFromAxisAngle(yy, R() * TAU), new THREE.Vector3(s, s * (0.8 + R() * 0.7), s)); grass.setMatrixAt(i, m); grass.setColorAt(i, c.setHSL(0.2 + R() * 0.12, 0.25 + R() * 0.3, 0.42 + R() * 0.25));
  }
  grass.frustumCulled = false; scene.add(grass);
  // ---- plum blossom: five round petals each, many more of them
  const petalG = (() => { const pos = [], idx = []; for (let k = 0; k < 5; k++) { const a = k / 5 * TAU, b = pos.length / 3; pos.push(0, 0, 0); for (let j = 0; j <= 5; j++) { const t = (j / 5 - 0.5) * 1.9, r = 0.55 + Math.cos(t) * 0.5; pos.push(Math.cos(a + t * 0.42) * r, 0.26 * r * r, Math.sin(a + t * 0.42) * r); if (j) idx.push(b, b + j, b + j + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.scale(0.075, 0.075, 0.075); return g; })();
  for (const tree of P.plums) {
    const old = tree.children.find((o) => o.isInstancedMesh); if (!old) continue; const n = low ? 900 : 2200;
    const im = new THREE.InstancedMesh(petalG, new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide, emissive: 0x4a1a24 }), n), v = new THREE.Vector3(), e = new THREE.Euler();
    for (let i = 0; i < n; i++) { old.getMatrixAt(i % old.count, m); v.setFromMatrixPosition(m); v.x += (R() - 0.5) * 0.55; v.y += (R() - 0.5) * 0.5; v.z += (R() - 0.5) * 0.55; const s = 0.7 + R() * 0.8; m.compose(v, q.setFromEuler(e.set(R() * 6, R() * 6, R() * 6)), new THREE.Vector3(s, s, s)); im.setMatrixAt(i, m); im.setColorAt(i, c.setHSL(0.955 + R() * 0.03, 0.55 + R() * 0.3, 0.72 + R() * 0.2)); }
    old.visible = false; tree.add(im);
  }
  // ---- rain and snow stay outside the roof
  scene.traverse((o) => { const m = o.material; if (!(o.isPoints || o.isLineSegments) || !m?.uniforms?.uAmt) return; m.vertexShader = m.vertexShader.replace(/vA = smoothstep\(([^;]*);/, 'vA = smoothstep($1; { vec3 wo = (modelMatrix * vec4(p, 1.0)).xyz; if (length(wo.xz) < 3.35 && wo.y < 4.8) vA = 0.0; }'); m.needsUpdate = true; });
  // ---- dragonflies and butterflies get real wings, hinged along the body
  const wing = (kind, side) => { const sh = new THREE.Shape(); if (kind) { sh.moveTo(0.004, 0); sh.bezierCurveTo(0.012, 0.03, 0.05, 0.075, 0.062, 0.062); sh.bezierCurveTo(0.07, 0.045, 0.03, 0.02, 0, 0.012); sh.bezierCurveTo(-0.02, 0.05, -0.05, 0.058, -0.052, 0.04); sh.bezierCurveTo(-0.05, 0.02, -0.02, 0.004, -0.012, 0); } else for (const [x, l] of [[0.016, 0.095], [-0.004, 0.085]]) { sh.moveTo(x, 0); sh.bezierCurveTo(x + 0.012, l * 0.4, x + 0.014, l * 0.9, x + 0.004, l); sh.bezierCurveTo(x - 0.012, l * 0.9, x - 0.004, l * 0.3, x - 0.003, 0); sh.lineTo(x, 0); }
    const g = new THREE.ShapeGeometry(sh, 8); g.rotateX(side > 0 ? Math.PI / 2 : -Math.PI / 2); return g; };
  scene.traverse((o) => { const [l, r, b] = o.children; if (o.children.length !== 3 || !l.isMesh || l.geometry?.type !== 'PlaneGeometry' || l.geometry !== r.geometry) return; const fly = l.geometry.parameters.width < 0.08; l.geometry = wing(fly, 1); r.geometry = wing(fly, -1); r.scale.x = 1; if (fly) { o.scale.setScalar(1.25); b.scale.set(0.7, 0.55, 0.7); } else l.material.opacity = 0.5; });
  // ---- skin and silk: seams in the figures' shading are ironed out
  for (const f of S.figs) f.root.traverse((o) => { if (!o.isSkinnedMesh) return; const p = o.geometry.attributes.position, nn = o.geometry.attributes.normal, by = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), acc = [];
    for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`; let e = by.get(k); if (!e) by.set(k, e = new THREE.Vector3()); e.add(a.fromBufferAttribute(nn, i)); acc.push(e); }
    const out = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { b.fromBufferAttribute(nn, i); a.copy(acc[i]).normalize(); if (a.dot(b) < 0.25 || !a.lengthSq()) a.copy(b); a.toArray(out, i * 3); } o.geometry.setAttribute('normal', new THREE.BufferAttribute(out, 3)); });
  // ---- floor: dark polished boards under the table
  const fc = document.createElement('canvas'); fc.width = fc.height = 1024; const g = fc.getContext('2d'); g.fillStyle = '#5a3320'; g.fillRect(0, 0, 1024, 1024);
  for (let y = 0; y < 16; y++) for (let k = -1; k < 4; k++) { const x = k * 340 + (y % 3) * 118; g.fillStyle = `hsl(${17 + R() * 8},${40 + R() * 12}%,${19 + R() * 9}%)`; g.fillRect(x, y * 64, 338, 62); for (let j = 0; j < 26; j++) { g.fillStyle = `rgba(${R() > 0.5 ? '255,205,150' : '10,4,0'},${0.02 + R() * 0.05})`; g.fillRect(x + R() * 200, y * 64 + R() * 60, 60 + R() * 130, 1 + R() * 1.5); } }
  const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace; ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.anisotropy = 8;
  S.floor.material = new THREE.MeshStandardMaterial({ map: ft, roughness: 0.55, color: 0x8e8178 });

  // ---- a win: gold leaf and red petals drift down round the table
  const pn = 130, conf = new THREE.InstancedMesh(new THREE.CircleGeometry(0.011, 7).scale(1, 0.62, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.35, metalness: 0.35, emissive: 0x30100a }), pn), cs = []; conf.frustumCulled = false; conf.visible = false; scene.add(conf);
  for (let i = 0; i < pn; i++) { cs.push([(R() - 0.5) * 1.9, R() * 1.5, (R() - 0.5) * 1.9, 0.16 + R() * 0.13, R() * 6, 1 + R() * 2.5]); conf.setColorAt(i, c.setHex(i % 3 ? (i % 2 ? 0xc8281c : 0xe45a5a) : 0xf2c14e)); }
  let confT = -1; S.petals = () => { confT = 0; conf.visible = true; };
  const ce = new THREE.Euler(), cv = new THREE.Vector3(), c1 = new THREE.Vector3(1, 1, 1);
  function drift(dt) { if (confT < 0) return; confT += dt; if (confT > 14) { confT = -1; conf.visible = false; return; }
    cs.forEach(([x, y, z, sp, ph, w], i) => { const h = S.TOP + 1.05 + y - confT * sp; cv.set(x + Math.sin(confT * w * 0.6 + ph) * 0.09, Math.abs(x) < 0.5 && Math.abs(z) < 0.5 ? Math.max(h, S.TOP - 0.2) : h, z + Math.cos(confT * w * 0.5 + ph) * 0.09); m.compose(cv, q.setFromEuler(ce.set(confT * w + ph, confT * w * 0.7, ph)), c1); conf.setMatrixAt(i, m); }); conf.instanceMatrix.needsUpdate = true; }

  /** Season and snow for the added plants. */
  function season(s, settled) {
    S.leafy = s; grassM.color.setHex({ spring: 0x86b04c, summer: 0x6a9a3c, autumn: 0xb09a4a, winter: 0x8d9070 }[s] || 0x6a9a3c); if (settled > 0.5) grassM.color.lerp(c.setHex(0xffffff), 0.65);
    const w = { spring: 0xa2cc58, summer: 0x7fa64a, autumn: 0xc9a63c, winter: 0x9a9c86 }[s]; P.swayMats.forEach((k, i) => { if (i > 1) k.color.setHex(w); }); crownM?.color.setHex(w).multiplyScalar(0.85); }
  P.swayMats.forEach((m, i) => { m.emissive.setHex(i === 1 ? 0x2c4a14 : i ? 0x24380e : 0x1a2a08); });
  const leaves = [...P.swayMats]; scene.traverse((o) => { const k = o.material, hx = k?.color?.getHex?.(); if (o.isMesh && k.emissive && (hx === 0x4f8a3a || hx === 0x5f7f3a || k === P.lilies.group.children[0].material) && !leaves.includes(k)) { k.emissive.setHex(0x1c3c12); leaves.push(k); } });
  /** Light that shines through leaves by day, none at night. */
  function daily(dt) { drift(dt); const A = atmo.state; haze.value = 1 - Math.min(0.85, Math.max(A.mist, A.rain * 0.85, A.snow * 0.35)); const d = 0.15 + atmo.state.day * 0.85; for (const m of leaves) m.emissiveIntensity = d; }
  // the little boat drifts where it likes; it stays out of a shot that starts right beside it
  let boat = null; scene.traverse((o) => { if (o.isMesh && o.material.emissive?.getHex?.() === 0xff6030) { boat = o; while (boat.parent && boat.parent !== scene) boat = boat.parent; } });
  function clear() { if (boat) boat.visible = boat.position.distanceTo(camera.position) > 7.5; }
  return { mirror, season, daily, clear };
}
