// Garden sound: ambience and music, all made in code with Web Audio, so it works offline and weighs nothing.
//
// Ambience follows the 3D garden's time of day and weather (garden-weather.js `state`): water lapping, wind in
// the bamboo, rain, birds by day, crickets and frogs at night, wind chimes and, now and then, a distant temple bell.
// Music: three generative pieces played on synthesised Chinese instruments (guzheng 古箏, xiao 簫 / dizi 笛,
// guqin 古琴), plus any recorded tracks listed in assets/music/tracks.json that are present.
import { audioContext } from './sound.js';

let ctx = null, out = null, musicBus = null, ambBus = null, reverbIn = null;
let started = false, master = null;
const vol = { music: 0.45, amb: 0.5 };
let getState = () => ({ hour: 16, rain: 0, mist: 0, snow: 0, night: 0, day: 1 });

// ------------------------------------------------------------------------------------------------ plumbing
function impulse(seconds = 3.6, decay = 2.6) {
  const len = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch); let lp = 0;
    for (let i = 0; i < len; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.35; d[i] = lp * Math.pow(1 - i / len, decay); }
  }
  return buf;
}
function noiseBuffer(kind = 'white', seconds = 8) {
  const len = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    else if (kind === 'pink') { b0 = 0.997 * b0 + w * 0.029591; b1 = 0.985 * b1 + w * 0.032534; b2 = 0.95 * b2 + w * 0.048056; d[i] = (b0 + b1 + b2 + w * 0.05) * 1.6; }
    else d[i] = w;
  }
  // fade the seam so the loop is invisible
  const f = Math.floor(ctx.sampleRate * 0.05);
  for (let i = 0; i < f; i++) { const k = i / f; d[i] *= k; d[len - 1 - i] *= k; }
  return buf;
}
function loop(buf, ...chain) {
  const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = Math.random() * 2;
  let n = s; for (const c of chain) { n.connect(c); n = c; }
  s.start(); return { src: s, end: n };
}
const now = () => ctx.currentTime;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/** Call from a user gesture (tap/click): browsers only allow sound after one. Safe to call repeatedly. */
export function start() {
  if (started) { if (ctx?.state === 'suspended') ctx.resume().catch(() => {}); return !!ctx; }
  ctx = audioContext(); if (!ctx) return false;
  started = true;
  out = ctx.createGain(); out.gain.value = 1;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
  out.connect(comp).connect(ctx.destination); master = comp;
  musicBus = ctx.createGain(); musicBus.gain.value = vol.music; musicBus.connect(out);
  ambBus = ctx.createGain(); ambBus.gain.value = vol.amb; ambBus.connect(out);
  const rev = ctx.createConvolver(); rev.buffer = impulse();
  const revOut = ctx.createGain(); revOut.gain.value = 0.55; rev.connect(revOut).connect(out);
  reverbIn = rev;
  buildAmbience();
  setInterval(tickAmbience, 400);
  if (music.want) music.play(music.want);
  return true;
}

export function setVolumes({ music: m, amb: a } = {}) {
  if (m != null) vol.music = m; if (a != null) vol.amb = a;
  if (!ctx) return;
  musicBus.gain.setTargetAtTime(vol.music, now(), 0.2);
  ambBus.gain.setTargetAtTime(vol.amb, now(), 0.2);
  if (fileAudio) fileAudio.volume = Math.min(1, vol.music * 1.6);
}
export function bindAtmosphere(fn) { getState = fn; }

