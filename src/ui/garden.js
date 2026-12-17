// Backdrop controller. Decides between the living 3D garden (src/ui/garden3d.js, loaded lazily),
// a painted garden (assets/painted/garden-*.webp, by time of day) for phones, no WebGL or "reduce motion",
// and plain silk. Every method is safe to call at any time; calls made before the 3D scene has
// loaded are remembered and applied when it arrives.
const state = { setting: 'auto', kind: 'none', ctl: null, loading: null, mode: 'home', opts: {}, failed: false, time: 'cycle', weather: 'auto' };

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
function reducedMotion() { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } }
function lowPower() {
  const mem = navigator.deviceMemory, cores = navigator.hardwareConcurrency;
  return (mem && mem <= 3) || (cores && cores <= 4) || !!navigator.connection?.saveData;
}

/** What the backdrop will be for a setting: 'live' | 'still' | 'none'. */
export function decide(setting) {
  if (setting === 'off') return 'none';
  if (setting === 'still') return 'still';
  if (!webglOK() || state.failed) return 'still';
  if (setting === 'on') return 'live';
  // Auto: the painted garden on phones (light to download, easy on the battery), the living 3D garden on bigger screens
  if (phone()) return 'still';
  return reducedMotion() ? 'still' : 'live';
}
function phone() { try { return matchMedia('(max-width: 760px)').matches; } catch { return false; } }

/** Which painting fits the time and weather: 'dawn' | 'dusk' | 'night' | 'rain'. */
export function paintMood(time = state.time, weather = state.weather, hour = new Date().getHours()) {
  if (weather === 'rain') return 'rain';
  const t = time === 'cycle' || time === 'real' || !time ? (hour >= 5 && hour < 16 ? 'day' : hour < 20 && hour >= 16 ? 'dusk' : 'night') : time;
  return t === 'night' ? 'night' : t === 'golden' || t === 'dusk' ? 'dusk' : 'dawn';
}
let paintTimer = null;
function paint(kind) {
  const r = document.documentElement;
  if (kind !== 'still') { delete r.dataset.paint; clearInterval(paintTimer); paintTimer = null; return; }
  if (!document.getElementById('paint')) { const d = document.createElement('div'); d.id = 'paint'; d.setAttribute('aria-hidden', 'true'); document.body.prepend(d); }
  r.dataset.paint = paintMood();
  if (!paintTimer) paintTimer = setInterval(() => { r.dataset.paint = paintMood(); }, 10 * 60 * 1000);
}

function setClasses(kind) {
  const r = document.documentElement;
  r.classList.toggle('garden-live', kind === 'live');
  r.classList.toggle('garden-still', kind === 'still');
  r.classList.toggle('garden-on', kind !== 'none');
}

async function startLive() {
  if (state.ctl || state.loading) return state.loading;
  let canvas = document.getElementById('garden');
  if (!canvas) { canvas = document.createElement('canvas'); canvas.id = 'garden'; canvas.setAttribute('aria-hidden', 'true'); document.body.prepend(canvas); }
  state.loading = import('./garden3d.js')
    .then((m) => m.createGarden(canvas, { quality: lowPower() ? 'low' : 'high' }))
    .then(async (ctl) => {
      state.ctl = ctl; state.loading = null;
      ctl.setTime(state.time); ctl.setSeason?.(state.season || 'auto'); ctl.setWeather(state.weather);
      document.documentElement.classList.add('garden-ready');
      await ctl.setMode(state.mode, state.opts); ctl.jump();
      if (state.kind !== 'live') ctl.stop();
      return ctl;
    })
    .catch((e) => {
      console.warn('[garden] 3D backdrop unavailable, using the still picture:', e);
      state.failed = true; state.loading = null; canvas.remove(); apply(state.setting);
    });
  return state.loading;
}

/** Apply the setting ('auto' | 'on' | 'still' | 'off'). */
export function apply(setting = 'auto') {
  state.setting = setting;
  const kind = decide(setting);
  state.kind = kind;
  setClasses(kind);
  paint(kind);
  const canvas = document.getElementById('garden');
  if (kind === 'live') { if (canvas) canvas.hidden = false; if (state.ctl) state.ctl.start(); else startLive(); }
  else { state.ctl?.stop(); if (canvas) canvas.hidden = true; }
}

/** Scene mode: 'home' | 'learn' | 'play' (opts.cast = opponent model ids, opts.tutor). */
export function mode(m, opts = {}) {
  state.mode = m; state.opts = opts;
  document.documentElement.dataset.garden = m;
  state.ctl?.setMode(m, opts);
}
export const teacher = (clip) => state.ctl?.teacher(clip);
export const react = (i, kind) => state.ctl?.react(i, kind);
export const all = (kind) => state.ctl?.all(kind);
export const active = (i) => state.ctl?.setActive(i);
export const current = () => state.kind;

/** Time of day ('cycle' | 'real' | 'dawn' | 'day' | 'golden' | 'dusk' | 'night') and weather ('auto' | 'clear' | …). */
export function atmosphere(time, weather, season) {
  if (time) state.time = time; if (weather) state.weather = weather; if (season) state.season = season;
  if (state.kind === 'still') paint('still');
  if (state.ctl) { if (time) state.ctl.setTime(time); if (season) state.ctl.setSeason?.(season); if (weather) state.ctl.setWeather(weather); }
}
/** Live readings for the garden sounds. Without the 3D scene, follow the device clock with clear skies. */
export function readings() {
  if (state.ctl && state.kind === 'live') return state.ctl.atmosphere;
  const d = new Date(), h = d.getHours() + d.getMinutes() / 60;
  const night = h < 5.5 || h > 20 ? 1 : h < 7 || h > 18.5 ? 0.5 : 0;
  return { hour: h, rain: state.weather === 'rain' ? 1 : 0, snow: state.weather === 'snow' ? 1 : 0, mist: state.weather === 'mist' ? 1 : 0, night, day: 1 - night };
}
