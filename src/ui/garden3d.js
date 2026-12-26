// The living 3D backdrop: a hexagonal pavilion (亭) on a lotus pond in a Chinese garden at golden hour,
// with the philosophers standing at the mahjong table. Everything except the characters is built in code.
// Loaded lazily by src/ui/garden.js only when WebGL is available and the setting allows it.
import * as THREE from '../vendor/three/three.module.min.js';
import { GLTFLoader } from '../vendor/three/addons/loaders/GLTFLoader.js';
import { createAtmosphere, setWeatherSeason } from './garden-weather.js';
import { addProps } from './garden-props.js';
import { bake } from './garden-bake.js';

const TAU = Math.PI * 2;
const FLOOR = 0.42;           // pavilion floor height above the water
const TABLE_H = FLOOR + 0.34;  // top of the low kang table (炕桌) the philosophers sit around
const SEAT_R = 0.86;           // cushion distance from the table centre

// Seeded random so the garden looks the same every visit.
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = mulberry(1987);
const rr = (a, b) => a + (b - a) * R();

const SUN_DIR = new THREE.Vector3(-0.55, 0.42, -0.72).normalize();

// ------------------------------------------------------------------------------------------------ sky
function makeSky(U) {
  const g = new THREE.SphereGeometry(400, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTime: { value: 0 }, uSun: U.uSun, uHorizon: U.uHorizon, uMid: U.uMid, uTop: U.uTop, uSunCol: U.uSunCol,
      uCloudCol: U.uCloudCol, uCloud: U.uCloud, uStars: U.uStars, uMoon: U.uMoon, uMoonDir: U.uMoonDir },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vDir; uniform float uTime; uniform vec3 uSun;
      uniform vec3 uHorizon, uMid, uTop, uSunCol, uCloudCol, uMoonDir; uniform float uCloud, uStars, uMoon;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<4;i++){ v+=a*noise(p); p*=2.03; a*=0.5; } return v; }
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.2, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.18, h));
        col = mix(col, uTop, smoothstep(0.15, 0.85, h));
        float sd = max(dot(d, uSun), 0.0);
        col += uSunCol * (pow(sd, 40.0) * 0.9 + pow(sd, 6.0) * 0.25) * smoothstep(-0.08, 0.05, uSun.y);
        // stars, twinkling
        if (uStars > 0.01) {
          vec2 sp = vec2(atan(d.z, d.x) * 90.0, d.y * 160.0);
          vec2 cell = floor(sp); float r = hash(cell);
          float tw = 0.6 + 0.4 * sin(uTime * (1.0 + r * 3.0) + r * 50.0);
          float star = step(0.985, r) * smoothstep(0.35, 0.0, length(fract(sp) - 0.5)) * tw;
          col += vec3(0.9, 0.92, 1.0) * star * uStars * smoothstep(0.04, 0.3, d.y);
        }
        // moon with a soft halo
        float md = dot(d, uMoonDir);
        col += vec3(1.0, 0.96, 0.86) * (smoothstep(0.99955, 0.99975, md) * 1.3 + pow(max(md, 0.0), 300.0) * 0.35 + pow(max(md, 0.0), 30.0) * 0.06) * uMoon;
        // drifting clouds, thin and painterly; thicker and faster with weather
        vec2 uv = d.xz / max(d.y + 0.12, 0.05) * 0.9 + vec2(uTime * (0.011 + uCloud * 0.008), uTime * 0.004);
        float c = smoothstep(0.6 - uCloud * 0.42, 0.82 - uCloud * 0.3, fbm(uv * 1.3));
        vec3 cloud = mix(uCloudCol, uCloudCol * 0.82, smoothstep(0.1, 0.5, h) * uCloud);
        col = mix(col, cloud, c * smoothstep(0.0, 0.2, h) * (0.7 + uCloud * 0.28));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = -10; mesh.frustumCulled = false;
  return mesh;
}

// ------------------------------------------------------------------------------------------------ mountains
function makeMountains() {
  const group = new THREE.Group();
  const layers = [
    { r: 150, h: 46, color: 0x9a8fa6, seed: 3, amp: 0.55 },
    { r: 110, h: 30, color: 0x7f8a8e, seed: 7, amp: 0.65 },
    { r: 78, h: 17, color: 0x5d7468, seed: 11, amp: 0.8 },
  ];
  for (const L of layers) {
    const seg = 160, pos = [], idx = [];
    const rnd = mulberry(L.seed);
    const ph = [rnd() * TAU, rnd() * TAU, rnd() * TAU, rnd() * TAU];
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * TAU;
      let y = Math.sin(a * 3 + ph[0]) * 0.35 + Math.sin(a * 7 + ph[1]) * 0.25 + Math.sin(a * 13 + ph[2]) * 0.18 + Math.sin(a * 29 + ph[3]) * 0.08;
      y = Math.pow(Math.max(0, 0.55 + y * L.amp), 1.6) * L.h;
      const x = Math.cos(a) * L.r, z = Math.sin(a) * L.r;
      pos.push(x, -2, z, x, y, z);
      if (i < seg) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.MeshBasicMaterial({ color: L.color, side: THREE.DoubleSide, fog: true });
    m.userData.base = new THREE.Color(L.color); group.userData.mats = [...(group.userData.mats || []), m];
    group.add(new THREE.Mesh(g, m));
  }
  return group;
}