// ------------------------------------------------------------------------------------------------ ambience
const amb = {};
function buildAmbience() {
  const brown = noiseBuffer('brown', 9), pink = noiseBuffer('pink', 9), white = noiseBuffer('white', 5);
  // water lapping against the pavilion: brown noise, low-passed, with a slow swell
  const wLp = ctx.createBiquadFilter(); wLp.type = 'lowpass'; wLp.frequency.value = 420;
  const wG = ctx.createGain(); wG.gain.value = 0.35;
  loop(brown, wLp, wG).end.connect(ambBus);
  const swell = ctx.createOscillator(); swell.frequency.value = 0.11; const swellG = ctx.createGain(); swellG.gain.value = 0.16;
  swell.connect(swellG).connect(wG.gain); swell.start();
  // wind through bamboo and willow: pink noise through a wandering band-pass
  const wbp = ctx.createBiquadFilter(); wbp.type = 'bandpass'; wbp.frequency.value = 600; wbp.Q.value = 0.7;
  const windG = ctx.createGain(); windG.gain.value = 0.05;
  loop(pink, wbp, windG).end.connect(ambBus);
  const wlfo = ctx.createOscillator(); wlfo.frequency.value = 0.05; const wlfoG = ctx.createGain(); wlfoG.gain.value = 260;
  wlfo.connect(wlfoG).connect(wbp.frequency); wlfo.start();
  // rain: a hiss on the water and leaves, plus individual drops (scheduled in the tick)
  const rhp = ctx.createBiquadFilter(); rhp.type = 'highpass'; rhp.frequency.value = 900;
  const rlp = ctx.createBiquadFilter(); rlp.type = 'lowpass'; rlp.frequency.value = 7000;
  const rainG = ctx.createGain(); rainG.gain.value = 0;
  loop(white, rhp, rlp, rainG).end.connect(ambBus);
  const roofLp = ctx.createBiquadFilter(); roofLp.type = 'lowpass'; roofLp.frequency.value = 900;
  const roofG = ctx.createGain(); roofG.gain.value = 0;
  loop(pink, roofLp, roofG).end.connect(ambBus); // rain drumming softly on the tiled roof
  // crickets: a bright tone pulsed in chirps
  const cr = ctx.createOscillator(); cr.type = 'triangle'; cr.frequency.value = 4400;
  const crAm = ctx.createGain(); crAm.gain.value = 0;
  const pulse = ctx.createOscillator(); pulse.type = 'square'; pulse.frequency.value = 28;
  const pulseG = ctx.createGain(); pulseG.gain.value = 0.5; pulse.connect(pulseG).connect(crAm.gain);
  const chirp = ctx.createOscillator(); chirp.type = 'square'; chirp.frequency.value = 1.6;
  const chirpG = ctx.createGain(); chirpG.gain.value = 0.5; const crOut = ctx.createGain(); crOut.gain.value = 0;
  chirp.connect(chirpG).connect(crOut.gain);
  const crBp = ctx.createBiquadFilter(); crBp.type = 'bandpass'; crBp.frequency.value = 4400; crBp.Q.value = 6;
  cr.connect(crAm).connect(crBp).connect(crOut);
  const crLevel = ctx.createGain(); crLevel.gain.value = 0; crOut.connect(crLevel).connect(ambBus);
  cr.start(); pulse.start(); chirp.start();
  Object.assign(amb, { wG, windG, rainG, roofG, crLevel, wbp, next: { bird: now() + 3, chime: now() + 6, drop: now() + 2, frog: now() + 8, bell: now() + rand(60, 140), plip: now() + 4 } });
}

