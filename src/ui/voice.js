// Master Kong reads aloud, using the phone's own speech voice (Web Speech API). No network, no files.
// Setting `voice` (on by default) makes him speak lessons, guided games, hints and hand reviews by
// himself; the 🔊 button on any speech bubble reads it on demand either way.
import { nameOf } from '../engine/tiles.js';

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
let enabled = true;
let chosen = null;

export const voiceSupported = () => !!synth && typeof SpeechSynthesisUtterance !== 'undefined';
export function setVoiceEnabled(on) { enabled = !!on; if (!enabled) stopSpeaking(); }
export const voiceEnabled = () => enabled && voiceSupported();

/** Lesson markup → plain words: tiles become their names, bold marks and Chinese characters go. */
export function speechText(str = '') {
  let s = String(str);
  s = s.replace(/\[\[([a-zA-Z0-9]+)\]\]/g, (all, k, at) => {
    let name;
    try { name = nameOf(k); } catch { return ''; }
    // "the 5 Dots [[p5]]" already says the name
    return s.slice(Math.max(0, at - name.length - 3), at).toLowerCase().includes(name.toLowerCase()) ? '' : name;
  });
  s = s.replace(/\*\*(.+?)\*\*/g, '$1');
  s = s.replace(/[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]+/g, '');
  s = s.replace(/\(\s*\)/g, '').replace(/\s*[—–]\s*/g, ', ').replace(/\s+([,.!?])/g, '$1').replace(/,([!?.])/g, '$1').replace(/\s{2,}/g, ' ');
  return s.trim();
}

function pickVoice() {
  if (chosen || !synth) return chosen;
  const vs = synth.getVoices().filter((v) => /^en/i.test(v.lang));
  const pref = [/daniel/i, /google uk english male/i, /arthur/i, /oliver/i, /male/i, /en-gb/i];
  for (const re of pref) { const v = vs.find((x) => re.test(x.name) || re.test(x.lang)); if (v) { chosen = v; break; } }
  chosen ||= vs[0] || null;
  return chosen;
}
if (synth) synth.addEventListener?.('voiceschanged', () => { chosen = null; pickVoice(); });

/** Speak text. force: speak even when the setting is off (the 🔊 button). */
export function speak(text, { force = false } = {}) {
  if (!voiceSupported() || (!enabled && !force)) return;
  const words = speechText(text);
  if (!words) return;
  try {
    synth.cancel();
    const u = new SpeechSynthesisUtterance(words);
    const v = pickVoice();
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
    u.rate = 0.95;
    u.pitch = 0.85;
    synth.speak(u);
  } catch { /* speech not available */ }
}

export function stopSpeaking() { try { synth?.cancel(); } catch { /* ignore */ } }