// ------------------------------------------------------------------------------------------------ water
function makeWater(quality, U) {
  const g = new THREE.CircleGeometry(70, quality === 'low' ? 48 : 96);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      uTime: { value: 0 }, uSun: U.uSun, uSkyCol: U.uWaterSky, uDeep: U.uDeep, uShallow: U.uShallow, uSpecCol: U.uSpecCol, uRain: U.uRain, uGlow: U.uGlow,
      uRipples: { value: [new THREE.Vector4(0, 0, -100, 0), new THREE.Vector4(0, 0, -100, 0), new THREE.Vector4(0, 0, -100, 0), new THREE.Vector4(0, 0, -100, 0)] },
      fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 1000 },
    },
    fog: true,
    vertexShader: `
      varying vec3 vWorld; varying float vFogDepth;
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vWorld = w.xyz; vec4 mv = viewMatrix * w; vFogDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uSun; uniform vec4 uRipples[4];
      uniform vec3 uSkyCol, uDeep, uShallow, uSpecCol; uniform float uRain, uGlow;
      float hash2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 15731.743); }
      uniform vec3 fogColor; uniform float fogNear; uniform float fogFar;
      varying vec3 vWorld; varying float vFogDepth;
      void main(){
        vec2 p = vWorld.xz;
        float t = uTime;
        // layered small waves -> normal
        vec2 d = vec2(0.0);
        d += 0.022 * vec2(cos(p.x*1.7 + t*1.1), cos(p.y*1.9 - t*0.9));
        d += 0.014 * vec2(cos(p.x*3.9 + p.y*1.3 + t*1.7), cos(p.y*4.3 - p.x*0.7 + t*1.4));
        d += 0.008 * vec2(cos(p.x*9.1 - t*2.3 + p.y*2.0), cos(p.y*8.7 + t*2.1));
        // ripple rings (fish, falling petals)
        for (int i = 0; i < 4; i++) {
          vec4 r = uRipples[i]; float age = t - r.z;
          if (age > 0.0 && age < 4.0) {
            vec2 q = p - r.xy; float dist = length(q); float front = age * 0.9;
            float ring = exp(-pow((dist - front) * 6.0, 2.0)) * (1.0 - age / 4.0) * r.w;
            d += normalize(q + 1e-4) * ring * 0.25 * sin(dist * 22.0 - age * 9.0);
          }
        }
        // raindrops: one ring per 0.7 m cell, each at its own moment
        if (uRain > 0.01) {
          for (int L = 0; L < 2; L++) {
            vec2 g = p * (L == 0 ? 1.4 : 2.3) + float(L) * 7.0; vec2 cell = floor(g); vec2 f = fract(g) - 0.5;
            float r = hash2(cell); vec2 c = vec2(hash2(cell + 3.1), hash2(cell + 7.7)) - 0.5;
            float age = fract(t * (0.6 + r * 0.5) + r * 9.0);
            vec2 q = f - c * 0.6; float dist = length(q);
            float ring = exp(-pow((dist - age * 0.45) * 22.0, 2.0)) * (1.0 - age);
            d += normalize(q + 1e-4) * ring * 0.09 * uRain;
          }
        }
        vec3 n = normalize(vec3(-d.x, 1.0, -d.y));
        vec3 v = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        float centre = smoothstep(14.0, 2.0, length(p));
        vec3 col = mix(uDeep, uShallow, centre * 0.6);
        col = mix(col, uSkyCol, clamp(fres * 0.7 + 0.04, 0.0, 0.85));
        vec3 h = normalize(uSun + v);
        float spec = pow(max(dot(n, h), 0.0), 220.0);
        col += uSpecCol * spec * 1.6;
        // lantern light pooled on the water around the pavilion, shimmering with the waves
        float pool = smoothstep(6.5, 3.0, length(p)) * (0.55 + 0.45 * sin(p.x * 3.0 + d.x * 40.0 + t)) ;
        col += vec3(1.0, 0.55, 0.25) * pool * uGlow * 0.35;
        float alpha = mix(0.78, 0.97, fres);
        float fogF = smoothstep(fogNear, fogFar, vFogDepth);
        gl_FragColor = vec4(mix(col, fogColor, fogF), alpha);
      }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.position.y = 0; mesh.renderOrder = 2;
  return mesh;
}

// Pond bed so the water has depth and koi have something to swim over.
function makePondBed() {
  const g = new THREE.CircleGeometry(70, 64); g.rotateX(-Math.PI / 2);
  const m = new THREE.MeshLambertMaterial({ color: 0x1d3a31 });
  const mesh = new THREE.Mesh(g, m); mesh.position.y = -0.9; return mesh;
}

// ------------------------------------------------------------------------------------------------ pavilion
const LACQUER = 0x9e2a20, LACQUER_D = 0x6d1a13, GOLD = 0xc9a04a, ROOF = 0x2e3a3a, STONE = 0xbdb3a1;

/** Hexagon radius at angle a (vertices at multiples of 60°). */
function hexR(a, R0) { const s = TAU / 6; const t = ((a % s) + s) % s - s / 2; return R0 * Math.cos(s / 2) / Math.cos(t); }

function roofGeometry(R0, H, lift, base) {
  const AS = 96, RS = 14, pos = [], uv = [], idx = [];
  for (let j = 0; j <= RS; j++) {
    const t = j / RS; // 0 = eave, 1 = apex
    for (let i = 0; i <= AS; i++) {
      const a = (i / AS) * TAU;
      const corner = Math.pow(Math.abs(Math.cos(3 * a)), 6);
      const r = hexR(a, R0) * (1 - t) * (1 + 0.06 * corner * (1 - t));
      const y = base + H * Math.pow(t, 1.9) + lift * corner * Math.pow(1 - t, 4);
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r); uv.push(i / AS, t);
    }
  }
  for (let j = 0; j < RS; j++) for (let i = 0; i < AS; i++) {
    const a = j * (AS + 1) + i, b = a + AS + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

let _haloTex = null;
function haloMat(color = 0xffb060) {
  if (!_haloTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); _haloTex = new THREE.CanvasTexture(c);
  }
  return new THREE.SpriteMaterial({ map: _haloTex, color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
}

function makePavilion(quality, lights) {
  const P = new THREE.Group();
  const lam = (c, extra = {}) => new THREE.MeshLambertMaterial({ color: c, ...extra });
  const RAD = 2.75;
  // stone platform with a step and a carved band
  const base = new THREE.Mesh(new THREE.CylinderGeometry(RAD + 0.35, RAD + 0.55, FLOOR + 0.9, 6), lam(STONE));
  base.position.y = FLOOR / 2 - 0.45; base.rotation.y = Math.PI / 6; P.add(base);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(RAD + 0.37, RAD + 0.37, 0.08, 6), lam(0x8f8574));
  band.position.y = FLOOR - 0.12; band.rotation.y = Math.PI / 6; P.add(band);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(RAD + 0.3, RAD + 0.3, 0.06, 6), lam(0x7a4a32));
  floor.position.y = FLOOR; floor.rotation.y = Math.PI / 6; P.add(floor);
  // pillars at the hexagon corners
  const pillarG = new THREE.CylinderGeometry(0.11, 0.12, 2.6, 12);
  const capG = new THREE.CylinderGeometry(0.16, 0.13, 0.12, 12);
  const corners = [];
  for (let k = 0; k < 6; k++) {
    const a = k * TAU / 6;
    const x = Math.cos(a) * RAD, z = Math.sin(a) * RAD; corners.push([x, z, a]);
    const p = new THREE.Mesh(pillarG, lam(LACQUER)); p.position.set(x, FLOOR + 1.3, z); P.add(p);
    const c = new THREE.Mesh(capG, lam(GOLD)); c.position.set(x, FLOOR + 0.06, z); P.add(c);
    const c2 = c.clone(); c2.position.y = FLOOR + 2.56; P.add(c2);
  }
  // beams and lattice frieze between pillars; railings except at the bridge side (k = 1, south-east)
  for (let k = 0; k < 6; k++) {
    const [x1, z1] = corners[k], [x2, z2] = corners[(k + 1) % 6];
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, len = Math.hypot(x2 - x1, z2 - z1), ang = Math.atan2(z2 - z1, x2 - x1);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(len, 0.16, 0.14), lam(LACQUER_D));
    beam.position.set(mx, FLOOR + 2.5, mz); beam.rotation.y = -ang; P.add(beam);
    const frieze = new THREE.Mesh(new THREE.BoxGeometry(len - 0.25, 0.26, 0.04), lam(GOLD, { emissive: 0x2a1a05 }));
    frieze.position.set(mx, FLOOR + 2.28, mz); frieze.rotation.y = -ang; P.add(frieze);
    // lattice bars under the frieze
    const bars = 9;
    for (let b = 1; b < bars; b++) {
      const f = b / bars;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.03), lam(LACQUER_D));
      bar.position.set(x1 + (x2 - x1) * f, FLOOR + 2.05, z1 + (z2 - z1) * f); P.add(bar);
    }
    if (k === 1) continue; // entrance to the bridge
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len - 0.2, 0.07, 0.1), lam(LACQUER));
    rail.position.set(mx, FLOOR + 0.55, mz); rail.rotation.y = -ang; P.add(rail);
    const low = rail.clone(); low.position.y = FLOOR + 0.16; P.add(low);
    for (let b = 1; b < 7; b++) {
      const f = b / 7;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.05), lam(LACQUER_D));
      post.position.set(x1 + (x2 - x1) * f, FLOOR + 0.35, z1 + (z2 - z1) * f); P.add(post);
    }
  }
  // the roof: tiles on top, red lacquer underneath, upturned eaves
  const rg = roofGeometry(RAD + 1.15, 2.1, 0.55, FLOOR + 2.55);
  const roofTop = new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ color: ROOF, side: THREE.FrontSide, emissive: 0x000000 }));
  const roofUnder = new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ color: 0x8a2c1f, side: THREE.BackSide }));
  P.add(roofTop, roofUnder);
  // tile ridges along the six hips
  for (let k = 0; k < 6; k++) {
    const a = k * TAU / 6, pts = [];
    for (let j = 0; j <= 16; j++) {
      const t = j / 16, r = (RAD + 1.15) * 1.06 * (1 - t) + 0.001;
      pts.push(new THREE.Vector3(Math.cos(a) * r, FLOOR + 2.6 + 2.1 * Math.pow(t, 1.9) + 0.55 * Math.pow(1 - t, 4), Math.sin(a) * r));
    }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.07, 6), lam(0x1f2828));
    P.add(tube);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), lam(GOLD, { emissive: 0x3a2400 }));
    tip.position.copy(pts[0]); P.add(tip);
  }
  // finial (寶頂)
  const fin = new THREE.Group();
  const f1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 0.25, 12), lam(GOLD, { emissive: 0x3a2400 }));
  const f2 = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), lam(GOLD, { emissive: 0x3a2400 }));
  const f3 = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 12), lam(GOLD, { emissive: 0x3a2400 }));
  f2.position.y = 0.28; f3.position.y = 0.62; fin.add(f1, f2, f3); fin.position.y = FLOOR + 4.62; P.add(fin);

  // mahjong table with a little wall of tiles
  const table = new THREE.Group();
  const wood = lam(0x4a2416), woodD = lam(0x34170d);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.035, 1.0), lam(0x1f5c47));
  top.position.y = TABLE_H; table.add(top);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 1.1), wood);
  rim.position.y = TABLE_H - 0.035; table.add(rim);
  const apron = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.07, 1.02), woodD);
  apron.position.y = TABLE_H - 0.1; table.add(apron);
  for (const [x, z] of [[-0.49, -0.49], [0.49, -0.49], [-0.49, 0.49], [0.49, 0.49]]) {
    const legH = TABLE_H - FLOOR - 0.06;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, legH, 0.07), wood); leg.position.set(x, FLOOR + legH / 2, z); table.add(leg);
    // horse-hoof foot turning inwards (馬蹄足)
    const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.09), woodD); hoof.position.set(x * 0.96, FLOOR + 0.025, z * 0.96); table.add(hoof);
  }
  const tileG = new THREE.BoxGeometry(0.045, 0.03, 0.06);
  const tiles = new THREE.InstancedMesh(tileG, new THREE.MeshLambertMaterial({ color: 0xf4ecd8 }), 4 * 14 * 2);
  const backs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, 0.012, 0.06), new THREE.MeshLambertMaterial({ color: 0x2f7a5e }), 4 * 14 * 2);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), s1 = new THREE.Vector3(1, 1, 1);
  let n = 0;
  for (let side = 0; side < 4; side++) {
    const rot = side * Math.PI / 2; q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot);
    for (let i = 0; i < 14; i++) for (let layer = 0; layer < 2; layer++) {
      const lx = (i - 6.5) * 0.048, lz = 0.33;
      const v = new THREE.Vector3(lx, TABLE_H + 0.045 + layer * 0.032, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
      mtx.compose(v, q, s1); tiles.setMatrixAt(n, mtx);
      mtx.compose(v.clone().setY(v.y + 0.019), q, s1); backs.setMatrixAt(n, mtx); n++;
    }
  }
  table.add(tiles, backs);
  P.add(table);

  // hanging lanterns at the six eaves
  const lanterns = [], halos = [];
  const lanternMat = new THREE.MeshLambertMaterial({ color: 0xd8382a, emissive: 0xff5a2a, emissiveIntensity: 0.85 });
  const capMat = lam(GOLD, { emissive: 0x3a2400 });
  for (let k = 0; k < 6; k++) {
    const a = k * TAU / 6;
    const r = RAD * 0.86;
    const pivot = new THREE.Group(); pivot.position.set(Math.cos(a) * r, FLOOR + 2.45, Math.sin(a) * r);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.35, 4), lam(0x2a1a10)); cord.position.y = -0.17; pivot.add(cord);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), lanternMat); body.scale.set(1, 1.25, 1); body.position.y = -0.55; pivot.add(body);
    const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.05, 10), capMat); c1.position.y = -0.34; pivot.add(c1);
    const c2 = c1.clone(); c2.position.y = -0.76; pivot.add(c2);
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.22, 6), lam(0xc22a1d)); tassel.position.y = -0.9; tassel.rotation.x = Math.PI; pivot.add(tassel);
    // a soft halo that shows when the lanterns are lit at dusk and night
    const halo = new THREE.Sprite(haloMat()); halo.scale.set(1.1, 1.1, 1); halo.position.y = -0.55; pivot.add(halo); halos.push(halo);
    bake(pivot, new Set([lanternMat])); pivot.userData.dynamic = true; P.add(pivot); lanterns.push({ pivot, phase: R() * TAU, speed: rr(0.6, 1.0) });
  }
  let glow = null;
  if (lights) {
    glow = new THREE.PointLight(0xffa35a, 6, 8, 1.6); glow.position.set(0, FLOOR + 2.1, 0); P.add(glow);
  }
  return { group: P, lanterns, lanternMat, halos, glow, roofMat: roofTop.material };
}

// ------------------------------------------------------------------------------------------------ bridge
function makeBridge() {
  const B = new THREE.Group();
  const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
  // zig-zag (九曲橋) from the pavilion's south-east side to the shore
  const pts = [[1.55, 2.7], [3.2, 5.0], [2.2, 7.4], [4.2, 9.6], [3.6, 12.6], [5.6, 15.5]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[i + 1];
    const len = Math.hypot(x2 - x1, z2 - z1), ang = Math.atan2(z2 - z1, x2 - x1);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(len + 0.4, 0.1, 1.0), lam(0x8b5a3c));
    deck.position.set((x1 + x2) / 2, FLOOR - 0.06, (z1 + z2) / 2); deck.rotation.y = -ang; B.add(deck);
    for (const side of [-1, 1]) {
      const off = new THREE.Vector3(-Math.sin(ang) * 0.48 * side, 0, Math.cos(ang) * 0.48 * side);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.3, 0.06, 0.06), lam(LACQUER));
      rail.position.set((x1 + x2) / 2 + off.x, FLOOR + 0.42, (z1 + z2) / 2 + off.z); rail.rotation.y = -ang; B.add(rail);
      const posts = Math.max(2, Math.round(len / 0.7));
      for (let k = 0; k <= posts; k++) {
        const f = k / posts;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.48, 0.07), lam(LACQUER_D));
        post.position.set(x1 + (x2 - x1) * f + off.x, FLOOR + 0.2, z1 + (z2 - z1) * f + off.z); B.add(post);
      }
    }
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.2, 8), lam(STONE));
    pier.position.set(x2, FLOOR - 0.65, z2); B.add(pier);
  }
  return B;
}

// ------------------------------------------------------------------------------------------------ shore, rocks, plants
function makeShore() {
  const g = new THREE.RingGeometry(15.5, 72, 128, 6);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const col = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z);
    const a = Math.atan2(z, x);
    const y = Math.max(0, (d - 16) * 0.12) + Math.sin(a * 5) * 0.3 + Math.sin(a * 11 + 1) * 0.2 - 0.25 + (d > 20 ? Math.sin(a * 3) * 1.2 : 0);
    p.setY(i, y);
    const c = new THREE.Color().setHSL(0.27 + Math.sin(a * 7) * 0.03, 0.32, 0.26 + Math.min(0.12, (d - 16) * 0.006));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x000000 }));
}

function rockGeometry(seed) {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const rnd = mulberry(seed);
  const p = g.attributes.position, v = new THREE.Vector3();
  const k = [rnd() * 3 + 1, rnd() * 3 + 1, rnd() * 3 + 1, rnd() * TAU];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = 1 + 0.28 * Math.sin(v.x * k[0] + k[3]) * Math.sin(v.y * k[1]) + 0.18 * Math.sin(v.z * k[2] * 2 + v.y * 3);
    v.multiplyScalar(n); v.y *= 1.5; p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function makeRocks() {
  const G = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: 0x9c978c });
  const dark = new THREE.MeshLambertMaterial({ color: 0x77736b });
  for (let i = 0; i < 26; i++) {
    const a = rr(0, TAU), d = rr(15, 19);
    const m = new THREE.Mesh(rockGeometry(i + 5), i % 3 ? mat : dark);
    const s = rr(0.5, 1.6); m.scale.set(s * rr(0.7, 1.2), s * rr(0.8, 1.6), s * rr(0.7, 1.2));
    m.position.set(Math.cos(a) * d, rr(-0.2, 0.3), Math.sin(a) * d); m.rotation.y = rr(0, TAU); G.add(m);
  }
  // a tall scholar's rock (太湖石) on the far bank, framing the view
  const tall = new THREE.Mesh(rockGeometry(99), mat); tall.scale.set(1.3, 3.2, 1.1); tall.position.set(-9, 1.6, -15.5); G.add(tall);
  return G;
}

/** Shared swaying-plant material: moves vertices by height, so trees and bamboo breathe in the wind. */
function swayMaterial(color, amount = 0.15, extra = {}) {
  const m = new THREE.MeshLambertMaterial({ color, ...extra });
  m.userData.uTime = { value: 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = m.userData.uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 wp = (instanceMatrix * vec4(0.0,0.0,0.0,1.0)).xyz;
      #else
        vec3 wp = vec3(0.0);
      #endif
      float hgt = max(position.y, 0.0);
      float sway = sin(uTime * 1.3 + wp.x * 0.7 + wp.z * 0.5) * ${amount.toFixed(3)} * hgt * hgt
                 + sin(uTime * 2.7 + wp.z) * ${(amount * 0.3).toFixed(3)} * hgt;
      transformed.x += sway; transformed.z += sway * 0.4;`);
  };
  return m;
}

