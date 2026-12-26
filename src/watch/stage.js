// Watch mode: the pavilion as a stage. Owns the game clock, the camera, the light on the table and the sages' hands.
import * as THREE from '../vendor/three/three.module.min.js';
import { createGarden } from '../ui/garden3d.js';
import { makeTiles } from './tiles3d.js';
import { beautify } from './beauty.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp;
const smoother = (x) => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };

/** A brocade cloth with a gold border and a cloud-lattice weave, painted once. */
function clothTexture() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 60, S / 2, S / 2, S * 0.72); gr.addColorStop(0, '#256b52'); gr.addColorStop(1, '#123c2f');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(190,226,196,.07)'; g.lineWidth = 2;
  for (let y = -1; y < 18; y++) for (let x = -1; x < 18; x++) { const X = x * 64 + (y % 2) * 32, Y = y * 60; for (const r of [30, 21, 12]) { g.beginPath(); g.arc(X, Y, r, Math.PI, 0); g.stroke(); } }
  for (let i = 0; i < 26000; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.018)' : 'rgba(0,0,0,.03)'; g.fillRect(Math.random() * S, Math.random() * S, 1 + Math.random() * 3, 1); }
  g.strokeStyle = 'rgba(214,172,92,.75)'; g.lineWidth = 5; g.strokeRect(16, 16, S - 32, S - 32); g.lineWidth = 1.6; g.strokeRect(27, 27, S - 54, S - 54);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** The small lacquered wind plaque in the middle of the table, and a gold pointer that turns to whoever is playing. */
function plaque(zh = '東') {
  const G = new THREE.Group(), S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const draw = () => { g.fillStyle = '#7c1e16'; g.beginPath(); g.arc(128, 128, 128, 0, 7); g.fill(); g.strokeStyle = '#d9b05e'; g.lineWidth = 7; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(128, 128, 101, 0, 7); g.stroke();
    g.fillStyle = '#f3dca6'; g.font = '800 128px "MJ Serif TC",serif'; g.textAlign = 'center'; g.fillText(zh, 128, 174); tex.needsUpdate = true; };
  draw(); document.fonts?.load('800 40px "MJ Serif TC"', zh).then(draw, () => {});
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.054, 0.012, 48), [new THREE.MeshStandardMaterial({ color: 0x4a120c, roughness: 0.35 }), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 }), new THREE.MeshStandardMaterial({ color: 0x4a120c })]);
  disc.position.y = 0.006; disc.rotation.y = Math.PI / 2; disc.castShadow = disc.receiveShadow = true; G.add(disc);
  const sh = new THREE.Shape(); sh.moveTo(-0.017, 0); sh.quadraticCurveTo(0, 0.006, 0.017, 0); sh.lineTo(0, 0.026); sh.closePath();
  const tip = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 2, curveSegments: 12 }), new THREE.MeshStandardMaterial({ color: 0xf0c566, emissive: 0xd88a20, emissiveIntensity: 0.9, metalness: 0.5, roughness: 0.3 }));
  const hub = new THREE.Group(); tip.rotation.x = Math.PI / 2; tip.position.set(0, 0.006, 0.062); hub.add(tip); G.add(hub);
  G.userData = { hub }; return G;
}

