// Tiny WebAudio sound effects generated in code (no audio files): tile clacks, chimes.
let ctx = null;
let enabled = true;
export function setSound(on) { enabled = !!on; }

function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

/** The shared AudioContext (also used by the garden sounds and music). */
export function audioContext() { return ac(); }

function clack(t0, { freq = 1800, dur = 0.06, gain = 0.25 } = {}) {
  const c = ac(); if (!c) return;
  // short noise burst through a band-pass = the "tock" of bone on wood
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = c.createBufferSource(); src.buffer = buf;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 3;
  const g = c.createGain(); g.gain.value = gain;
  src.connect(bp).connect(g).connect(c.destination);
  src.start(t0);
}
function tone(t0, freq, dur = 0.35, gain = 0.12, type = 'sine') {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(); o.type = type; o.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.05);
}

function gong(t0, f = 110, dur = 3.2, gain = 0.16) {
  // a small gong (鑼): inharmonic partials that bloom then fade, with a slight downward pitch sag
  const c = ac(); if (!c) return;
  const out = c.createGain(); out.gain.value = gain; out.connect(c.destination);
  [[1, 1], [1.48, 0.5], [2.03, 0.35], [2.74, 0.22], [3.6, 0.12]].forEach(([r, a]) => {
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f * r * 1.02, t0); o.frequency.exponentialRampToValueAtTime(f * r, t0 + 0.6);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(a, t0 + 0.02 + r * 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur / Math.sqrt(r));
    o.connect(g).connect(out); o.start(t0); o.stop(t0 + dur + 0.1);
  });
}
function crackle(t0, n = 26) { // firecrackers (炮仗) in the distance for a win
  for (let i = 0; i < n; i++) clack(t0 + i * 0.045 + Math.random() * 0.03, { freq: 900 + Math.random() * 2200, dur: 0.025 + Math.random() * 0.03, gain: 0.05 + Math.random() * 0.1 });
}

export const sound = {
  /** A call at the table: chow and pung a double knock, kong a deeper triple, each with a soft bell. */
  call(kind) {
    if (!enabled) return; const c = ac(); if (!c) return; const t = c.currentTime;
    if (kind === 'kong') { [0, 0.08, 0.16].forEach((d) => clack(t + d, { freq: 1000, gain: 0.3 })); gong(t + 0.2, 165, 1.8, 0.08); }
    else { clack(t, { freq: 1300, gain: 0.3 }); clack(t + 0.07, { freq: 1300, gain: 0.3 }); tone(t + 0.12, kind === 'pung' ? 784 : 659, 0.6, 0.05); }
  },
  /** Someone goes out: a gong, and for your own win a bright pentatonic run and firecrackers. */
  mahjong(mine) {
    if (!enabled) return; const c = ac(); if (!c) return; const t = c.currentTime;
    gong(t, mine ? 98 : 82, mine ? 3.6 : 2.6, mine ? 0.18 : 0.1);
    if (mine) { [523, 587, 659, 784, 880, 1047].forEach((f, i) => tone(t + 0.25 + i * 0.09, f, 0.6, 0.08)); crackle(t + 0.9); }
  },
  /** The wall runs out: two soft wooden-block knocks. */
  draw0() { if (!enabled) return; const c = ac(); if (c) { const t = c.currentTime; clack(t, { freq: 700, dur: 0.09, gain: 0.22 }); clack(t + 0.32, { freq: 560, dur: 0.1, gain: 0.18 }); } },
  tap() { if (!enabled) return; const c = ac(); if (c) clack(c.currentTime, { freq: 2400, dur: 0.03, gain: 0.12 }); },
  discard() { if (!enabled) return; const c = ac(); if (c) { const t = c.currentTime; clack(t, { freq: 1500 + Math.random() * 300 }); clack(t + 0.045, { freq: 1100, gain: 0.1 }); tone(t, 190 + Math.random() * 30, 0.09, 0.07, 'triangle'); } },
  draw() { if (!enabled) return; const c = ac(); if (c) clack(c.currentTime, { freq: 2100, dur: 0.04, gain: 0.14 }); },
  claim() { if (!enabled) return; const c = ac(); if (c) { const t = c.currentTime; clack(t, { freq: 1300, gain: 0.3 }); clack(t + 0.07, { freq: 1300, gain: 0.3 }); } },
  good() { if (!enabled) return; const c = ac(); if (c) { const t = c.currentTime; tone(t, 660); tone(t + 0.09, 880); } },
  bad() { if (!enabled) return; const c = ac(); if (c) { const t = c.currentTime; tone(t, 330, 0.3, 0.1, 'triangle'); tone(t + 0.12, 262, 0.35, 0.1, 'triangle'); } },
  win() { if (!enabled) return; const c = ac(); if (c) { const t = c.currentTime; [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.11, f, 0.5, 0.11)); } },
};