function lowLeaves(q) { return q === 'low' ? 8 : 16; }

function makeBamboo(quality) {
  const n = quality === 'low' ? 40 : 90;
  const g = new THREE.CylinderGeometry(0.05, 0.065, 1, 6, 8); g.translate(0, 0.5, 0);
  const mat = swayMaterial(0x6f9a3e, 0.03);
  const im = new THREE.InstancedMesh(g, mat, n);
  const leafG = new THREE.PlaneGeometry(0.09, 0.7); leafG.translate(0, -0.35, 0);
  const leafMat = swayMaterial(0x5a8a36, 0.0, { side: THREE.DoubleSide });
  const PER = lowLeaves(quality);
  const leaves = new THREE.InstancedMesh(leafG, leafMat, n * PER);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const lc = new THREE.Color();
  let li = 0;
  for (let i = 0; i < n; i++) {
    const cluster = i % 3;
    const ca = [-2.3, -1.6, 2.6][cluster], cd = [19, 18.5, 18][cluster];
    const a = ca + rr(-0.22, 0.22), d = cd + rr(-1.4, 1.4);
    const h = rr(5, 9.5);
    const lean = new THREE.Vector3(rr(-1, 1), 0, rr(-1, 1)).normalize(), la = rr(0, 0.08);
    p.set(Math.cos(a) * d, 0, Math.sin(a) * d); s.set(1, h, 1);
    q.setFromAxisAngle(lean, la);
    m.compose(p, q, s); im.setMatrixAt(i, m);
    const top = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    for (let k = 0; k < PER; k++) {
      const hh = h * rr(0.45, 1.0);
      const lp = p.clone().addScaledVector(top, hh);
      const e = new THREE.Euler(rr(0.5, 1.3), rr(0, TAU), rr(-0.3, 0.3), 'YXZ');
      const lq = new THREE.Quaternion().setFromEuler(e);
      const ls = rr(0.7, 1.3);
      m.compose(lp, lq, new THREE.Vector3(ls, ls, ls)); leaves.setMatrixAt(li, m);
      lc.setHSL(rr(0.24, 0.3), rr(0.45, 0.6), rr(0.25, 0.38)); leaves.setColorAt(li, lc); li++;
    }
  }
  const G = new THREE.Group(); G.add(im, leaves);
  return { group: G, mats: [mat, leafMat] };
}

function makeWillow(x, z, scale = 1) {
  const G = new THREE.Group();
  const trunkPts = [new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0.3, 1.5, 0.1), new THREE.Vector3(-0.1, 3, -0.2), new THREE.Vector3(0.6, 4.4, 0.2)];
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trunkPts), 16, 0.28, 8), new THREE.MeshLambertMaterial({ color: 0x4b3a2c }));
  G.add(trunk);
  // drooping curtain of strands
  const strandG = new THREE.PlaneGeometry(0.16, 3.2, 1, 6); strandG.translate(0, -1.6, 0);
  // flip so sway grows towards the tips (sway uses height): we store tip distance in y by mirroring
  const pos = strandG.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, -pos.getY(i)); // now 0 at top .. 3.2 at the tip (rendered upside down below)
  strandG.computeVertexNormals();
  const mat = swayMaterial(0x7fa64a, 0.035, { side: THREE.DoubleSide });
  const n = 160;
  const im = new THREE.InstancedMesh(strandG, mat, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const a = rr(0, TAU), r = rr(0.6, 2.6);
    p.set(Math.cos(a) * r + 0.5, 4.6 + rr(-0.3, 0.5) - r * 0.25, Math.sin(a) * r);
    // rotate 180° about Z so the strand hangs down, then turn it to face outwards
    q.setFromEuler(new THREE.Euler(0, -a, Math.PI));
    s.set(rr(0.8, 1.3), rr(0.7, 1.15), 1);
    m.compose(p, q, s); im.setMatrixAt(i, m);
  }
  G.add(im);
  const crownMat = new THREE.MeshLambertMaterial({ color: 0x6f9a42 });
  for (let k = 0; k < 7; k++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(rr(0.6, 1.0), 1), crownMat); c.position.set(0.5 + rr(-1.4, 1.4), 4.7 + rr(-0.2, 0.5), rr(-1.4, 1.4)); c.scale.y = 0.6; G.add(c); }
  G.position.set(x, 0, z); G.scale.setScalar(scale);
  return { group: G, mats: [mat] };
}

