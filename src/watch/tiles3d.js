// Watch mode: the real game laid out in 3D on the pavilion's table. All 144 tiles are drawn with two instanced
// meshes; layout(state) says where every tile belongs, and each tile glides there when the engine's state changes.
import * as THREE from '../vendor/three/three.module.min.js';
import { tileSVG, CJK_FONT } from '../ui/tiles-svg.js';
import { ALL_KINDS, sortTiles, buildTileSet, shuffle, rng, isBonus } from '../engine/tiles.js';

export const W = 0.0435, H = 0.058, D = 0.031;       // one tile: width, height, thickness
const HAND_R = 0.452, MELD_R = 0.462, WALL_R = 0.372;
const COLS = 8, ROWS = 6, CW = 192, CH = 256;
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

/** Every tile face in one picture. The characters are drawn as text so they use the game's own bundled font. */
function faceAtlas() {
  const c = document.createElement('canvas'); c.width = COLS * CW; c.height = ROWS * CH;
  const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  const k = CW / 60;
  const drawAll = async () => {
    g.clearRect(0, 0, c.width, c.height);
    // an invisible wash of ivory stops dark fringes when the picture is shrunk
    g.fillStyle = 'rgba(251,245,230,0.004)'; g.fillRect(0, 0, c.width, c.height);
    await Promise.all(ALL_KINDS.map((kind, i) => new Promise((done) => {
      const x0 = (i % COLS) * CW, y0 = Math.floor(i / COLS) * CH;
      const svg = tileSVG(kind, { labels: false, depth: 'flat', size: 60 });
      const at = svg.lastIndexOf('<g transform="translate(1 1)">');
      let art = svg.slice(at, svg.lastIndexOf('</g>') + 4);
      const texts = [...art.matchAll(/<text x="([\d.]+)" y="([\d.]+)" font-size="([\d.]+)" font-family="([^"]*)" font-weight="(\d+)" text-anchor="middle" fill="([^"]+)" ?>([^<]+)<\/text>/g)];
      art = art.replace(/<text[\s\S]*?<\/text>/g, '').replace('translate(1 1)', 'translate(0 0)');
      const im = new Image();
      const words = () => {
        for (const [, x, y, size, , weight, fill, ch] of texts) {
          g.font = `${weight} ${size * k}px ${/\d/.test(ch) ? 'system-ui, sans-serif' : CJK_FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = fill;
          g.fillText(ch, x0 + x * k, y0 + y * k);
        }
        done();
      };
      im.onload = () => { g.drawImage(im, x0 + 4, y0 + 5, CW - 8, CH - 10); words(); };
      im.onerror = words;
      im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 80" width="${CW}" height="${CH}">${art}</svg>`)}`;
    })));
    tex.needsUpdate = true;
  };
  return { tex, ready: (async () => { try { await document.fonts.load('800 40px "MJ Serif TC"', '萬東中'); } catch { /* system serif */ } await drawAll(); })() };
}

function roundedTile() {
  const g = new THREE.BoxGeometry(2, 2, 2, 6, 6, 6), p = g.attributes.position, n = g.attributes.normal, r = 0.0042;
  const m = (u, h) => { const a = Math.abs(u), s = Math.sign(u); return a > 0.9 ? s * h : a > 0.5 ? s * (h - r * 0.45) : a > 0.2 ? s * (h - r) : 0; };
  const v = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(m(p.getX(i), W / 2), m(p.getY(i), H / 2), m(p.getZ(i), D / 2));
    q.set(THREE.MathUtils.clamp(v.x, -W / 2 + r, W / 2 - r), THREE.MathUtils.clamp(v.y, -H / 2 + r, H / 2 - r), THREE.MathUtils.clamp(v.z, -D / 2 + r, D / 2 - r));
    v.sub(q).normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(q); p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

const quat = (yaw, pitch, roll = 0) => new THREE.Quaternion().setFromAxisAngle(Y, yaw).multiply(new THREE.Quaternion().setFromAxisAngle(X, pitch)).multiply(new THREE.Quaternion().setFromAxisAngle(Z, roll));
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

export function makeTiles(parent, TOP) {
  const N = 144, atlas = faceAtlas();
  const bodyM = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0 });
  bodyM.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying float vLz;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLz = position.z;');
    sh.fragmentShader = 'varying float vLz;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float back = smoothstep(${(-D * 0.1).toFixed(5)}, ${(-D * 0.13).toFixed(5)}, vLz);
      diffuseColor.rgb = mix(vec3(0.80, 0.745, 0.62), vec3(0.03, 0.22, 0.14), back);`);
  };
  const body = new THREE.InstancedMesh(roundedTile(), bodyM, N);
  const faceG = new THREE.PlaneGeometry(W * 0.93, H * 0.93); faceG.translate(0, 0, D / 2 + 0.0003);
  const cell = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); faceG.setAttribute('aCell', cell);
  const faceM = new THREE.MeshStandardMaterial({ map: atlas.tex, transparent: true, depthWrite: false, roughness: 0.45, color: 0xc4c4c4, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  faceM.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute vec2 aCell;\n' + sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\n vMapUv = vec2((uv.x + aCell.x) / ${COLS}.0, 1.0 - (1.0 - uv.y + aCell.y) / ${ROWS}.0);`);
  };
  const face = new THREE.InstancedMesh(faceG, faceM, N);
  for (const m of [body, face]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; parent.add(m); }
  body.castShadow = true; body.receiveShadow = true; face.receiveShadow = true; face.renderOrder = 3;

  const T = Array.from({ length: N }, (_, id) => ({ id, kind: null, p: new THREE.Vector3(0, -5, 0), q: new THREE.Quaternion(), a: null, off: new THREE.Vector3(), offT: new THREE.Vector3(), s: 1 }));
  const kindOf = new Map(buildTileSet().map((t) => [t.id, t.kind]));
  for (const t of T) { t.kind = kindOf.get(t.id); const i = ALL_KINDS.indexOf(t.kind); cell.setXY(t.id, i % COLS, Math.floor(i / COLS)); }

  // -------- where everything belongs
  const at = (seat, x, r, y) => new THREE.Vector3(x, y, r).applyAxisAngle(Y, seat * Math.PI / 2); // seat 0 = south (+z), 1 = east (+x), 2 = north, 3 = west
  const yaw = (seat) => seat * Math.PI / 2;
  const FLAT = D / 2 + 0.0005, STAND = H / 2 + 0.0008;
  let order = null; // the wall as it was built: tile id -> place
  function newWall(seed) {
    const wall = shuffle(buildTileSet(), rng(seed));
    order = new Map(wall.map((t, i) => [t.id, i]));
    return wall;
  }
  function wallPose(id, inWall) {
    const i = order.get(id), stack = Math.floor(i / 2), top = i % 2 === 0;
    const mate = i % 2 === 0 ? i + 1 : i - 1;
    const alone = inWall && !inWall.has(mate);
    // the walls run round the table from the dealer's right, each one stepped along so the corners lock
    const side = Math.floor(stack / 18), k = stack % 18, seat = (4 - side) % 4;
    const x = (8.5 - k) * (W + 0.0004) - 0.016;
    return { p: at(seat, x, WALL_R, FLAT + (top && !alone ? D + 0.0004 : 0)), q: quat(yaw(seat), Math.PI / 2) };
  }
  /** Poses for a whole game state. `show` = winner whose hand lies open; `tilt` = lean of the south hand. */
  function layout(st, { show = -1, showAll = false } = {}) {
    const out = new Map(), inWall = new Set(st.wall.map((t) => order.get(t.id)));
    for (const t of st.wall) out.set(t.id, { ...wallPose(t.id, inWall), z: 'wall' });
    for (let p = 0; p < 4; p++) {
      const drawn = st.drawn && st.turn === p && st.phase === 'turn' ? st.drawn.id : null;
      const hand = sortTiles(st.hands[p]).filter((t) => t.id !== drawn), last = st.hands[p].find((t) => t.id === drawn);
      if (last) hand.push(last);
      // one row: bonus tiles, hand, then open sets to the player's right
      const gap = 0.012, small = W * 0.0 + W;
      const bw = st.bonus[p].length * small + (st.bonus[p].length ? gap : 0);
      const sets = st.melds[p].map((m) => ({ m, w: m.kinds.length * W + (m.concealed ? 0 : H - W) + 0.007 }));
      const mw = sets.reduce((s, x) => s + x.w, 0) + (sets.length ? gap : 0);
      const hw = hand.length * W + (last ? gap : 0);
      const open = show === p || showAll, big = p === 0 && !open ? 1.17 : 1; // the viewer's own row is a touch larger, to read easily
      let x = -(bw + hw * big + mw) / 2;
      for (const b of st.bonus[p]) { out.set(b.id, { p: at(p, x + W / 2, MELD_R, FLAT), q: quat(yaw(p), -Math.PI / 2), z: 'bonus' }); x += small; }
      if (st.bonus[p].length) x += gap;
      hand.forEach((t) => {
        if (t === last) x += gap * big;
        out.set(t.id, open ? { p: at(p, x + W / 2, MELD_R - 0.004, FLAT), q: quat(yaw(p), -Math.PI / 2), z: 'open' }
          : { p: at(p, x + W * big / 2, HAND_R + (p === 0 ? 0.012 : 0), STAND * big), q: quat(yaw(p), p === 0 ? -0.24 : -0.05), z: 'hand', s: big });
        x += W * big;
      });
      if (sets.length) x += gap;
      for (const { m } of sets) {
        m.tiles.forEach((id, i) => {
          const side = id === m.claimedTileId && !m.concealed, w = side ? H : W;
          const down = m.type === 'kong' && m.concealed && (i === 0 || i === 3);
          out.set(id, { p: at(p, x + w / 2, MELD_R + (side ? (H - W) / 2 : 0), FLAT), q: quat(yaw(p), down ? Math.PI / 2 : -Math.PI / 2, side ? Math.PI / 2 : 0), z: 'meld' });
          x += w;
        });
        x += 0.007;
      }
      st.discards[p].forEach((t, i) => {
        const row = Math.floor(i / 6), col = i % 6, j = ((t.id * 37) % 17) / 17 - 0.5; // laid by hand, so never quite straight
        out.set(t.id, { p: at(p, (col - 2.5) * (W + 0.002) + j * 0.002, 0.172 + row * (H + 0.0025) + j * 0.002, FLAT), q: quat(yaw(p) + j * 0.07, -Math.PI / 2), z: 'pond' });
      });
    }
    return out;
  }

  // -------- movement
  function to(id, pose, { dur = 0.45, delay = 0, arc = 0.05, spin = 0 } = {}) {
    const t = T[id];
    t.s1 = pose.s || 1; t.zone = pose.z; t.goal = pose.p.clone(); t.goalQ = pose.q.clone();
    t.a = { p0: null, q0: null, s0: t.s, p1: t.goal, q1: t.goalQ, u: -delay, dur, arc, spin };
    if (!dur) { t.p.copy(t.goal); t.q.copy(t.goalQ); t.s = t.s1; t.a = null; }
  }
  /** Glide every tile whose place changed. `opt(id, pose, tile)` can tune single tiles. */
  function settle(poses, opt = {}) {
    for (const [id, pose] of poses) {
      const t = T[id];
      if (t.goal && t.goal.distanceToSquared(pose.p) < 1e-8 && Math.abs(t.goalQ.dot(pose.q)) > 0.99999) { t.zone = pose.z; continue; }
      const far = t.p.distanceTo(pose.p);
      to(id, pose, { dur: 0.28 + Math.min(0.35, far * 0.6), arc: far > 0.09 ? 0.03 + far * 0.06 : 0.0, ...(typeof opt === 'function' ? opt(id, pose, t) : opt) });
    }
  }
  const m4 = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), pp = new THREE.Vector3(), qq = new THREE.Quaternion();
  function update(dt) {
    for (const t of T) {
      const a = t.a;
      if (a) {
        a.u += dt;
        if (a.u >= 0) {
          if (!a.p0) { a.p0 = t.p.clone(); a.q0 = t.q.clone(); a.s0 = t.s; }
          const f = Math.min(1, a.u / a.dur), e = ease(f);
          t.p.lerpVectors(a.p0, a.p1, e); t.p.y += Math.sin(Math.PI * e) * a.arc;
          t.q.slerpQuaternions(a.q0, a.q1, e); t.s = a.s0 + (t.s1 - a.s0) * e;
          if (f >= 1) { t.p.copy(a.p1); t.q.copy(a.q1); t.a = null; }
        }
      }
      t.off.lerp(t.offT, 1 - Math.exp(-dt * 11));
      pp.copy(t.p).add(t.off); pp.y += TOP; qq.copy(t.q);
      m4.compose(pp, qq, one.setScalar(t.s)); body.setMatrixAt(t.id, m4); face.setMatrixAt(t.id, m4);
    }
    body.instanceMatrix.needsUpdate = true; face.instanceMatrix.needsUpdate = true;
  }
  /** Lift one of the viewer's tiles a little (a hover), or put it back. */
  function lift(id, h = 0.016, fwd = 0) { T[id].offT.set(0, h, -fwd); }
  function calm() { for (const t of T) t.offT.set(0, 0, 0); }

  // -------- washing the tiles: all 144 face down, pushed round and round
  let wash = null;
  function startWash() {
    wash = T.map((t, i) => ({ r: Math.sqrt((i + 0.5) / N) * 0.4, a: i * 2.399, s: 0.82 + ((i * 7) % 10) / 34, y: (i * 13 % 5) * 0.55, spin: i * 1.7 + (i * i) % 7 }));
    T.forEach((t) => { t.a = null; t.goal = null; });
    washStep(0, 1);
  }
  let washT = 0;
  function washStep(dt, power = 1) {
    if (!wash) return; washT += dt * power;
    T.forEach((t, i) => {
      const w = wash[i], a = w.a + washT * (0.95 - w.r * 0.9) * w.s + Math.sin(washT * 1.3 + i * 0.9) * 0.16, r = Math.max(0.03, w.r + Math.sin(washT * 1.9 * w.s + i * 2.1) * 0.05);
      t.p.set(Math.cos(a) * r, FLAT + w.y * 0.006 + (i % 4 === 0 ? 0.012 : 0), Math.sin(a) * r);
      t.q.copy(quat(w.spin + washT * 1.4 * w.s * (i % 2 ? 1 : -1), Math.PI / 2 + Math.sin(washT * 3 + i) * 0.03));
    });
  }
  function endWash() { wash = null; }

  const show = (on) => { body.visible = face.visible = on; T.shown = on; };
  /** Before a hand: the four walls standing ready, as the last game left them. */
  function park() { const wall = newWall(7), all = new Set(wall.map((_, i) => i)); endWash(); calm(); for (const t of wall) to(t.id, { ...wallPose(t.id, all), z: 'wall' }, { dur: 0 }); }
  return { show, park, T, ready: atlas.ready, faceM, bodyM, body, face, order: () => order, newWall, wallPose, layout, settle, to, update, lift, calm, startWash, washStep, endWash, at,
    pos: (id, v = new THREE.Vector3()) => v.copy(T[id].p).add(T[id].off).setY(T[id].p.y + T[id].off.y + TOP), isBonus, busy: () => T.some((t) => t.a) };
}