function bell(t, f, gain = 0.06, dur = 3.5, partials = [1, 2.76, 5.4, 8.93], dest = null) {
  const g = ctx.createGain(); g.gain.value = 0; g.connect(dest || ambBus); g.connect(reverbIn);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  partials.forEach((p, i) => {
    const o = ctx.createOscillator(); o.frequency.value = f * p; const pg = ctx.createGain(); pg.gain.value = 1 / (1 + i * 1.6);
    o.connect(pg).connect(g); o.start(t); o.stop(t + dur + 0.1);
  });
}
function birdCall(t) {
  const kind = Math.random();
  const g = ctx.createGain(); g.gain.value = 0; const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (pan) { pan.pan.value = rand(-0.8, 0.8); g.connect(pan).connect(ambBus); } else g.connect(ambBus);
  g.connect(reverbIn);
  const base = rand(2300, 3600), notes = kind < 0.6 ? Math.floor(rand(3, 7)) : 2;
  for (let i = 0; i < notes; i++) {
    const o = ctx.createOscillator(); o.type = 'sine';
    const t0 = t + i * (kind < 0.6 ? rand(0.09, 0.16) : 0.35), d = kind < 0.6 ? rand(0.05, 0.11) : 0.28;
    const f0 = kind < 0.6 ? base * rand(0.85, 1.25) : base * 0.42;
    o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f0 * (kind < 0.6 ? rand(1.1, 1.5) : 0.8), t0 + d);
    const eg = ctx.createGain(); eg.gain.setValueAtTime(0, t0); eg.gain.linearRampToValueAtTime(0.035, t0 + 0.012); eg.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(eg).connect(g); o.start(t0); o.stop(t0 + d + 0.02);
  }
  g.gain.value = 1;
}
function drop(t, level) {
  const o = ctx.createOscillator(); o.type = 'sine';
  const f = rand(900, 2400); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.45, t + 0.05);
  const g = ctx.createGain(); g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  o.connect(g).connect(ambBus); o.start(t); o.stop(t + 0.08);
}
function frog(t) {
  const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = rand(110, 170);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; lp.Q.value = 4;
  const g = ctx.createGain(); g.gain.value = 0;
  const n = Math.floor(rand(2, 4));
  for (let i = 0; i < n; i++) { const s = t + i * 0.22; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.025, s + 0.03); g.gain.linearRampToValueAtTime(0, s + 0.14); }
  o.connect(lp).connect(g).connect(ambBus); o.start(t); o.stop(t + n * 0.22 + 0.1);
}
const CHIME = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
function tickAmbience() {
  if (!ctx || ctx.state !== 'running') return;
  const s = getState(), t = now(), k = 1.2;
  const day = Math.min(1, s.day ?? 1), night = s.night ?? 0, rain = s.rain ?? 0, snow = s.snow ?? 0;
  amb.wG.gain.setTargetAtTime(0.32 + rain * 0.1 - snow * 0.12, t, k);
  amb.windG.gain.setTargetAtTime(0.04 + rain * 0.05 + snow * 0.05 + (s.mist ?? 0) * 0.01, t, k);
  amb.rainG.gain.setTargetAtTime(rain * 0.09, t, k);
  amb.roofG.gain.setTargetAtTime(rain * 0.12, t, k);
  amb.crLevel.gain.setTargetAtTime(night * (1 - rain) * (1 - snow) * 0.012, t, k);
  const N = amb.next;
  if (t > N.bird) { if (day > 0.25 && rain < 0.3 && snow < 0.5) birdCall(t + 0.05); N.bird = t + rand(4, 14) / Math.max(0.3, day); }
  if (t > N.chime) { // a few wind-chime notes, more when it is windy
    const n = Math.floor(rand(1, 4)); for (let i = 0; i < n; i++) bell(t + i * rand(0.25, 0.7), pick(CHIME) * 2, 0.012, 4.5);
    N.chime = t + rand(9, 26) / (1 + rain + snow);
  }
  if (t > N.drop) { if (rain > 0.05) for (let i = 0; i < Math.floor(rain * 5); i++) drop(t + Math.random() * 0.4, 0.012 * rain); N.drop = t + 0.4; }
  if (t > N.plip) { if (rain < 0.1) drop(t, 0.02); N.plip = t + rand(5, 15); } // a koi rising, a leaf dropping
  if (t > N.frog) { if (night > 0.3 && snow < 0.3 && (s.hour > 19 || s.hour < 3)) frog(t); N.frog = t + rand(6, 20); }
  if (t > N.bell) { bell(t, 98, 0.05, 9, [1, 2.03, 2.74, 3.94, 5.37]); N.bell = t + rand(150, 320); } // a temple bell far away
}

