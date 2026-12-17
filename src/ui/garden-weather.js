// Time of day and weather for the 3D garden. One "garden day" passes slowly (30 minutes by default) from
// dawn through golden afternoon to a lantern-lit night; the weather drifts between clear, cloudy, mist, light
// rain and (rarely) snow. Everything here only changes uniforms, colours and light levels, so it costs almost
// nothing per frame. Used by garden3d.js; the sound engine reads `state` to match the ambience.
import * as THREE from '../vendor/three/three.module.min.js';

const C = (hex) => new THREE.Color(hex);

// Light and colour at key hours. Values in between are blended smoothly.
const KEYS = [
  { h: 0,    horizon: C(0x1c2440), mid: C(0x141b33), top: C(0x070b1a), sun: C(0x6878a8), sunI: 0.6, hemiS: C(0x7a8cc4), hemiG: C(0x0e1612), hemiI: 0.95, fog: C(0x1a2236), mtn: 0.5, water: C(0x3c5482), deep: C(0x071a22), shallow: C(0x0d2c33), exp: 1.15,  lantern: 2.4, stars: 1,   fire: 1,   petal: 0.2, cloud: C(0x2a3150) },
  { h: 4.5,  horizon: C(0x2a2e4a), mid: C(0x1a2038), top: C(0x0a0f22), sun: C(0x6878a8), sunI: 0.6, hemiS: C(0x7a8cc4), hemiG: C(0x101814), hemiI: 0.95, fog: C(0x232a40), mtn: 0.5, water: C(0x3c5482), deep: C(0x071a22), shallow: C(0x0d2c33), exp: 1.15,  lantern: 2.2, stars: 0.8, fire: 0.7, petal: 0.2, cloud: C(0x333955) },
  { h: 6,    horizon: C(0xf6b49a), mid: C(0xc98aa0), top: C(0x4a5a8c), sun: C(0xff9a6a), sunI: 1.2, hemiS: C(0xf3c3c0), hemiG: C(0x2a3a34), hemiI: 1.1,  fog: C(0xd8a8a8), mtn: 0.75, water: C(0xe2a8a8), deep: C(0x062019), shallow: C(0x0c2e27), exp: 1.0,  lantern: 1.2, stars: 0.1, fire: 0.2, petal: 0.7, cloud: C(0xf7c6c0) },
  { h: 8.5,  horizon: C(0xf3e2c8), mid: C(0xbcd2e0), top: C(0x5f8fc4), sun: C(0xfff0d8), sunI: 2.3, hemiS: C(0xe8f0ff), hemiG: C(0x34503f), hemiI: 1.45, fog: C(0xdfe4e0), mtn: 1.0,  water: C(0xcfe0e8), deep: C(0x0b3d33), shallow: C(0x1d5e4c), exp: 1.0,  lantern: 0.25, stars: 0, fire: 0,   petal: 1,   cloud: C(0xffffff) },
  { h: 13,   horizon: C(0xe9eef0), mid: C(0xa9cbe6), top: C(0x4f86c6), sun: C(0xfffaf0), sunI: 2.6, hemiS: C(0xeaf3ff), hemiG: C(0x385642), hemiI: 1.5,  fog: C(0xdfe8ec), mtn: 1.05, water: C(0xc7dbe8), deep: C(0x0b3d33), shallow: C(0x1d5e4c), exp: 1.0,  lantern: 0.2, stars: 0,   fire: 0,   petal: 1,   cloud: C(0xffffff) },
  { h: 17,   horizon: C(0xfccc99), mid: C(0xed9e80), top: C(0x526b9e), sun: C(0xffc98a), sunI: 2.4, hemiS: C(0xffe3c4), hemiG: C(0x2f4a3c), hemiI: 1.5,  fog: C(0xf0c7a0), mtn: 1.0,  water: C(0xfac29a), deep: C(0x0a3329), shallow: C(0x1a5445), exp: 1.05, lantern: 0.85, stars: 0, fire: 0.3, petal: 1,   cloud: C(0xffdcc2) },
  { h: 19,   horizon: C(0xf08a6a), mid: C(0x9a5d82), top: C(0x2a3666), sun: C(0xff7a4a), sunI: 1.1, hemiS: C(0xc08aa8), hemiG: C(0x1e2c28), hemiI: 1.0,  fog: C(0x9a6a80), mtn: 0.7,  water: C(0xc87a80), deep: C(0x061c17), shallow: C(0x0c2b24), exp: 1.05, lantern: 1.8, stars: 0.2, fire: 0.9, petal: 0.5, cloud: C(0xe59a8e) },
  { h: 20.5, horizon: C(0x2c3054), mid: C(0x1d2240), top: C(0x0a0e22), sun: C(0x6878a8), sunI: 0.6, hemiS: C(0x7a8cc4), hemiG: C(0x0e1612), hemiI: 0.95,  fog: C(0x22283e), mtn: 0.5, water: C(0x3c5482), deep: C(0x071a22), shallow: C(0x0d2c33), exp: 1.15,  lantern: 2.4, stars: 0.9, fire: 1,   petal: 0.2, cloud: C(0x30375a) },
  { h: 24,   horizon: C(0x1c2440), mid: C(0x141b33), top: C(0x070b1a), sun: C(0x6878a8), sunI: 0.6, hemiS: C(0x7a8cc4), hemiG: C(0x0e1612), hemiI: 0.95, fog: C(0x1a2236), mtn: 0.5, water: C(0x3c5482), deep: C(0x071a22), shallow: C(0x0d2c33), exp: 1.15,  lantern: 2.4, stars: 1,   fire: 1,   petal: 0.2, cloud: C(0x2a3150) },
];
const smooth = (x) => x * x * (3 - 2 * x);
function sample(h) {
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].h <= h) i++;
  const a = KEYS[i], b = KEYS[i + 1], f = smooth(Math.min(1, Math.max(0, (h - a.h) / (b.h - a.h))));
  const out = {};
  for (const k of Object.keys(a)) {
    if (k === 'h') continue;
    out[k] = a[k].isColor ? a[k].clone().lerp(b[k], f) : a[k] + (b[k] - a[k]) * f;
  }
  return out;
}