function makePlumTree(x, z) {
  const G = new THREE.Group();
  const bark = new THREE.MeshLambertMaterial({ color: 0x3b2a24 });
  const branch = (pts, r) => G.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 12, r, 6), bark));
  branch([[0, -0.2, 0], [0.4, 1.2, 0], [0.1, 2.2, 0.3], [0.8, 3.1, 0.1]], 0.22);
  branch([[0.1, 2.2, 0.3], [-0.9, 2.9, 0.6], [-1.6, 3.3, 0.4]], 0.1);
  branch([[0.4, 1.4, 0], [1.4, 2.1, -0.3], [2.0, 2.9, -0.2]], 0.09);
  branch([[0.8, 3.1, 0.1], [0.5, 3.9, -0.4], [1.2, 4.3, -0.5]], 0.08);
  const blossomG = new THREE.IcosahedronGeometry(0.16, 0);
  const n = 260, im = new THREE.InstancedMesh(blossomG, new THREE.MeshLambertMaterial({ color: 0xf2a9b8, emissive: 0x3a1018 }), n);
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion();
  const centres = [[0.8, 3.2, 0.1], [-1.4, 3.2, 0.4], [1.9, 2.8, -0.2], [1.1, 4.2, -0.4], [-0.4, 2.6, 0.5], [0.3, 3.7, 0]];
  for (let i = 0; i < n; i++) {
    const c = centres[i % centres.length];
    p.set(c[0] + rr(-0.9, 0.9), c[1] + rr(-0.5, 0.6), c[2] + rr(-0.8, 0.8));
    s.setScalar(rr(0.6, 1.3)); m.compose(p, q, s); im.setMatrixAt(i, m);
  }
  G.add(im);
  G.position.set(x, 0, z);
  return G;
}

// A white garden wall (粉牆) with grey tile coping, a round moon gate (月門) and lattice "leak windows".
function makeWall() {
  const G = new THREE.Group();
  const white = new THREE.MeshLambertMaterial({ color: 0xf1ece2 }), tile = new THREE.MeshLambertMaterial({ color: 0x3d4446 });
  const dark = new THREE.MeshBasicMaterial({ color: 0x24302a });
  const R0 = 24, H = 3.2, a0 = -2.35, a1 = -0.75, segs = 14;
  for (let i = 0; i < segs; i++) {
    const a = a0 + (a1 - a0) * (i + 0.5) / segs, len = R0 * (a1 - a0) / segs + 0.05;
    const x = Math.cos(a) * R0, z = Math.sin(a) * R0, rot = -a + Math.PI / 2;
    const gate = i === 7;
    if (!gate) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(len, H, 0.4), white); w.position.set(x, H / 2 + 0.3, z); w.rotation.y = rot; G.add(w);
      if (i % 3 === 1) { // leak window
        const win = new THREE.Mesh(new THREE.CircleGeometry(0.55, 6), dark); win.position.set(x * 0.99, 2.0, z * 0.99); win.rotation.y = rot; G.add(win);
      }
    } else {
      // moon gate: wall with a round opening (shape with a hole)
      const sh = new THREE.Shape(); sh.moveTo(-len / 2, 0); sh.lineTo(len / 2, 0); sh.lineTo(len / 2, H); sh.lineTo(-len / 2, H); sh.lineTo(-len / 2, 0);
      const hole = new THREE.Path(); hole.absarc(0, 1.35, 1.25, 0, TAU, true); sh.holes.push(hole);
      const gw = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.4, bevelEnabled: false, curveSegments: 32 }), white);
      gw.position.set(x, 0.3, z); gw.rotation.y = rot; gw.translateZ(-0.2); G.add(gw);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.27, 0.06, 8, 40), tile); ring.position.set(x, 1.65, z); ring.rotation.y = rot; G.add(ring);
    }
    const cap = new THREE.Mesh(new THREE.BoxGeometry(len + 0.02, 0.18, 0.75), tile); cap.position.set(x, H + 0.38, z); cap.rotation.y = rot; G.add(cap);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(len + 0.02, 0.12, 0.22), tile); ridge.position.set(x, H + 0.52, z); ridge.rotation.y = rot; G.add(ridge);
  }
  return G;
}

// Round-crowned garden trees, some of them autumn maples for warmth.
function makeTrees() {
  const G = new THREE.Group();
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x4a3426 });
  const palettes = [0x4f7a3a, 0x5d8a40, 0xb8452c, 0xd06a2c, 0x41693a];
  const slotMats = palettes.map((c, k) => { const m = new THREE.MeshLambertMaterial({ color: c }); m.userData.slot = k; return m; });
  G.userData.mats = slotMats;
  for (let i = 0; i < 22; i++) {
    const a = rr(0, TAU), d = rr(22, 34);
    if (a > -2.45 && a < -0.65 && d < 27) continue; // keep the wall clear
    const T = new THREE.Group();
    const h = rr(2.5, 4.5);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, h, 6), trunkMat); tr.position.y = h / 2; T.add(tr);
    const mat = slotMats[i % palettes.length];
    for (let k = 0; k < 5; k++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(rr(1.0, 1.7), 1), mat); c.position.set(rr(-1, 1), h + rr(-0.2, 1.0), rr(-1, 1)); T.add(c); }
    T.position.set(Math.cos(a) * d, 0.5, Math.sin(a) * d); T.scale.setScalar(rr(0.9, 1.4)); G.add(T);
  }
  return G;
}

// Lily pads with a notch, a few lotus flowers, gently bobbing.
function makeLilies(quality) {
  const n = quality === 'low' ? 45 : 90;
  const padG = new THREE.CircleGeometry(0.42, 22, 0.25, TAU - 0.5); padG.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshLambertMaterial({ color: 0x5f8f3a, side: THREE.DoubleSide });
  const pads = new THREE.InstancedMesh(padG, mat, n);
  const color = new THREE.Color();
  const data = [];
  for (let i = 0; i < n; i++) {
    // clusters around the pond, kept clear of the bridge and the camera's view line
    let x, z, tries = 0;
    do {
      const a = rr(0, TAU), d = rr(3.8, 15);
      x = Math.cos(a) * d; z = Math.sin(a) * d; tries++;
    } while (tries < 20 && (Math.abs(x - 3.6) < 1.6 && z > 2 && z < 16));
    const s = rr(0.6, 1.5);
    data.push({ x, z, s, rot: rr(0, TAU), ph: rr(0, TAU) });
    color.setHSL(rr(0.22, 0.3), rr(0.4, 0.6), rr(0.28, 0.4)); pads.setColorAt(i, color);
  }
  const flowers = new THREE.Group();
  const petalG = new THREE.SphereGeometry(0.1, 8, 6); petalG.scale(0.55, 1.4, 0.3); petalG.translate(0, 0.13, 0);
  const petalMat = new THREE.MeshLambertMaterial({ color: 0xf6b8c8, emissive: 0x401520 });
  const innerMat = new THREE.MeshLambertMaterial({ color: 0xfbe3ea, emissive: 0x3a2a20 });
  const fl = [];
  for (let i = 0; i < (quality === 'low' ? 7 : 14); i++) {
    const d = data[i * 5 % n];
    const f = new THREE.Group();
    for (let k = 0; k < 10; k++) {
      const pm = new THREE.Mesh(petalG, k < 6 ? petalMat : innerMat);
      const a = (k % 6) * TAU / 6 + (k >= 6 ? 0.5 : 0);
      pm.rotation.set(k < 6 ? 0.75 : 0.35, a, 0, 'YXZ'); f.add(pm);
    }
    const heart = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.05, 10), new THREE.MeshLambertMaterial({ color: 0xe6c34a, emissive: 0x302000 }));
    heart.position.y = 0.06; f.add(heart);
    bake(f); f.scale.setScalar(rr(1.0, 1.5)); f.position.set(d.x + 0.12, 0.03, d.z + 0.05);
    flowers.add(f); fl.push({ f, ph: rr(0, TAU) });
  }
  const G = new THREE.Group(); G.add(pads, flowers); G.userData.fl = fl;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  function update(t) {
    for (let i = 0; i < n; i++) {
      const d = data[i];
      // each pad rides the passing swell: it bobs, tips, drifts on a slow loop and turns a little
      const swell = Math.sin(t * 0.9 + d.x * 0.45 + d.z * 0.3 + d.ph * 0.3);
      p.set(d.x + Math.sin(t * 0.12 + d.ph) * 0.22, 0.032 + swell * 0.028, d.z + Math.cos(t * 0.1 + d.ph) * 0.22);
      q.setFromEuler(new THREE.Euler(Math.cos(t * 0.9 + d.x * 0.45 + d.z * 0.3 + d.ph * 0.3) * 0.07, d.rot + Math.sin(t * 0.06 + d.ph) * 0.45, Math.sin(t * 0.75 + d.ph) * 0.05));
      s.set(d.s, 1, d.s); m4.compose(p, q, s); pads.setMatrixAt(i, m4);
    }
    pads.instanceMatrix.needsUpdate = true;
    for (const x of fl) { x.f.position.y = 0.04 + Math.sin(t * 0.9 + x.ph) * 0.026; x.f.rotation.z = Math.sin(t * 0.6 + x.ph) * 0.08; x.f.rotation.x = Math.cos(t * 0.7 + x.ph) * 0.05; }
  }
  update(0);
  /** Where a pad is now (for the little rings it makes as it bobs). */
  const padAt = (i) => { const d = data[i % n]; return { x: d.x, z: d.z }; };
  return { group: G, update, padAt, count: n };
}