// ------------------------------------------------------------------------------------------------ instruments
const ksCache = new Map();
/** Karplus–Strong plucked string, pre-rendered: guzheng (bright, long) or qin (dark, woody). */
function plucked(freq, kind = 'zheng') {
  const key = kind + Math.round(freq * 10);
  if (ksCache.has(key)) return ksCache.get(key);
  const sr = ctx.sampleRate, dur = kind === 'qin' ? 5 : kind === 'pipa' ? 2.6 : 4.2, len = Math.floor(sr * dur);
  const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
  const N = Math.max(2, Math.round(sr / freq)), ring = new Float32Array(N);
  // excitation: a filtered noise burst (finger or plectrum position changes the tone)
  let lp = 0; const bright = kind === 'qin' ? 0.25 : kind === 'pipa' ? 0.85 : 0.6;
  for (let i = 0; i < N; i++) { lp += ((Math.random() * 2 - 1) - lp) * bright; ring[i] = lp; }
  const decay = kind === 'qin' ? 0.9965 : kind === 'pipa' ? 0.9958 : 0.9982, blend = kind === 'qin' ? 0.62 : kind === 'pipa' ? 0.45 : 0.5;
  let idx = 0, prev = 0;
  for (let i = 0; i < len; i++) {
    const cur = ring[idx];
    const nxt = decay * (blend * cur + (1 - blend) * prev);
    prev = cur; ring[idx] = nxt; d[i] = cur; idx = (idx + 1) % N;
  }
  // body resonance: a little low-mid warmth mixed back in
  let b = 0; for (let i = 0; i < len; i++) { b += (d[i] - b) * 0.08; d[i] = d[i] * 0.8 + b * 0.9; }
  const peak = d.reduce((m, x) => Math.max(m, Math.abs(x)), 0) || 1;
  for (let i = 0; i < len; i++) d[i] /= peak;
  ksCache.set(key, buf);
  return buf;
}
function pluck(t, freq, { kind = 'zheng', gain = 0.18, bend = 0, pan = 0, rev = 0.35 } = {}) {
  const s = ctx.createBufferSource(); s.buffer = plucked(freq, kind);
  if (bend) { // press the string behind the bridge: the guzheng's sliding ornament (按音 / 滑音)
    s.playbackRate.setValueAtTime(1, t); s.playbackRate.setValueAtTime(1, t + 0.12);
    s.playbackRate.linearRampToValueAtTime(Math.pow(2, bend / 12), t + 0.4);
  } else { // gentle vibrato (揉弦) late in the note
    const lfo = ctx.createOscillator(); lfo.frequency.value = 5.2; const lg = ctx.createGain(); lg.gain.value = 0;
    lg.gain.setValueAtTime(0, t + 0.5); lg.gain.linearRampToValueAtTime(0.004, t + 1.4);
    lfo.connect(lg).connect(s.playbackRate); lfo.start(t); lfo.stop(t + 4);
  }
  const g = ctx.createGain(); g.gain.value = gain;
  const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (p) { p.pan.value = pan; s.connect(g).connect(p); p.connect(musicBus); } else { s.connect(g).connect(musicBus); }
  const r = ctx.createGain(); r.gain.value = rev; g.connect(r).connect(reverbIn);
  s.start(t); s.stop(t + 5.2);
}
/** A breathy bamboo flute (xiao is low and soft, dizi brighter). Glides into each note. */
function makeFlute(kind = 'xiao') {
  const o = ctx.createOscillator(); o.type = 'sine';
  const o2 = ctx.createOscillator(); o2.type = 'triangle';
  const o2g = ctx.createGain(); o2g.gain.value = kind === 'dizi' ? 0.22 : 0.1;
  const breath = ctx.createBufferSource(); breath.buffer = noiseBuffer('white', 3); breath.loop = true;
  const bbp = ctx.createBiquadFilter(); bbp.type = 'bandpass'; bbp.Q.value = 2.5;
  const bg = ctx.createGain(); bg.gain.value = kind === 'dizi' ? 0.05 : 0.08;
  const vib = ctx.createOscillator(); vib.frequency.value = 4.6; const vibG = ctx.createGain(); vibG.gain.value = 0;
  vib.connect(vibG); vibG.connect(o.frequency); vibG.connect(o2.frequency);
  const env = ctx.createGain(); env.gain.value = 0;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = kind === 'dizi' ? 4200 : 2200;
  o.connect(env); o2.connect(o2g).connect(env); breath.connect(bbp).connect(bg).connect(env);
  env.connect(lp).connect(musicBus);
  const r = ctx.createGain(); r.gain.value = 0.6; lp.connect(r).connect(reverbIn);
  o.start(); o2.start(); breath.start(); vib.start();
  const level = kind === 'dizi' ? 0.06 : 0.075;
  return {
    note(t, f, dur) {
      const glide = 0.08;
      o.frequency.setTargetAtTime(f, t, glide); o2.frequency.setTargetAtTime(f * 2, t, glide); bbp.frequency.setTargetAtTime(f * 2, t, glide);
      env.gain.cancelScheduledValues(t); env.gain.setTargetAtTime(level, t, 0.12);
      env.gain.setTargetAtTime(level * 0.8, t + dur * 0.5, 0.4);
      vibG.gain.cancelScheduledValues(t); vibG.gain.setValueAtTime(0, t); vibG.gain.linearRampToValueAtTime(f * 0.009, t + Math.min(1.2, dur * 0.8));
    },
    rest(t) { env.gain.setTargetAtTime(0, t, 0.25); vibG.gain.setTargetAtTime(0, t, 0.2); },
    stop() { const t = now(); env.gain.setTargetAtTime(0, t, 0.3); [o, o2, breath, vib].forEach((x) => x.stop(t + 2)); },
  };
}
/** A bowed erhu: a reedy sawtooth through a wooden-body filter, sliding between notes with a singing vibrato. */
function makeErhu() {
  const o = ctx.createOscillator(); o.type = 'sawtooth';
  const body = ctx.createBiquadFilter(); body.type = 'peaking'; body.frequency.value = 900; body.Q.value = 1.4; body.gain.value = 7;
  const nasal = ctx.createBiquadFilter(); nasal.type = 'bandpass'; nasal.frequency.value = 1700; nasal.Q.value = 0.9;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
  const vib = ctx.createOscillator(); vib.frequency.value = 5.6; const vibG = ctx.createGain(); vibG.gain.value = 0; vib.connect(vibG).connect(o.frequency);
  const bow = ctx.createBufferSource(); bow.buffer = noiseBuffer('pink', 3); bow.loop = true; const bg = ctx.createGain(); bg.gain.value = 0.012;
  const env = ctx.createGain(); env.gain.value = 0;
  const mix = ctx.createGain(); mix.gain.value = 0.6;
  o.connect(body); body.connect(lp); body.connect(nasal).connect(mix).connect(lp); bow.connect(bg).connect(lp);
  lp.connect(env).connect(musicBus); const r = ctx.createGain(); r.gain.value = 0.55; env.connect(r).connect(reverbIn);
  o.start(); vib.start(); bow.start();
  const level = 0.042;
  return {
    note(t, f, dur) {
      o.frequency.setTargetAtTime(f, t, 0.07); // the erhu's slide (滑音) into each note
      env.gain.cancelScheduledValues(t); env.gain.setTargetAtTime(level, t, 0.18);
      env.gain.setTargetAtTime(level * 0.7, t + dur * 0.6, 0.5); // the bow eases off
      vibG.gain.cancelScheduledValues(t); vibG.gain.setValueAtTime(0, t); vibG.gain.linearRampToValueAtTime(f * 0.012, t + Math.min(1, dur * 0.7));
    },
    rest(t) { env.gain.setTargetAtTime(0, t, 0.35); vibG.gain.setTargetAtTime(0, t, 0.3); },
    stop() { const t = now(); env.gain.setTargetAtTime(0, t, 0.4); [o, vib, bow].forEach((x) => x.stop(t + 2.5)); },
  };
}
function drone(f) { // a soft low pad on the tonic and fifth that swells and fades
  const g = ctx.createGain(); g.gain.value = 0;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
  const os = [f, f * 1.5, f * 2].map((x, i) => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = x; o.detune.value = rand(-5, 5); const og = ctx.createGain(); og.gain.value = [0.5, 0.25, 0.15][i]; o.connect(og).connect(lp); o.start(); return o; });
  lp.connect(g).connect(musicBus); const r = ctx.createGain(); r.gain.value = 0.5; g.connect(r).connect(reverbIn);
  g.gain.setTargetAtTime(0.018, now(), 3);
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.04; const lg = ctx.createGain(); lg.gain.value = 0.009; lfo.connect(lg).connect(g.gain); lfo.start();
  return { stop() { const t = now(); g.gain.setTargetAtTime(0, t, 1.2); os.forEach((o) => o.stop(t + 6)); lfo.stop(t + 6); } };
}