// Weathers: how much cloud, rain, mist and snow, and how much they dim and grey the light.
export const WEATHERS = {
  clear:  { cloud: 0.15, rain: 0, mist: 0,    snow: 0, dim: 0,    grey: 0 },
  cloudy: { cloud: 0.7,  rain: 0, mist: 0.15, snow: 0, dim: 0.22, grey: 0.35 },
  mist:   { cloud: 0.45, rain: 0, mist: 1,    snow: 0, dim: 0.15, grey: 0.4 },
  rain:   { cloud: 1,    rain: 1, mist: 0.35, snow: 0, dim: 0.38, grey: 0.6 },
  snow:   { cloud: 0.85, rain: 0, mist: 0.3,  snow: 1, dim: 0.2,  grey: 0.55 },
};
const SEASON_WEIGHTS = {
  spring: [['clear', 40], ['cloudy', 20], ['mist', 20], ['rain', 20], ['snow', 0]],
  summer: [['clear', 52], ['cloudy', 16], ['mist', 8], ['rain', 24], ['snow', 0]],
  autumn: [['clear', 48], ['cloudy', 22], ['mist', 16], ['rain', 14], ['snow', 0]],
  winter: [['clear', 36], ['cloudy', 22], ['mist', 14], ['rain', 6], ['snow', 22]],
};
let season = 'summer';
export function setWeatherSeason(s) { if (SEASON_WEIGHTS[s]) season = s; }
function pickWeather(prev) {
  const opts = SEASON_WEIGHTS[season].filter(([w, n]) => w !== prev && n > 0);
  let r = Math.random() * opts.reduce((s, [, n]) => s + n, 0);
  for (const [w, n] of opts) { if ((r -= n) <= 0) return w; }
  return 'clear';
}