// Koi: little orange/white/gold fish gliding in loops under the surface.
function makeKoi(quality) {
  const n = quality === 'low' ? 5 : 11;
  const bodyG = new THREE.SphereGeometry(0.16, 12, 8); bodyG.scale(2.6, 0.5, 0.9);
  const tailG = new THREE.ConeGeometry(0.12, 0.3, 6); tailG.rotateZ(Math.PI / 2); tailG.scale(1, 0.3, 1.4);
  const colors = [0xf26b21, 0xf6f0e6, 0xe8a531, 0xd8462b, 0xf6f0e6];
  const fish = [];
  const G = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const c = colors[i % colors.length];
    const f = new THREE.Group();
    const body = new THREE.Mesh(bodyG, new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.15 }));
    const tail = new THREE.Mesh(tailG, new THREE.MeshLambertMaterial({ color: c }));
    tail.position.x = -0.5; f.add(body, tail);
    if (i % 2) { const spot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshLambertMaterial({ color: 0xd8462b })); spot.scale.set(1.6, 0.4, 0.9); spot.position.set(0.12, 0.05, 0); f.add(spot); }
    f.scale.setScalar(rr(0.8, 1.3));
    G.add(f);
    fish.push({ f, tail, r: rr(4, 12), cx: rr(-3, 3), cz: rr(-3, 3), sp: rr(0.08, 0.2) * (i % 2 ? 1 : -1), ph: rr(0, TAU), depth: rr(0.12, 0.3) });
  }
  const tmp = new THREE.Vector3();
  function update(t) {
    for (const k of fish) {
      const a = k.ph + t * k.sp;
      const wob = 1 + 0.15 * Math.sin(a * 3.1);
      const x = k.cx + Math.cos(a) * k.r * wob, z = k.cz + Math.sin(a) * k.r * 0.8 * wob;
      // keep out of the pavilion platform
      const d = Math.hypot(x, z); const s = d < 3.6 ? 3.6 / d : 1;
      k.f.position.set(x * s, -k.depth, z * s);
      tmp.set(-Math.sin(a) * Math.sign(k.sp), 0, Math.cos(a) * 0.8 * Math.sign(k.sp));
      k.f.rotation.y = Math.atan2(-tmp.z, tmp.x);
      k.tail.rotation.y = Math.sin(t * 8 + k.ph) * 0.5;
    }
  }
  return { group: G, update, fish };
}