// ------------------------------------------------------------------------------------------------ composition
// Chinese pentatonic modes: 宮 gong (1 2 3 5 6), 商 shang (2 3 5 6 1), 角 jue, 徵 zhi (5 6 1 2 3), 羽 yu (6 1 2 3 5).
const MODES = { gong: [0, 2, 4, 7, 9], shang: [0, 2, 5, 7, 10], zhi: [0, 2, 5, 7, 9], yu: [0, 3, 5, 7, 10] };
const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
function scaleNotes(root, mode, lo, hi) {
  const out = []; for (let m = lo; m <= hi; m++) { const pc = ((m - root) % 12 + 12) % 12; if (MODES[mode].includes(pc)) out.push(m); } return out;
}
/** A phrase: a gentle random walk over the scale that comes home to the tonic or fifth. */
function phrase(notes, root, start, len) {
  const res = []; let i = start;
  for (let k = 0; k < len; k++) {
    const r = Math.random();
    const step = r < 0.4 ? 1 : r < 0.8 ? -1 : r < 0.9 ? 2 : -2;
    i = Math.max(0, Math.min(notes.length - 1, i + step));
    res.push(notes[i]);
  }
  // cadence: end on a tonic or fifth near where we are
  const homes = notes.map((m, j) => [m, j]).filter(([m]) => { const pc = ((m - root) % 12 + 12) % 12; return pc === 0 || pc === 7; });
  const [hm, hj] = homes.reduce((b, x) => (Math.abs(x[1] - i) < Math.abs(b[1] - i) ? x : b), homes[0]);
  res.push(hm); return { notes: res, end: hj };
}
const RHYTHMS = [[1, 1, 2], [1.5, 0.5, 2], [0.5, 0.5, 1, 2], [2, 1, 1], [1, 0.5, 0.5, 2], [3, 1]];