// Rain: falling streaks (line segments) in a box that follows the camera.
function makeRain(quality) {
  const n = quality === 'low' ? 500 : 1400;
  const pos = new Float32Array(n * 6), seed = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const x = (Math.random() - 0.5) * 30, z = (Math.random() - 0.5) * 30, y = Math.random() * 14, s = Math.random();
    pos.set([x, y, z, x, y, z], i * 6); seed[i * 2] = s; seed[i * 2 + 1] = s + 10;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uAmt: { value: 0 }, uCol: { value: new THREE.Color(0xdfe8f0) } },
    vertexShader: `
      attribute float seed; uniform float uTime; varying float vA; varying float vTop;
      void main(){
        vec3 p = position;
        float s = fract(seed); vTop = step(9.0, seed);
        float fall = mod(p.y - uTime * (9.0 + s * 4.0), 14.0);
        p.y = fall - 1.0 + vTop * 0.42; p.x += vTop * 0.05;
        vA = smoothstep(-1.0, 0.5, p.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `uniform float uAmt; uniform vec3 uCol; varying float vA; varying float vTop;
      void main(){ gl_FragColor = vec4(uCol, (0.18 + vTop * 0.2) * vA * uAmt); }`,
  });
  const lines = new THREE.LineSegments(g, m); lines.frustumCulled = false; lines.renderOrder = 5;
  return { obj: lines, mat: m };
}

// Snow: soft flakes drifting down, also following the camera.
function makeSnow(quality) {
  const n = quality === 'low' ? 400 : 1000;
  const pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos.set([(Math.random() - 0.5) * 28, Math.random() * 12, (Math.random() - 0.5) * 28], i * 3); seed[i] = Math.random(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uAmt: { value: 0 }, uScale: { value: 300 } },
    vertexShader: `
      attribute float seed; uniform float uTime; uniform float uScale; varying float vA;
      void main(){
        vec3 p = position;
        p.y = mod(p.y - uTime * (0.5 + seed * 0.5), 12.0) - 0.5;
        p.x += sin(uTime * 0.7 + seed * 40.0) * 0.6; p.z += cos(uTime * 0.5 + seed * 25.0) * 0.6;
        vA = smoothstep(-0.5, 0.6, p.y);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (0.07 + seed * 0.07) * uScale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uAmt; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(1.0, 1.0, 1.0, smoothstep(0.5, 0.1, d) * 0.9 * vA * uAmt); }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5;
  return { obj: pts, mat: m };
}

// Mist: three slow drifting sheets of noise just above the pond.
function makeMist(quality) {
  const G = new THREE.Group(), mats = [];
  const layers = quality === 'low' ? [0.35, 0.9] : [0.25, 0.6, 1.1];
  layers.forEach((y, i) => {
    const g = new THREE.CircleGeometry(45, 40); g.rotateX(-Math.PI / 2);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uAmt: { value: 0 }, uCol: { value: new THREE.Color(0xe8e4dc) }, uSeed: { value: i * 17.3 } },
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `
        uniform float uTime; uniform float uAmt; uniform vec3 uCol; uniform float uSeed; varying vec3 vW;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
        void main(){
          vec2 p = vW.xz * 0.09 + vec2(uTime * 0.012 + uSeed, uTime * 0.007);
          float n = noise(p) * 0.6 + noise(p * 2.3 + 4.0) * 0.4;
          float edge = smoothstep(45.0, 18.0, length(vW.xz)) * smoothstep(2.0, 6.0, length(vW.xz - cameraPosition.xz));
          gl_FragColor = vec4(uCol, smoothstep(0.35, 0.85, n) * 0.42 * uAmt * edge);
        }`,
    });
    const mesh = new THREE.Mesh(g, m); mesh.position.y = y; mesh.renderOrder = 4; G.add(mesh); mats.push(m);
  });
  return { obj: G, mats };
}

/**
 * Wire the atmosphere to the scene. `parts` are the scene's own pieces (lights, materials) that change.
 * Returns update(t, dt, camera) plus setters.
 */