// Falling plum petals and evening fireflies (one Points object each).
function makeParticles(quality) {
  const n = quality === 'low' ? 60 : 160;
  const pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos[i * 3] = rr(-20, 20); pos[i * 3 + 1] = rr(0, 7); pos[i * 3 + 2] = rr(-20, 14); seed[i] = R(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uScale: { value: 300 }, uPetal: { value: 1 }, uFire: { value: 0.3 }, uPetalCol: { value: new THREE.Color(1.0, 0.72, 0.8) } },
    vertexShader: `
      attribute float seed; uniform float uTime; uniform float uScale; uniform float uPetal; uniform float uFire; varying float vA; varying float vKind;
      void main(){
        vec3 p = position;
        vKind = step(0.55, seed);
        if (vKind < 0.5) { // petal: drift down and across, loop
          float fall = mod(uTime * (0.25 + seed * 0.3) + seed * 40.0, 8.0);
          p.y = 7.5 - fall; p.x += sin(uTime * 0.6 + seed * 20.0) * 0.8 + fall * 0.6; p.z += cos(uTime * 0.5 + seed * 13.0) * 0.5;
          vA = smoothstep(0.0, 0.5, p.y) * 0.9 * uPetal;
        } else { // firefly: hover low over the water and blink
          p.y = 0.4 + seed * 2.5 + sin(uTime * 0.7 + seed * 30.0) * 0.3;
          p.x += sin(uTime * 0.3 + seed * 50.0) * 1.2; p.z += cos(uTime * 0.25 + seed * 70.0) * 1.2;
          vA = pow(0.5 + 0.5 * sin(uTime * (1.5 + seed * 2.0) + seed * 90.0), 3.0) * uFire;
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (vKind < 0.5 ? 0.07 : 0.05) * uScale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying float vA; varying float vKind; uniform vec3 uPetalCol;
      void main(){
        vec2 c = gl_PointCoord - 0.5; float d = length(c);
        if (d > 0.5) discard;
        vec3 col = vKind < 0.5 ? uPetalCol : vec3(1.0, 0.92, 0.55);
        float a = vKind < 0.5 ? smoothstep(0.5, 0.25, d) : smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(col, a * vA);
      }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false;
  return { points: pts, mat: m };
}

// Cranes gliding across the sky now and then.
function makeBirds() {
  const G = new THREE.Group();
  const birds = [];
  const mat = new THREE.MeshBasicMaterial({ color: 0x3a3330, side: THREE.DoubleSide, fog: false });
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Group();
    const wingG = new THREE.PlaneGeometry(1.4, 0.35); wingG.translate(0.7, 0, 0);
    const l = new THREE.Mesh(wingG, mat), r = new THREE.Mesh(wingG, mat); r.scale.x = -1;
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.1, 5), mat); body.rotation.x = Math.PI / 2;
    b.add(l, r, body); G.add(b);
    birds.push({ b, l, r, off: i * 2.2, row: i });
  }
  function update(t) {
    const cycle = 70, base = (t % cycle) / cycle; // a flight every 70 s
    for (const k of birds) {
      const u = base * 2.2 - 0.6 + k.off * 0.012;
      const x = -90 + u * 180 + (k.row % 2) * 3, y = 38 + Math.sin(u * 3) * 2 - k.row * 0.8, z = -95 + k.row * 2.5;
      k.b.position.set(x, y, z); k.b.rotation.y = -Math.PI / 2;
      const flap = Math.sin(t * 4 + k.row) * 0.5;
      k.l.rotation.z = flap; k.r.rotation.z = -flap;
      k.b.visible = u > -0.1 && u < 1.1;
    }
  }
  G.scale.setScalar(1);
  return { group: G, update };
}

// ------------------------------------------------------------------------------------------------ characters
const CLIPS = { idle: 'Idle', talk: 'Talk_with_Hands_Open', argue: 'Talk_Passionately', point: 'Talk_with_Right_Hand_Open',
  deny: 'Finger_Wag_No', bow: 'Formal_Bow', hit: 'Hit_Reaction', cheer: 'Cheer_with_One_Hand_Up', cast: 'mage_soell_cast' };

// A round meditation cushion (蒲團) of silk brocade with a gold piping, one colour per philosopher.
const CUSHION_TOP = 0.11;
const CUSHION_COLORS = { confucius: 0x8e2318, laozi: 0x3f6f5a, zhuangzi: 0x2f4f86, buddha: 0xc8862a };
function makeCushion(color = 0x8e2318) {
  const G = new THREE.Group();
  const prof = [new THREE.Vector2(0, 0)];
  for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI; prof.push(new THREE.Vector2(0.27 + Math.cos(a) * 0.055, CUSHION_TOP / 2 + Math.sin(a) * CUSHION_TOP / 2)); }
  prof.push(new THREE.Vector2(0, CUSHION_TOP));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), new THREE.MeshLambertMaterial({ color }));
  const piping = new THREE.Mesh(new THREE.TorusGeometry(0.315, 0.012, 6, 36), new THREE.MeshLambertMaterial({ color: 0xc9a04a, emissive: 0x2a1a05 }));
  piping.rotation.x = Math.PI / 2; piping.position.y = CUSHION_TOP / 2;
  const button = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 6), new THREE.MeshLambertMaterial({ color: 0xc9a04a }));
  button.scale.y = 0.4; button.position.y = CUSHION_TOP;
  // a square under-mat of woven rush so the cushion sits on something
  const mat = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.015, 0.72), new THREE.MeshLambertMaterial({ color: 0xb79a64 }));
  mat.position.y = 0.008;
  G.add(mat, body, piping, button);
  return G;
}

// Seated pose, laid over whatever clip is playing: hips locked onto the stool, thighs forward, shins down,
// and (when calm) forearms resting on the table or in the lap. Works on the shared 24-bone AGORA skeleton by
// aiming each bone at a direction in the figure's own frame (+z forward, +x its left), so no per-model tuning.
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _v3 = new THREE.Vector3();
const _qI = new THREE.Quaternion(), _rootQ = new THREE.Quaternion();
function aimBone(bone, child, dirWorld, w) {
  if (w <= 0.001) return;
  bone.getWorldPosition(_v1); child.getWorldPosition(_v2);
  const cur = _v2.sub(_v1).normalize();
  _q1.setFromUnitVectors(cur, dirWorld);
  if (w < 0.999) _q1.copy(_qI).slerp(_q1, w);
  bone.getWorldQuaternion(_q2); bone.parent.getWorldQuaternion(_q3);
  bone.quaternion.copy(_q3.invert().multiply(_q1.multiply(_q2)));
  bone.updateMatrixWorld(true);
}
// Cross-legged (盤腿): knees out to the front corners, shins crossing in front, left over right.
const POSE = {
  thigh: [0.78, -0.16, 0.62], shinL: [-0.94, 0.06, -0.12], shinR: [-0.95, -0.12, -0.1],
  table: { upper: [0.2, -0.86, 0.45], fore: [-0.35, -0.5, 0.8] },   // hands resting on the knees, towards the table
  lap: { upper: [0.16, -0.92, 0.3], fore: [-0.62, -0.42, 0.66] },   // hands folded in the lap
};

class Figure {
  constructor(gltf, id) {
    this.id = id;
    this.root = new THREE.Group();
    this.model = gltf.scene;
    this.model.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; if (o.material) o.material.envMapIntensity = 0.6; } });
    this.root.add(this.model);
    this.bones = {};
    this.model.traverse((o) => { if (o.isBone) this.bones[o.name] = o; });
    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = {};
    for (const [k, name] of Object.entries(CLIPS)) {
      const clip = gltf.animations.find((a) => a.name === name);
      if (clip) this.actions[k] = this.mixer.clipAction(clip);
    }
    // measure the legs in the bind pose so each philosopher sits at his own height
    this.model.updateMatrixWorld(true);
    const b = this.bones, wp = (n) => b[n].getWorldPosition(new THREE.Vector3());
    this.seated = true; this.hands = 'table'; this.calmW = 1;
    this.stool = makeCushion(CUSHION_COLORS[id]); this.root.add(this.stool);
    this.current = null; this.kind = 'idle';
    this.play('idle');
    this.mixer.addEventListener('finished', () => this.play('idle', 0.8));
    // a soft glowing ring on the floor marks whose turn it is
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.44, 40), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; this.ring = ring; this.root.add(ring);
    this.active = false;
  }
  play(kind, fade = 0.6) {
    // standing clips that don't suit a seated scholar: a gentle seated bow instead of the deep standing one,
    // and a calm talk instead of the spell-casting flourish
    if (this.seated && kind === 'bow') { this.bowT = 0; return; }
    if (this.seated && kind === 'cast') kind = 'argue';
    const a = this.actions[kind] || this.actions.idle;
    if (!a || a === this.current) return;
    a.reset();
    if (kind === 'idle') { a.setLoop(THREE.LoopRepeat, Infinity); a.time = Math.random() * a.getClip().duration; a.timeScale = 0.55; }
    else { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.timeScale = 0.8; }
    a.enabled = true; a.setEffectiveWeight(1);
    if (this.current) a.crossFadeFrom(this.current, fade, false);
    a.play();
    this.current = a; this.kind = this.actions[kind] ? kind : 'idle';
  }
  update(dt) {
    this.mixer.update(dt);
    if (this.seated) this.sit(dt);
    const target = this.active ? 0.85 : 0;
    this.ring.material.opacity += (target - this.ring.material.opacity) * Math.min(1, dt * 4);
  }
  sit(dt) {
    const b = this.bones; if (!b.Hips || !b.LeftUpLeg) return;
    // 1. square the hips to the table (the standing idle clip swings them round by up to 90°), then lock
    //    them onto the cushion
    this.model.position.set(0, 0, 0); this.model.updateMatrixWorld(true);
    this.root.getWorldQuaternion(_rootQ);
    const square = (bone, frac) => {
      if (!bone) return;
      const fw = bone.getWorldDirection(_v1).applyQuaternion(_q1.copy(_rootQ).invert());
      _q1.setFromAxisAngle(_v2.set(0, 1, 0), -Math.atan2(fw.x, fw.z) * frac);
      bone.getWorldQuaternion(_q2); bone.parent.getWorldQuaternion(_q3);
      bone.quaternion.copy(_q3.invert().multiply(_q1.multiply(_q2)));
      bone.updateMatrixWorld(true);
    };
    square(b.Hips, 0.95); square(b.Spine01, 0.8); square(b.Head, 0.55); // keep a little natural turn of the head
    const h = this.root.worldToLocal(b.Hips.getWorldPosition(_v1));
    const seatY = CUSHION_TOP + 0.075; // hip joints sit a little above the cushion
    this.model.position.set(-h.x, seatY - h.y, -h.z - 0.05);
    this.model.updateMatrixWorld(true);
    const dir = (x, y, z) => _v2.set(x, y, z).normalize().applyQuaternion(_rootQ).clone();
    // 2. legs
    for (const [side, sx] of [['Left', 1], ['Right', -1]]) {
      aimBone(b[side + 'UpLeg'], b[side + 'Leg'], dir(POSE.thigh[0] * sx, POSE.thigh[1], POSE.thigh[2]), 1);
      const sh = side === 'Left' ? POSE.shinL : POSE.shinR;
      aimBone(b[side + 'Leg'], b[side + 'Foot'], dir(sh[0] * sx, sh[1], sh[2]), 1);
    }
    // 2b. a seated bow: lean forward from the waist and dip the head, then rise again
    if (this.bowT != null) {
      this.bowT += dt; const p = this.bowT / 2.8;
      if (p >= 1) this.bowT = null;
      else {
        const amt = Math.sin(Math.PI * Math.min(1, p)) ** 1.5;
        const ax = _v2.set(1, 0, 0).applyQuaternion(_rootQ).clone();
        for (const [bn, ang] of [['Spine01', 0.32], ['Spine', 0.12], ['Head', 0.28]]) {
          const bone = b[bn]; if (!bone) continue;
          _q1.setFromAxisAngle(ax, ang * amt); bone.getWorldQuaternion(_q2); bone.parent.getWorldQuaternion(_q3);
          bone.quaternion.copy(_q3.invert().multiply(_q1.multiply(_q2))); bone.updateMatrixWorld(true);
        }
      }
    }
    // 2c. a quiet gaze: now and then look at a neighbour, down at the tiles, out over the pond, or rest
    //     with the head a little bowed; always eased, never snapped
    const g = this.gaze || (this.gaze = { yaw: 0, pitch: 0, roll: 0, ty: 0, tp: 0, tr: 0, next: Math.random() * 6, t: 0 });
    g.t += dt;
    if (g.t > g.next) {
      const r = Math.random();
      const [ty, tp, tr] = r < 0.22 ? [0.55, 0.04, 0.02] : r < 0.44 ? [-0.55, 0.04, -0.02] : r < 0.66 ? [0, 0.3, 0] : r < 0.8 ? [(Math.random() - 0.5) * 0.7, -0.06, 0] : [0, 0.2, (Math.random() - 0.5) * 0.12];
      g.ty = ty; g.tp = tp; g.tr = tr; g.next = g.t + 5 + Math.random() * 9;
    }
    const ease = Math.min(1, dt * 0.9);
    g.yaw += (g.ty - g.yaw) * ease; g.pitch += (g.tp - g.pitch) * ease; g.roll += (g.tr - g.roll) * ease;
    const gw = this.calmW ?? 1, breathe = Math.sin(g.t * 1.1) * 0.012;
    const up = _v2.set(0, 1, 0).clone(), side = _v3.set(1, 0, 0).applyQuaternion(_rootQ).clone(), fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(_rootQ);
    const turn = (bone, axis, ang) => {
      if (!bone || !ang) return;
      _q1.setFromAxisAngle(axis, ang); bone.getWorldQuaternion(_q2); bone.parent.getWorldQuaternion(_q3);
      bone.quaternion.copy(_q3.invert().multiply(_q1.multiply(_q2))); bone.updateMatrixWorld(true);
    };
    turn(b.Spine01, side, breathe);
    turn(b.neck, up, g.yaw * 0.4 * gw); turn(b.Head, up, g.yaw * 0.6 * gw);
    turn(b.neck, side, g.pitch * 0.4 * gw); turn(b.Head, side, g.pitch * 0.6 * gw);
    turn(b.Head, fwd, g.roll * gw);
    // 3. arms rest while idle, and follow the gesture clips otherwise
    const want = this.kind === 'idle' ? 1 : 0;
    this.calmW += (want - this.calmW) * Math.min(1, dt * 2.2);
    const P = POSE[this.hands] || POSE.table;
    for (const [side, sx] of [['Left', 1], ['Right', -1]]) {
      aimBone(b[side + 'Arm'], b[side + 'ForeArm'], dir(P.upper[0] * sx, P.upper[1], P.upper[2]), this.calmW);
      aimBone(b[side + 'ForeArm'], b[side + 'Hand'], dir(P.fore[0] * sx, P.fore[1], P.fore[2]), this.calmW);
    }
  }
}

// Camera shots for the relax screen: (seconds into the shot, position out, look-at out, aspect)
const SHOTS = [
  (u, p, l, asp) => { const a = 0.6 + u * 0.03, r = asp < 0.8 ? 14 : 11; p.set(Math.sin(a) * r, 3.3, Math.cos(a) * r); l.set(0, FLOOR + 0.3, 0); },
  (u, p, l) => { const a = 2.4 - u * 0.025; p.set(Math.sin(a) * 6.5, 0.5, Math.cos(a) * 6.5); l.set(0, FLOOR + 1.1, 0); },
  (u, p, l) => { const a = -0.4 + u * 0.035; p.set(Math.sin(a) * 2.2, FLOOR + 1.3, Math.cos(a) * 2.2); l.set(0, FLOOR + 0.45, 0); },
  (u, p, l) => { p.set(-7 + u * 0.12, 0.85, 8.5 - u * 0.04); l.set(-1 + u * 0.03, FLOOR + 0.6, 0); },
  (u, p, l, asp) => { const a = 4 + u * 0.02, r = asp < 0.8 ? 20 : 17; p.set(Math.sin(a) * r, 8.5, Math.cos(a) * r); l.set(0, 0, 0); },
  (u, p, l) => { const a = 1.2 + u * 0.03; p.set(Math.sin(a) * 4.2, FLOOR + 2.0, Math.cos(a) * 4.2); l.set(0, FLOOR + 0.6, 0); },
];

// ------------------------------------------------------------------------------------------------ the scene
export async function createGarden(canvas, { quality = 'high', base = '' } = {}) {
  const lowQ = quality === 'low';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowQ, alpha: false, powerPreference: lowQ ? 'low-power' : 'default' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const maxDpr = lowQ ? 1 : Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.5 : 1.75);
  renderer.setPixelRatio(maxDpr);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xf0c7a0, 30, 150);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 600);

  // lights: warm low sun, sky/ground fill
  const hemi = new THREE.HemisphereLight(0xffe3c4, 0x2f4a3c, 1.5); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffc98a, 2.4); sun.position.copy(SUN_DIR).multiplyScalar(50); scene.add(sun);
  const fill = new THREE.DirectionalLight(0x9fb8ff, 0.5); fill.position.set(6, 4, 8); scene.add(fill);

  // uniforms shared by the sky and water, driven by the time of day and weather (garden-weather.js)
  const col = () => ({ value: new THREE.Color() }), num = (v = 0) => ({ value: v });
  const U = { uSun: { value: SUN_DIR.clone() }, uMoonDir: { value: new THREE.Vector3(0, 1, 0) }, uHorizon: col(), uMid: col(), uTop: col(), uSunCol: col(),
    uCloudCol: col(), uCloud: num(0.15), uStars: num(), uMoon: num(), uWaterSky: col(), uDeep: col(), uShallow: col(), uSpecCol: col(), uRain: num(), uGlow: num() };
  const sky = makeSky(U); scene.add(sky);
  const mountains = makeMountains(); scene.add(mountains);
  const water = makeWater(quality, U); scene.add(water);
  scene.add(makePondBed());
  const shore = makeShore(); scene.add(shore);
  scene.add(makeRocks());
  const pav = makePavilion(quality, !lowQ); scene.add(pav.group);
  scene.add(makeBridge());
  const bamboo = makeBamboo(quality); scene.add(bamboo.group);
  const willows = [makeWillow(-13, -12, 1.1), makeWillow(15, -6, 0.95), makeWillow(-16, 6, 1)];
  for (const w of willows) scene.add(w.group);
  const trees = makeTrees(); scene.add(makeWall()); scene.add(trees);
  const plums = [makePlumTree(10, -14), makePlumTree(-6, 16.5)]; plums.forEach((p) => scene.add(p));
  const lilies = makeLilies(quality); scene.add(lilies.group);
  const koi = makeKoi(quality); scene.add(koi.group);
  const parts = makeParticles(quality); scene.add(parts.points);
  const birds = makeBirds(); scene.add(birds.group);
  const swayMats = [...bamboo.mats, ...willows.flatMap((w) => w.mats)];
  const atmo = createAtmosphere(scene, { uniforms: U, sun, hemi, fill, renderer, mountains: mountains.userData.mats, lanternMat: pav.lanternMat,
    glow: pav.glow, halos: pav.halos, particles: parts.mat, birds: birds.group, snowy: [shore.material, pav.roofMat] }, { quality });
  const ripple = (x, z, strength = 1) => {
    const rp = water.material.uniforms.uRipples.value;
    const slot = rp.reduce((best, v, i) => (v.z < rp[best].z ? i : best), 0);
    rp[slot].set(x, z, t, strength);
  };
  const props = addProps(scene, quality, { FLOOR, RAD: 2.75, haloMat, swayMaterial, ripple });
  // fold the still scenery into a few meshes (hundreds of draw calls fewer, which phones need)
  for (const o of [koi.group, birds.group, lilies.group]) o.userData.dynamic = true;
  const saved = bake(scene, new Set([shore.material, pav.roofMat, pav.lanternMat, ...(mountains.userData.mats || []), ...props.mats, ...trees.userData.mats]));

  // ---- seasons: tree colours, blossom, lotus flowers, what drifts on the breeze, and which weather comes
  const SEASONS = {
    spring: { pads: 0x6a9a40, trees: [0x8fbf5a, 0xa6cf6a, 0xf0b4c4, 0xe89ab0, 0x7aa84a], plum: true, lotus: false, petal: [1.0, 0.74, 0.82] },
    summer: { pads: 0x5f8f3a, trees: [0x4f7a3a, 0x5d8a40, 0x3f6a32, 0x6a9a44, 0x41693a], plum: false, lotus: true, petal: [0.95, 0.95, 0.85] },
    autumn: { pads: 0x8a8636, trees: [0xb8452c, 0xd06a2c, 0xe0a030, 0xc0582a, 0x9a7a2a], plum: false, lotus: false, petal: [0.95, 0.55, 0.22] },
    winter: { pads: 0x6a6c52, trees: [0x5f6d62, 0x76807a, 0xdfe5e8, 0x55665a, 0xcfd6da], plum: true, lotus: false, petal: [1.0, 0.8, 0.85] },
  };
  let season = null;
  function setSeason(want = 'auto') {
    const m = new Date().getMonth();
    const s = SEASONS[want] ? want : m < 2 || m === 11 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn';
    if (s === season) return s; season = s;
    const S = SEASONS[s];
    for (const mat of trees.userData.mats) mat.color.setHex(S.trees[mat.userData.slot]);
    for (const p of plums) p.visible = S.plum;
    lilies.group.children[0].material.color.setHex(S.pads);
    for (const x of lilies.group.userData.fl || []) x.f.visible = S.lotus || s === 'spring';
    props.setLotus?.(S.lotus);
    parts.mat.uniforms.uPetalCol.value.setRGB(...S.petal);
    setWeatherSeason(s);
    return s;
  }
  setSeason('auto');

  // ---- characters
  const loader = new GLTFLoader();
  const figures = {};
  async function loadFigure(id) {
    if (figures[id]) return figures[id];
    figures[id] = loader.loadAsync(`${base}assets/models/${id}.glb`)
      .catch(() => loader.loadAsync(`${base}assets/models/${id}.json`)) // hosts that don't serve .glb
      .then((g) => {
      const f = new Figure(g, id); f.root.visible = false; scene.add(f.root); return f;
    });
    return figures[id];
  }

  // the player's own empty stool (south side) for play mode
  const myStool = makeCushion(0x7a5a8a); myStool.position.set(0, FLOOR, SEAT_R); myStool.visible = false; scene.add(myStool);

  // ---- placement and camera per mode
  const state = { mode: 'home', cast: [], active: -1, seatOf: {} };
  const camPos = new THREE.Vector3(9, 4, 11), camLook = new THREE.Vector3(0, 1.6, 0);
  const wantPos = camPos.clone(), wantLook = camLook.clone();
  let orbit = 0.6;

  function placeAround(fig, angle, radius) {
    fig.root.position.set(Math.sin(angle) * radius, FLOOR, Math.cos(angle) * radius);
    fig.root.rotation.y = angle + Math.PI; // face the table centre
  }

  async function setMode(mode, { cast = [], tutor = 'confucius' } = {}) {
    state.mode = mode;
    const ids = mode === 'play' ? cast : [tutor, ...cast];
    const loaded = await Promise.all(ids.map(loadFigure));
    if (state.mode !== mode) return;
    for (const f of Object.values(figures)) (await f).root.visible = false;
    state.cast = loaded;
    myStool.visible = mode === 'play';
    if (mode === 'play') {
      loaded.forEach((f) => { f.root.visible = true; });
    } else if (mode === 'learn') {
      // Master Kong sits at the entrance to teach you; the other three carry on a quiet game behind him
      loaded.forEach((f) => { f.root.visible = true; });
      const angles = [Math.PI / 2, Math.PI, -Math.PI / 2];
      loaded.slice(1).forEach((f, i) => { f.hands = 'table'; placeAround(f, angles[i], SEAT_R); });
    } else {
      // home and relax: the four philosophers sit around the table
      const angles = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
      loaded.forEach((f, i) => { f.hands = 'table'; placeAround(f, angles[i % 4], SEAT_R); f.root.visible = true; });
      if (loaded[0]) setTimeout(() => loaded[0].play('bow'), 900);
    }
    layoutCamera();
  }

  function layoutCamera() {
    const aspect = camera.aspect;
    if (state.mode === 'play') {
      // human sits at the south (angle 0 = +z). Opponents: right (+x), across (-z), left (-x).
      // On narrow screens the side players step round towards the far side so they stay in view.
      const narrow = aspect < 0.8, mid = aspect < 1.3;
      const side = narrow ? 0.75 : mid ? 0.35 : 0;
      const angles = [Math.PI / 2 + side, Math.PI, -Math.PI / 2 - side];
      state.cast.forEach((f, i) => { f.hands = 'table'; placeAround(f, angles[i], SEAT_R); });
      // the player's eye line: sitting on the south cushion, just behind it (the low table is in the lower screen)
      wantPos.set(0, FLOOR + (narrow ? 1.5 : 1.22), narrow ? 1.95 : mid ? 2.0 : 1.85);
      wantLook.set(0, FLOOR + (narrow ? 0.45 : 0.62), -0.5);
      camera.fov = narrow ? 70 : 50;
    } else if (state.mode === 'learn') {
      // Master Kong sits just inside the bridge entrance; the camera looks along the bridge so the rails frame
      // rather than hide him. Wide screens: he sits left of the lesson panel. Phones: near the top.
      const f = state.cast[0];
      const wide = aspect > 1.3, narrow = aspect < 0.8;
      const F = new THREE.Vector3(0.35, FLOOR, 1.85);
      const C = new THREE.Vector3(narrow ? 1.5 : 1.55, FLOOR + (narrow ? 1.05 : 0.9), narrow ? 5.3 : 4.6);
      wantPos.copy(C);
      if (f) { f.hands = 'lap'; f.root.position.copy(F); f.root.rotation.y = Math.atan2(C.x - F.x, C.z - F.z); }
      const fw = F.clone().sub(C).setY(0).normalize(), right = new THREE.Vector3(-fw.z, 0, fw.x);
      wantLook.copy(F).addScaledVector(right, wide ? 1.15 : 0); wantLook.y = FLOOR + (narrow ? 0.2 : 0.32);
      camera.fov = narrow ? 62 : 44;
    } else {
      camera.fov = aspect < 0.8 ? 60 : 42;
    }
    camera.updateProjectionMatrix();
  }

  function resize() {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; layoutCamera();
    parts.mat.uniforms.uScale.value = h * renderer.getPixelRatio() * 0.9;
    atmo.snowMat.uniforms.uScale.value = h * renderer.getPixelRatio() * 0.9;
    props.resize(h * renderer.getPixelRatio() * 0.9);
  }
  resize();

  // ---- animation loop (paused when hidden; ~30 fps on low quality)
  const clock = new THREE.Clock();
  let t = 0, running = false, raf = 0, last = 0, nextRipple = 2, nextChat = 8;
  const minFrame = lowQ ? 1 / 30 : 0;
  const camFloat = new THREE.Vector3(), lookFloat = new THREE.Vector3();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (minFrame && (now - last) / 1000 < minFrame) return;
    last = now;
    const dt = Math.min(clock.getDelta(), 0.1);
    t += dt;
    atmo.update(t, dt, camera);
    sky.material.uniforms.uTime.value = t;
    water.material.uniforms.uTime.value = t;
    water.material.uniforms.fogColor.value.copy(scene.fog.color);
    water.material.uniforms.fogNear.value = scene.fog.near; water.material.uniforms.fogFar.value = scene.fog.far;
    parts.mat.uniforms.uTime.value = t;
    for (const m of swayMats) m.userData.uTime.value = t;
    lilies.update(t); koi.update(t); birds.update(t); props.update(t, dt, atmo.state);
    for (const L of pav.lanterns) L.pivot.rotation.z = Math.sin(t * L.speed + L.phase) * 0.06, L.pivot.rotation.x = Math.cos(t * L.speed * 0.8 + L.phase) * 0.04;
    // a koi or a petal touches the surface now and then
    if (t > nextRipple) {
      const k = koi.fish[Math.floor(Math.random() * koi.fish.length)];
      const rp = water.material.uniforms.uRipples.value;
      const slot = rp.reduce((best, v, i) => (v.z < rp[best].z ? i : best), 0);
      const u = Math.random();
      const p = u < 0.45 ? k.f.position : u < 0.85 ? lilies.padAt(Math.floor(Math.random() * lilies.count)) : { x: rr(-10, 10), z: rr(-10, 10) };
      rp[slot].set(p.x, p.z, t, rr(0.5, 1));
      nextRipple = t + rr(0.9, 2.6);
    }
    for (const fp of Object.values(state.cast)) fp.update?.(dt);
    // camera
    if (state.stage) { state.stage(t, dt); sky.position.copy(camera.position); return; } // watch mode (src/watch) directs and draws the view itself
    if (state.mode === 'relax') {
      // slow cinematic shots that dissolve into each other
      const SHOT = 30, idx = Math.floor(t / SHOT) % SHOTS.length, u = t % SHOT;
      SHOTS[idx](u, wantPos, wantLook, camera.aspect);
    } else if (state.mode === 'home') {
      orbit += dt * 0.025;
      // phones: further back and higher, so the pavilion floats small in the upper part of the screen with
      // open water, lily pads and sky around it, above the menu
      const tall = camera.aspect < 0.8;
      const r = tall ? 19 : 12.5;
      wantPos.set(Math.sin(orbit) * r, (tall ? 5.2 : 3.4) + Math.sin(t * 0.07) * 0.4, Math.cos(orbit) * r);
      wantLook.set(0, tall ? FLOOR - 3.2 : FLOOR - 0.9, 0);
    } else if (state.mode === 'play' || state.mode === 'learn') {
      // tiny breathing motion so it never looks frozen
      wantPos.x += Math.sin(t * 0.3) * 0.0008; wantPos.y += Math.sin(t * 0.21) * 0.0006;
    }
    const k = 1 - Math.pow(state.mode === 'relax' ? 0.45 : 0.02, dt);
    camPos.lerp(wantPos, k); camLook.lerp(wantLook, k);
    // now and then someone at the table says something, so the scene never freezes
    if (t > nextChat && state.mode !== 'play') {
      const talkers = state.mode === 'learn' ? state.cast.slice(1) : state.cast;
      const f = talkers[Math.floor(Math.random() * talkers.length)];
      if (f && f.kind === 'idle') f.play(Math.random() < 0.75 ? 'talk' : Math.random() < 0.6 ? 'point' : 'bow');
      nextChat = t + rr(12, 30);
    }
    // the whole view floats gently, like sitting in a boat on the pond
    const fl = state.mode === 'relax' ? 0.4 : 1;
    camFloat.set(Math.sin(t * 0.23) * 0.16 * fl, Math.sin(t * 0.31 + 1) * 0.1 * fl, Math.cos(t * 0.19) * 0.14 * fl);
    camera.position.copy(camPos).add(camFloat); camera.lookAt(lookFloat.copy(camLook).addScaledVector(camFloat, 0.35));
    camera.rotation.z += Math.sin(t * 0.17) * 0.006 * fl;
    sky.position.copy(camera.position);
    renderer.render(scene, camera);
  }
  function start() { if (!running) { running = true; clock.getDelta(); raf = requestAnimationFrame(frame); } }
  function stop() { running = false; cancelAnimationFrame(raf); }
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  window.addEventListener('resize', resize);
  start();

  return {
    setMode,
    /** Teacher pose → a matching animation (src/learn/teacher.js `clip`). */
    teacher(clipName) {
      const f = state.cast[0]; if (!f || state.mode !== 'learn') return;
      const kind = Object.entries(CLIPS).find(([, v]) => v === clipName)?.[0] || 'talk';
      if (kind !== 'idle') f.play(kind);
    },
    /** Opponent reaction in play mode: i = 0 right, 1 across, 2 left. */
    react(i, kind) { const f = state.cast[i]; if (f && state.mode === 'play') f.play(kind); },
    all(kind) { for (const f of state.cast) f.play(kind); },
    setActive(i) { state.cast.forEach((f, j) => { f.active = j === i; }); },
    snapshot() { renderer.render(scene, camera); return canvas.toDataURL('image/webp', 0.86); },
    jump() { camPos.copy(wantPos); camLook.copy(wantLook); },
    /** Dev only: put the camera somewhere fixed (stops the home orbit). */
    cam(p, l, fov) { state.mode = 'debug'; wantPos.set(...p); wantLook.set(...l); camPos.copy(wantPos); camLook.copy(wantLook); if (fov) { camera.fov = fov; camera.updateProjectionMatrix(); } },
    setRot(r) { const f = state.cast[0]; f.root.rotation.y = r; },
    census() { // dev only: what still costs a draw call, by top-level object
      const out = {};
      for (const top of scene.children) { let n = 0; top.traverseVisible((o) => { if (o.isMesh || o.isPoints || o.isSprite || o.isLine) n++; }); const k = (top.name || top.type) + ':' + (top.children[0]?.type || '') + (top.userData.dynamic ? '*' : ''); if (n) out[k] = (out[k] || 0) + n; }
      const why = {};
      scene.traverseVisible((o) => { if (!o.isMesh || o.name === 'baked') return; const m = o.material; let dyn = false; for (let p = o; p; p = p.parent) if (p.userData.dynamic) dyn = true;
        const r = dyn ? 'dyn' : o.isInstancedMesh ? 'inst' : o.isSkinnedMesh ? 'skin' : Array.isArray(m) ? 'arr' : m.isShaderMaterial ? 'shader' : m.transparent ? 'transp' : Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? 'obc' : o.geometry.groups.length > 1 ? 'groups' : 'other';
        why[r] = (why[r] || 0) + 1; });
      return [why, Object.entries(out).sort((a, b) => b[1] - a[1]).slice(0, 25)];
    },
    debug() { return { saved, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, cam: camera.position.toArray(), look: camLook.toArray(), want: wantPos.toArray(), mode: state.mode, figs: state.cast.map((f) => [f.id, f.root.position.toArray().map((x) => +x.toFixed(2)), +f.root.rotation.y.toFixed(2), f.bones.Hips?.getWorldDirection(new THREE.Vector3()).toArray().map((x) => +x.toFixed(2)), f.bones.Head?.getWorldDirection(new THREE.Vector3()).toArray().map((x) => +x.toFixed(2))]) }; },
    /** 'auto' (by the calendar) | 'spring' | 'summer' | 'autumn' | 'winter' */
    setSeason,
    /** 'cycle' | 'real' | 'dawn' | 'day' | 'golden' | 'dusk' | 'night' */
    setTime: atmo.setTime,
    /** 'auto' | 'clear' | 'cloudy' | 'mist' | 'rain' | 'snow' */
    setWeather: atmo.setWeather,
    /** live readings for the sound engine: hour, rain, mist, snow, night, day, weather */
    atmosphere: atmo.state,
    stop, start, resize,
    get time() { return t; },
    /** Watch mode only (src/watch): the scene's own pieces, so it can direct the camera and lay out a real game. */
    parts: { scene, camera, renderer, state, figures, pav, atmo, water, shore, plums, trees, props, parts, myStool, placeAround, ripple, sky, aimBone, swayMats, lilies, mountains: mountains.userData.mats, FLOOR, TABLE_H },
  };
}