export const PIECES = [
  { id: 'gen-zheng', title: 'Guzheng by the Pond', zh: '池畔古箏', instrument: 'guzheng', mood: 'Played live by the garden, never the same twice', root: 62, mode: 'gong', bpm: 56 },
  { id: 'gen-xiao', title: 'Bamboo Flute at Dusk', zh: '黃昏簫聲', instrument: 'xiao and guzheng', mood: 'A slow flute over soft strings', root: 57, mode: 'yu', bpm: 50 },
  { id: 'gen-qin', title: 'Moonlit Qin', zh: '月下琴', instrument: 'guqin', mood: 'Deep, sparse and very calm', root: 50, mode: 'shang', bpm: 44 },
  { id: 'gen-pipa', title: 'Pipa in the Rain', zh: '雨中琵琶', instrument: 'pipa', mood: 'Light plucking and soft tremolo, like rain on leaves', root: 64, mode: 'zhi', bpm: 60 },
  { id: 'gen-erhu', title: 'Erhu under the Lanterns', zh: '燈下二胡', instrument: 'erhu and guzheng', mood: 'A slow singing erhu over gentle strings', root: 55, mode: 'zhi', bpm: 46 },
];

function makePlayer(piece) {
  const beat = 60 / piece.bpm;
  const melodyNotes = piece.instrument === 'guqin' ? scaleNotes(piece.root, piece.mode, piece.root, piece.root + 19) : scaleNotes(piece.root, piece.mode, piece.root + 5, piece.root + 26);
  const bassNotes = scaleNotes(piece.root, piece.mode, piece.root - 12, piece.root + 2);
  let t = now() + 0.6, pos = Math.floor(melodyNotes.length / 2), stopped = false;
  const flute = piece.instrument.startsWith('xiao') ? makeFlute('xiao') : piece.instrument.startsWith('erhu') ? makeErhu() : null;
  const pad = drone(hz(piece.root - 12));
  let bar = 0;
  function scheduleAhead() {
    if (stopped) return;
    while (t < now() + 2.5) {
      const len = Math.floor(rand(4, 8));
      const ph = phrase(melodyNotes, piece.root, pos, len); pos = ph.end;
      const rh = pick(RHYTHMS); let k = 0;
      // phrase opening: a guzheng sweep (刮奏) now and then, or a low bass pluck
      if (piece.instrument === 'guzheng' && Math.random() < 0.22) {
        const run = scaleNotes(piece.root, piece.mode, piece.root + 2, piece.root + 26);
        run.forEach((m, j) => pluck(t + j * 0.045, hz(m), { gain: 0.1 + j * 0.008, pan: -0.4 + j * 0.05, rev: 0.5 }));
        t += run.length * 0.045 + beat;
      }
      if (bar % 2 === 0) pluck(t, hz(pick(bassNotes)), { kind: piece.instrument === 'guqin' ? 'qin' : 'zheng', gain: 0.16, pan: -0.15 });
      for (const m of ph.notes) {
        const d = rh[k++ % rh.length] * beat;
        if (flute) {
          flute.note(t, hz(m), d * 0.95);
          if (Math.random() < 0.5) pluck(t, hz(m - 12), { gain: 0.1, pan: 0.3, rev: 0.4 }); // soft strings underneath
        } else if (piece.instrument === 'pipa') {
          // long notes get the pipa's tremolo (輪指): quick soft repeated plucks; short ones a single bright pluck
          const pan = rand(-0.25, 0.25);
          if (d >= beat * 1.4) { const n = Math.floor(d / 0.075); for (let j = 0; j < n; j++) pluck(t + j * 0.075, hz(m), { kind: 'pipa', gain: 0.2 * (1 - j / n * 0.6) * (j % 2 ? 0.8 : 1), pan, rev: 0.3 }); }
          else pluck(t, hz(m), { kind: 'pipa', gain: 0.3, pan, rev: 0.3, bend: Math.random() < 0.12 ? 2 : 0 });
        } else if (piece.instrument === 'guqin') {
          pluck(t, hz(m), { kind: 'qin', gain: 0.42, bend: Math.random() < 0.2 ? pick([2, -2]) : 0, pan: rand(-0.2, 0.2), rev: 0.45 });
          if (Math.random() < 0.15) bell(t + d * 0.5, hz(m + 12), 0.05, 3, [1, 2, 3], musicBus); // a qin harmonic (泛音)
        } else {
          pluck(t, hz(m), { gain: 0.36, bend: Math.random() < 0.18 ? 2 : 0, pan: rand(-0.3, 0.3) });
          if (Math.random() < 0.12) pluck(t + 0.09, hz(m + 12), { gain: 0.12, pan: 0.4 }); // an octave flourish
        }
        t += d;
      }
      if (flute) flute.rest(t);
      t += beat * pick([1, 1.5, 2, 3]); bar++;
    }
  }
  const timer = setInterval(scheduleAhead, 300); scheduleAhead();
  return { stop() { stopped = true; clearInterval(timer); flute?.stop(); pad.stop(); } };
}