export async function createStage(canvas, { quality, K }) {
  const ctl = await createGarden(canvas, { quality });
  const P = ctl.parts, { scene, camera, renderer, atmo, FLOOR, TABLE_H, aimBone } = P;
  const TOP = TABLE_H + 0.021;
  await ctl.setMode('home', { tutor: 'confucius', cast: ['laozi', 'zhuangzi', 'buddha'] });
  const figs = [...P.state.cast];               // 0 south Confucius, 1 east Laozi, 2 north Zhuangzi, 3 west the Buddha
  P.state.mode = 'watch';
  scene.traverse((o) => { if (o.isInstancedMesh && o.count === 112) o.visible = false; }); // the little set dressing: real tiles replace it

  // -------- the table: cloth, tiles, plaque, and one warm lamp overhead that throws soft shadows
  const table = new THREE.Group(); scene.add(table);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshStandardMaterial({ map: clothTexture(), roughness: 0.95 }));
  cloth.rotation.x = -Math.PI / 2; cloth.position.y = TOP - 0.0006; cloth.receiveShadow = true; table.add(cloth);
  const tiles = makeTiles(table, TOP);
  const disc = plaque(); disc.position.y = TOP; table.add(disc);
  const lowQ = quality === 'low';
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const lamp = new THREE.SpotLight(0xffe2b8, 9, 6, 0.62, 0.75, 1.6);
  lamp.position.set(-0.55, FLOOR + 2.25, 0.75); lamp.target.position.set(0, TABLE_H, 0); scene.add(lamp, lamp.target);
  lamp.castShadow = true; lamp.shadow.mapSize.setScalar(lowQ ? 1024 : 2048); lamp.shadow.camera.near = 0.6; lamp.shadow.camera.far = 3.4; lamp.shadow.bias = -0.0006; lamp.shadow.normalBias = 0.004; lamp.shadow.radius = 5;
  const bounce = new THREE.PointLight(0xffd9ac, 0.8, 3.2, 1.4); bounce.position.set(0, TABLE_H + 0.5, 0.05); scene.add(bounce); // light thrown back up off the table onto the faces
  const eye = new THREE.PointLight(0xffe6cc, 0, 3.4, 1.2); scene.add(eye); // a little light from the camera's side, so nobody is a silhouette
  for (const f of figs) f.root.traverse((o) => { if (o.isMesh && !o.material.transparent) { o.castShadow = true; o.receiveShadow = true; } });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3.0, 6), new THREE.MeshStandardMaterial({ color: 0x5a3320 }));
  floor.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * 2.2; }); floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR + 0.034; floor.receiveShadow = true; scene.add(floor);

  // -------- the clock: everything waits on game time, so pausing stops everything
  const S = { ctl, P, THREE, tiles, figs, floor, time: 0, tick: null, dt: 0, TOP };
  const waits = new Set();
  S.wait = (s) => new Promise((ok) => waits.add({ at: S.time + s, ok }));
  S.stopAll = () => waits.clear();
  let paused = false;
  S.pause = (on) => { paused = on; document.body.classList.toggle('w-hold', on); if (on) ctl.stop(); else ctl.start(); };

  const look = beautify(S, { quality });

  // -------- light, weather and season, set at once (always behind a fade)
  S.lampGain = 1;
  S.sky = ({ hour = 16.8, weather = 'clear', season = 'summer', settled = 0, drift = 0, lamp: L = 1 }) => {
    ctl.setSeason(season); ctl.setWeather(weather); ctl.setTime('watch'); atmo.state.targetHour = null; atmo.state.mode = 'fixed';
    const W = { clear: [0.15, 0, 0, 0, 0, 0], cloudy: [0.6, 0, 0.12, 0, 0.18, 0.28], mist: [0.35, 0, 0.85, 0, 0.1, 0.25], rain: [0.95, 1, 0.3, 0, 0.3, 0.45], snow: [0.6, 0, 0.18, 1, 0.12, 0.35] }[weather];
    ['cloud', 'rain', 'mist', 'snow', 'dim', 'grey'].forEach((k, i) => { atmo.state[k] = W[i]; });
    atmo.state.hour = hour; atmo.state.settled = settled; S.drift = drift; S.lampGain = L; look.season(season, settled);
  };

  // -------- the sages' hands and eyes
  const reach = figs.map(() => ({ w: 0, want: 0, side: 'Right', at: V(), goal: V(), until: 0 }));
  /** A seated player stretches a hand to a point on the table for `hold` seconds. */
  S.reach = (p, point, hold = 0.6) => {
    const r = reach[p], f = figs[p]; const l = f.root.worldToLocal(point.clone());
    if (r.w < 0.15) { r.side = l.x > 0.05 ? 'Left' : 'Right'; r.at.copy(point); }
    r.goal.copy(point); r.want = 1; r.until = S.time + hold;
  };
  S.gaze = (p, point, hold = 3) => {
    const f = figs[p], g = f.gaze; if (!g) return; const l = f.root.worldToLocal(point.clone());
    g.ty = clamp(Math.atan2(l.x, l.z), -0.9, 0.9); g.tp = clamp((0.62 - l.y) * 0.75 / Math.max(0.3, Math.hypot(l.x, l.z)), -0.1, 0.5); g.tr = 0; g.next = g.t + hold;
  };
  const a1 = V(), a2 = V(), a3 = V(), d1 = V(), pole = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), ax = V();
  function arms(dt) {
    figs.forEach((f, p) => {
      const r = reach[p], b = f.bones; if (!f.root.visible || !b.Hips) return;
      if (S.time > r.until) r.want = 0;
      r.w += (r.want - r.w) * (1 - Math.exp(-dt * (r.want ? 7 : 4))); r.at.lerp(r.goal, 1 - Math.exp(-dt * 9));
      if (r.w < 0.01) return;
      const w = smoother(r.w), out = V(Math.sin(f.root.rotation.y), 0, Math.cos(f.root.rotation.y)), far = clamp((r.at.clone().sub(f.root.position).setY(0).length() - 0.3) / 0.5, 0, 1);
      ax.set(1, 0, 0).applyQuaternion(f.root.quaternion); // lean in from the waist
      for (const [n, k] of [['Spine01', 0.2], ['Spine', 0.2], ['Spine02', 0.1]]) { const B = b[n]; if (!B) continue; q1.setFromAxisAngle(ax, k * w * (0.25 + far)); B.getWorldQuaternion(q2); B.parent.getWorldQuaternion(q3); B.quaternion.copy(q3.invert().multiply(q1.multiply(q2))); B.updateMatrixWorld(true); }
      const A = b[r.side + 'Arm'], F = b[r.side + 'ForeArm'], H = b[r.side + 'Hand']; if (!A || !F || !H) return;
      A.getWorldPosition(a1); F.getWorldPosition(a2); H.getWorldPosition(a3);
      const la = a1.distanceTo(a2), lb = a2.distanceTo(a3); d1.copy(r.at).setY(r.at.y + 0.06).sub(a1);
      const L = clamp(d1.length(), 0.05, (la + lb) * 0.985); d1.normalize();
      const c = clamp((la * la + L * L - lb * lb) / (2 * la * L), -1, 1), hgt = la * Math.sqrt(1 - c * c);
      pole.set((r.side === 'Left' ? 1 : -1) * 0.75, -0.75, 0).applyQuaternion(f.root.quaternion); pole.addScaledVector(d1, -pole.dot(d1)).normalize();
      const elbow = a1.clone().addScaledVector(d1, la * c).addScaledVector(pole, hgt), wrist = a1.clone().addScaledVector(d1, L);
      aimBone(A, F, elbow.clone().sub(a1).normalize(), w); F.getWorldPosition(a2); aimBone(F, H, wrist.sub(a2).normalize(), w);
    });
  }

  // -------- the camera: named rigs, eased from one to the next round the table (never through anybody)
  let fresh = false; const rig = { cur: null, t0: 0, old: null, oldT0: 0, s0: 0, dur: 0 };
  const aspect = () => camera.aspect;
  const fit = (fov, a = 1.778, most = 74) => { const k = Math.max(1, a / aspect()); return Math.min(most, 2 * Math.atan(Math.tan(fov * Math.PI / 360) * k) * 180 / Math.PI); };
  S.fit = fit; S.V = V; S.aspect = aspect;
  /** shot(fn(u, out), glideSeconds): out = { p, l, fov, float } */
  S.shot = (fn, glide = 0) => { rig.old = glide ? rig.cur : null; rig.oldT0 = rig.t0; rig.cur = fn; rig.t0 = S.time; rig.s0 = S.time; rig.dur = glide; fresh = !glide; };
  S.gliding = () => rig.old && S.time - rig.s0 < rig.dur;
  const A = { p: V(), l: V(), fov: 40, float: 0.004 }, B = { p: V(), l: V(), fov: 40, float: 0.004 };
  const cyl = (v) => [Math.atan2(v.x, v.z), Math.hypot(v.x, v.z), v.y];
  let hideNear = true;
  function view() {
    if (!rig.cur) return;
    rig.cur(S.time - rig.t0, A);
    const f = rig.old ? smoother((S.time - rig.s0) / rig.dur) : 1;
    if (f < 1) {
      rig.old(S.time - rig.oldT0, B);
      const [a0, r0, y0] = cyl(B.p), [b1, r1, y1] = cyl(A.p); let da = b1 - a0; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
      const a = a0 + da * f, r = r0 + (r1 - r0) * f; A.p.set(Math.sin(a) * r, y0 + (y1 - y0) * f + Math.sin(Math.PI * f) * Math.abs(da) * 0.12, Math.cos(a) * r);
      A.l.lerpVectors(B.l, A.l, f); A.fov = B.fov + (A.fov - B.fov) * f; A.float = B.float + (A.float - B.float) * f;
    } else rig.old = null;
    const t = S.time, k = A.float; // a breath of movement, never a tripod
    A.p.x += Math.sin(t * 0.43) * k; A.p.y += Math.sin(t * 0.57 + 1) * k * 0.7; A.p.z += Math.cos(t * 0.37) * k;
    camera.position.copy(A.p); camera.up.set(Math.sin(t * 0.23) * k * 0.25, 1, 0); camera.lookAt(A.l);
    if (Math.abs(camera.fov - A.fov) > 0.001) { camera.fov = A.fov; camera.updateProjectionMatrix(); }
    // whoever's seat the camera is sitting in steps out of the picture
    if (hideNear) figs.forEach((g) => { const dx = camera.position.x - g.root.position.x, dz = camera.position.z - g.root.position.z, y = camera.position.y - FLOOR; g.root.visible = !(Math.hypot(dx, dz) < 0.62 && y < 1.5) && !(S.alone && g === figs[0]); });
  }

  // -------- picture quality steps down by itself if frames run slow
  let slow = 0, ratio = Math.min(1.5, renderer.getPixelRatio()), frames = 0; renderer.setPixelRatio(ratio); ctl.resize();
  function govern(raw) {
    if (++frames < 60) return; slow = slow * 0.97 + (raw > 0.03 ? 0.03 : 0);
    if (slow > 0.6 && ratio > 0.7) { ratio = Math.max(0.7, ratio * 0.85); renderer.setPixelRatio(ratio); ctl.resize(); slow = 0; frames = 0; }
  }
  let turnTo = 0, turnNow = 0; S.point = (p) => { turnTo = p * Math.PI / 2; };
  let lastNow = 0;
  P.state.stage = (t, dt0) => {
    const now = performance.now(); govern((now - lastNow) / 1000); lastNow = now;
    if (paused) { ctl.stop(); return; }
    const dt = Math.min(dt0, 0.1); S.dt = dt; S.time += dt;
    if (S.drift) atmo.state.hour = (atmo.state.hour + S.drift * dt + 24) % 24;
    for (const w of [...waits]) if (S.time >= w.at) { waits.delete(w); w.ok(); }
    S.tick?.(dt, S.time);
    tiles.update(dt); arms(dt);
    let d = turnTo - turnNow; d = Math.atan2(Math.sin(d), Math.cos(d)); turnNow += d * (1 - Math.exp(-dt * 6)); disc.userData.hub.rotation.y = turnNow;
    const n = atmo.state.night; lamp.intensity = (8.5 + n * 2.2) * S.lampGain; bounce.intensity = 1.0 + n * 0.3; eye.position.copy(camera.position); eye.position.y += 0.35; eye.intensity = Math.hypot(eye.position.x, eye.position.z) < 3 ? 0.9 : 0; lamp.color.setRGB(1, 0.88 - n * 0.08, 0.72 - n * 0.16);
    if (P.pav.glow) P.pav.glow.intensity *= 0.45;
    view(); if (fresh) { fresh = false; look.clear(); } S.after?.(dt);
    look.daily(dt); camera.updateMatrixWorld(); look.mirror(A.float > 0.01 || S.mirror ? 1 : 3);
    renderer.render(scene, camera);
  };
  await tiles.ready;
  return S;
}
