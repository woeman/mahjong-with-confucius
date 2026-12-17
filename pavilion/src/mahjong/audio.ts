let ctx: AudioContext | null = null;
let bedGain: GainNode | null = null;
let muted = false;

function ac() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function setMuted(next: boolean) {
  muted = next;
  if (bedGain) bedGain.gain.value = next ? 0 : 0.018;
  try {
    localStorage.setItem("pavilion.mute", next ? "1" : "0");
  } catch {
    /* private mode */
  }
}

export function readMuted() {
  try {
    return localStorage.getItem("pavilion.mute") === "1";
  } catch {
    return false;
  }
}

export function unlockAudio() {
  try {
    muted = readMuted();
    const context = ac();
    if (bedGain) {
      bedGain.gain.value = muted ? 0 : 0.018;
      return;
    }
    const seconds = 2;
    const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
    const data = buffer.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < data.length; i++) {
      brown = brown * 0.98 + (Math.random() * 2 - 1) * 0.02;
      data[i] = brown;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 380;
    bedGain = context.createGain();
    bedGain.gain.value = muted ? 0 : 0.018;
    source.connect(filter).connect(bedGain).connect(context.destination);
    source.start();
  } catch {
    /* A blocked or missing audio device must not swallow the click. */
  }
}

function tone(freq: number, dur: number, type: OscillatorType, gain: number, delay = 0) {
  if (muted || !ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

export function playClack() {
  if (muted || !ctx) return;
  const dur = 0.05;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 900;
  const g = ctx.createGain();
  g.gain.value = 0.08;
  source.connect(filter).connect(g).connect(ctx.destination);
  source.start();
  tone(180, 0.08, "triangle", 0.03);
}

export function playChime() {
  const scale = [392, 440, 494, 523, 587];
  const n = scale[Math.floor(Math.random() * scale.length)] ?? 440;
  tone(n, 0.35, "sine", 0.04);
  tone(n * 2, 0.22, "triangle", 0.015, 0.04);
}

export function playGong() {
  tone(110, 1.4, "sine", 0.07);
  tone(220, 1.1, "sine", 0.03, 0.02);
  tone(330, 0.8, "triangle", 0.015, 0.05);
}