// ------------------------------------------------------------------------------------------------ music player
let fileAudio = null;
export const music = {
  want: null, current: null, player: null, files: [], listeners: new Set(),
  /** Load the list of recorded tracks (assets/music/tracks.json); keeps only files that exist. */
  async loadFiles(base = '') {
    try {
      const r = await fetch(`${base}assets/music/tracks.json`); if (!r.ok) return [];
      // `present` is written by assets/build-sw.cjs from the files actually in assets/music/
      const list = (await r.json()).tracks || [];
      this.files = list.map((x) => ({ ...x, src: `${base}assets/music/${x.file}`, available: !!x.present }));
    } catch { this.files = []; }
    this.emit(); return this.files;
  },
  all() { return [...PIECES.map((p) => ({ ...p, kind: 'gen', available: true })), ...this.files.map((f) => ({ ...f, kind: 'file' }))]; },
  playable() { return this.all().filter((x) => x.available); },
  play(id) {
    this.want = id;
    if (!ctx) { this.emit(); return; }  // starts after the first tap
    this.stopNow();
    const tr = this.all().find((x) => x.id === id && x.available) || PIECES[0];
    this.current = tr.id;
    if (tr.kind === 'file') {
      fileAudio = new Audio(tr.src); fileAudio.volume = Math.min(1, vol.music * 1.6);
      fileAudio.addEventListener('ended', () => this.next());
      fileAudio.play().catch(() => {});
    } else {
      this.player = makePlayer(tr);
      // generative pieces change after about six minutes, so the garden doesn't feel like a loop
      clearTimeout(this._rot); this._rot = setTimeout(() => { if (this.current === tr.id) this.next(); }, 6 * 60 * 1000);
    }
    this.emit();
  },
  stopNow() { this.player?.stop(); this.player = null; if (fileAudio) { fileAudio.pause(); fileAudio = null; } this.current = null; clearTimeout(this._rot); },
  stop() { this.want = null; this.stopNow(); this.emit(); },
  next(dir = 1) {
    const list = this.playable(); if (!list.length) return;
    const i = list.findIndex((x) => x.id === (this.current || this.want));
    this.play(list[(i + dir + list.length) % list.length].id);
  },
  get playing() { return !!this.current; },
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  emit() { for (const fn of this.listeners) { try { fn(); } catch { /* ignore */ } } },
};
export const isStarted = () => started && !!ctx;

/** Dev/testing only: a MediaStream of everything the garden plays (used to record and check the mix). */
export function debugStream() { if (!ctx) return null; const d = ctx.createMediaStreamDestination(); master.connect(d); return d.stream; }