export function createAtmosphere(scene, parts, { quality = 'high', dayMinutes = 30, startHour = 16.2 } = {}) {
  const rain = makeRain(quality), snow = makeSnow(quality), mist = makeMist(quality);
  scene.add(rain.obj, snow.obj, mist.obj);
  const U = parts.uniforms; // shared uniform objects used by the sky and water shaders
  const state = { hour: startHour, mode: 'cycle', weatherMode: 'auto', weather: 'clear', cloud: 0.15, rain: 0, mist: 0, snow: 0, dim: 0, grey: 0, night: 0, day: 1, nextChange: 90 + Math.random() * 90 };
  const tgt = { ...WEATHERS.clear };
  const grey = new THREE.Color(0x9aa3a8), tmp = new THREE.Color();
  const sunDir = new THREE.Vector3(), moonDir = new THREE.Vector3();

  function setWeather(mode) {
    state.weatherMode = mode;
    if (mode !== 'auto' && WEATHERS[mode]) { state.weather = mode; Object.assign(tgt, WEATHERS[mode]); }
    else state.nextChange = 5;
  }
  /** 'cycle' (a slow garden day), 'real' (follows the device clock) or a fixed hour like 'dawn'. */
  const FIXED = { dawn: 6.4, day: 11.5, golden: 16.8, dusk: 19.2, night: 22.5 };
  function setTime(mode) {
    state.mode = mode;
    if (FIXED[mode] != null) state.targetHour = FIXED[mode];
  }

  function update(t, dt, camera) {
    // the clock
    if (state.mode === 'cycle') state.hour = (state.hour + dt * 24 / (dayMinutes * 60)) % 24;
    else if (state.mode === 'real') { const d = new Date(); state.hour = d.getHours() + d.getMinutes() / 60; }
    else if (state.targetHour != null) {
      let dh = state.targetHour - state.hour; if (dh > 12) dh -= 24; if (dh < -12) dh += 24;
      state.hour = (state.hour + dh * Math.min(1, dt * 0.6) + 24) % 24;
    }
    // the weather drifts
    if (state.weatherMode === 'auto') {
      state.nextChange -= dt;
      if (state.nextChange <= 0) {
        state.weather = pickWeather(state.weather);
        Object.assign(tgt, WEATHERS[state.weather]);
        state.nextChange = state.weather === 'clear' ? 150 + Math.random() * 180 : 90 + Math.random() * 120;
      }
    }
    const k = Math.min(1, dt / 18); // ~20 s transitions
    for (const key of ['cloud', 'rain', 'mist', 'snow', 'dim', 'grey']) state[key] += (tgt[key] - state[key]) * k;

    const P = sample(state.hour);
    state.night = Math.min(1, Math.max(0, (P.lantern - 0.3) / 2.0));
    state.day = Math.max(0, (P.sunI - 0.6) / 2.0);

    // sun and moon positions
    const a = (state.hour - 6) / 12 * Math.PI;                 // 0 at 6:00, π at 18:00
    const elev = Math.sin(a) * 0.75, az = -2.35 + (state.hour - 17) * 0.16;
    sunDir.set(Math.cos(az) * Math.cos(elev), Math.sin(elev), Math.sin(az) * Math.cos(elev)).normalize();
    const ma = a + Math.PI, mel = Math.sin(ma) * 0.6, maz = az + Math.PI * 0.85;
    moonDir.set(Math.cos(maz) * Math.cos(mel), Math.max(0.12, Math.sin(mel)), Math.sin(maz) * Math.cos(mel)).normalize();

    // colour grading by the weather: greyer, dimmer
    const g = state.grey, dim = 1 - state.dim;
    const grade = (c) => c.lerp(tmp.copy(grey).multiplyScalar(0.35 + 0.65 * Math.max(P.sunI / 2.6, 0.35)), g);
    U.uHorizon.value.copy(grade(P.horizon.clone()));
    U.uMid.value.copy(grade(P.mid.clone()));
    U.uTop.value.copy(grade(P.top.clone()));
    U.uSunCol.value.copy(P.sun).multiplyScalar(1 - state.cloud * 0.85);
    U.uCloudCol.value.copy(grade(P.cloud.clone())).multiplyScalar(1 - state.rain * 0.35);
    U.uCloud.value = state.cloud; U.uStars.value = P.stars * (1 - state.cloud * 0.9);
    U.uMoon.value = P.stars * (1 - state.cloud * 0.8); U.uMoonDir.value.copy(moonDir);
    U.uSun.value.copy(state.night > 0.6 ? moonDir : sunDir);
    U.uWaterSky.value.copy(grade(P.water.clone())); U.uDeep.value.copy(P.deep); U.uShallow.value.copy(P.shallow);
    U.uSpecCol.value.copy(state.night > 0.6 ? tmp.setRGB(0.8, 0.85, 1.0).multiplyScalar(0.5 * U.uMoon.value) : P.sun.clone().multiplyScalar(1 - state.cloud * 0.9));
    U.uRain.value = state.rain; U.uGlow.value = Math.max(0, P.lantern - 0.3) * 0.5;

    parts.sun.color.copy(P.sun); parts.sun.intensity = P.sunI * dim * (1 - state.cloud * 0.35);
    parts.sun.position.copy(state.night > 0.6 ? moonDir : sunDir).multiplyScalar(50); // moonlight at night
    parts.hemi.color.copy(grade(P.hemiS.clone())); parts.hemi.groundColor.copy(P.hemiG);
    parts.hemi.intensity = (P.hemiI + (quality === 'low' ? state.night * 0.35 : 0)) * (0.75 + 0.25 * dim);
    parts.fill.intensity = 0.5 * Math.max(0.25, P.sunI / 2.6) * dim;
    scene.fog.color.copy(grade(P.fog.clone()).lerp(tmp.setRGB(0.85, 0.86, 0.86).multiplyScalar(0.3 + 0.7 * Math.max(0.3, P.sunI / 2.6)), state.mist * 0.5));
    scene.fog.near = 30 - state.mist * 24 - state.rain * 12; scene.fog.far = 150 - state.mist * 105 - state.rain * 70 - state.snow * 60;
    parts.renderer.toneMappingExposure = P.exp;
    for (const m of parts.mountains) m.color.copy(m.userData.base).multiplyScalar(P.mtn * (0.8 + 0.2 * dim)).lerp(scene.fog.color, g * 0.4);
    parts.lanternMat.emissiveIntensity = P.lantern;
    if (parts.glow) parts.glow.intensity = 3 + P.lantern * 5;
    for (const s of parts.halos) s.material.opacity = Math.min(0.8, Math.max(0, P.lantern - 0.6) * 0.45);
    parts.particles.uniforms.uPetal.value = P.petal * (1 - state.rain) * (1 - state.snow);
    parts.particles.uniforms.uFire.value = P.fire * (1 - state.rain * 0.9) * (1 - state.snow);
    parts.birds.visible = P.sunI > 1 && state.rain < 0.3;

    // snow settles: the ground and the roof turn pale while it snows, and thaw slowly after
    state.settled = (state.settled || 0) + ((state.snow > 0.5 ? 1 : 0) - (state.settled || 0)) * Math.min(1, dt / 60);
    for (const m of parts.snowy || []) m.emissive.setRGB(1, 1, 1).multiplyScalar(state.settled * 0.32 * (0.4 + 0.6 * Math.max(0.3, P.sunI / 2.6)));
    rain.mat.uniforms.uTime.value = t; rain.mat.uniforms.uAmt.value = state.rain;
    rain.mat.uniforms.uCol.value.setRGB(0.85, 0.9, 0.95).multiplyScalar(0.4 + 0.6 * Math.max(0.3, P.sunI / 2.6) + state.night * 0.2);
    snow.mat.uniforms.uTime.value = t; snow.mat.uniforms.uAmt.value = state.snow;
    for (const m of mist.mats) { m.uniforms.uTime.value = t; m.uniforms.uAmt.value = state.mist; m.uniforms.uCol.value.copy(scene.fog.color).lerp(tmp.setRGB(1, 1, 1), 0.3); }
    rain.obj.visible = state.rain > 0.01; snow.obj.visible = state.snow > 0.01; mist.obj.visible = state.mist > 0.01;
    if (camera) { rain.obj.position.set(camera.position.x, 0, camera.position.z); snow.obj.position.set(camera.position.x, 0, camera.position.z); }
  }
  return { update, setWeather, setTime, state, snowMat: snow.mat };
}
