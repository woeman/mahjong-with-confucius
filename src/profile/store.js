// Profile persistence. localStorage key `mahjong.profile.v1`. Every storage access is wrapped in
// try/catch so the app still works (in memory) in private mode or when storage is blocked.
import { defaultRank } from './rank.js';

export const STORAGE_KEY = 'mahjong.profile.v1';

export const DEFAULT_SETTINGS = {
  tileLabels: true,        // corner index on tiles ("5D")
  garden: 'auto',          // 3D garden backdrop: 'auto' | 'on' | 'still' (painted picture) | 'off'
  gardenTime: 'cycle',     // 'cycle' (a slow garden day) | 'real' (device clock) | 'dawn' | 'day' | 'golden' | 'dusk' | 'night'
  gardenSeason: 'auto',    // 'auto' (by the calendar) | 'spring' | 'summer' | 'autumn' | 'winter'
  gardenWeather: 'auto',   // 'auto' (changing) | 'clear' | 'cloudy' | 'mist' | 'rain' | 'snow'
  musicOn: true,           // background music (starts after the first tap; browsers require one)
  musicTrack: 'gen-zheng', // a generated piece (gen-*) or a recorded track id from assets/music/tracks.json
  musicVol: 0.45,
  ambOn: true,             // garden sounds: water, wind, birds, rain, chimes
  ambVol: 0.5,
  animSpeed: 'normal',     // 'slow' | 'normal' | 'fast' | 'off'
  aiDelay: 600,            // ms per AI turn
  minFaan: 1,              // 1 while learning (fewer draws); Hong Kong tables usually play 3
  length: 'east',          // 'east' (one round) | 'full' (four rounds)
  coach: 'auto',           // Master Kong marks his suggested move: 'auto' (first 3 games) | 'on' | 'off'
  difficulty: 'easy',      // default difficulty for all opponents
  sound: true,
  tileBack: 'jade',        // 'jade' | 'cinnabar'
  showAll: false,          // training: reveal opponents' hands and the wall
  autoSort: true,
  theme: 'light',          // 'light' | 'dark' | 'auto'
  largeText: false,
  bigTiles: false,         // larger hand and discards at the table (three rows of five on phones)
  buzz: true,
  voice: true,             // Master Kong reads his words aloud (lessons, guided games, hints, reviews)              // phones that can: a short vibration when it's your move
};

export const AVATARS = ['plum', 'orchid', 'chrysanthemum', 'bamboo', 'crane', 'carp', 'moon', 'teapot'];

export function defaultProfile() {
  return {
    version: 2,
    name: 'Player',
    avatar: 'plum',
    createdAt: new Date().toISOString(),
    rank: defaultRank(),
    history: [],
    lessons: {},     // { [lessonId]: { done: bool, best?: number, completedAt?, steps?: { [stepId]: true } } }
    stats: { games: 0, placements: [0, 0, 0, 0], handsPlayed: 0, handsWon: 0, selfDrawn: 0, dealtIn: 0, bestFaan: 0, puzzlesRight: 0 },
    settings: { ...DEFAULT_SETTINGS },
  };
}

/** Merge a stored (possibly old/partial) object onto defaults. */
export function normalize(p) {
  const d = defaultProfile();
  if (!p || typeof p !== 'object') return d;
  // Version 2: beginners start at 1 faan. Profiles saved with the old default of 3 move to 1 once.
  if ((p.version || 1) < 2) {
    if (p.settings && p.settings.minFaan === 3) p = { ...p, settings: { ...p.settings, minFaan: 1 } };
    p = { ...p, version: 2 };
  }
  return {
    ...d, ...p,
    rank: { ...d.rank, ...(p.rank || {}) },
    stats: { ...d.stats, ...(p.stats || {}) },
    settings: { ...d.settings, ...(p.settings || {}) },
    lessons: { ...(p.lessons || {}) },
    history: Array.isArray(p.history) ? p.history : [],
  };
}

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}
function defaultStorage() {
  try { if (typeof localStorage !== 'undefined') { localStorage.getItem(STORAGE_KEY); return localStorage; } } catch { /* blocked */ }
  return memoryStorage();
}

/** A tiny store; pass a Storage-like object in tests. */
export function createStore(storage = defaultStorage()) {
  let cache = null;
  const listeners = new Set();
  const store = {
    load() {
      if (cache) return cache;
      let raw = null;
      try { raw = storage.getItem(STORAGE_KEY); } catch { raw = null; }
      try { cache = normalize(raw ? JSON.parse(raw) : null); } catch { cache = defaultProfile(); }
      return cache;
    },
    save(p) {
      cache = normalize(p);
      try { storage.setItem(STORAGE_KEY, JSON.stringify(cache)); } catch { /* quota / blocked: keep in memory */ }
      for (const fn of listeners) { try { fn(cache); } catch { /* ignore */ } }
      return cache;
    },
    update(fn) { const cur = store.load(); const next = fn(structuredCloneSafe(cur)) || cur; return store.save(next); },
    setting(key) { return store.load().settings[key]; },
    setSetting(key, value) { return store.update((p) => { p.settings[key] = value; return p; }); },
    markLesson(lessonId, data) {
      return store.update((p) => { p.lessons[lessonId] = { ...(p.lessons[lessonId] || {}), ...data }; return p; });
    },
    resetProgress() {
      const keep = store.load();
      const fresh = defaultProfile();
      fresh.name = keep.name; fresh.avatar = keep.avatar; fresh.settings = keep.settings;
      return store.save(fresh);
    },
    resetAll() { try { storage.removeItem(STORAGE_KEY); } catch { /* ignore */ } cache = null; return store.save(defaultProfile()); },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
  return store;
}

function structuredCloneSafe(o) { return JSON.parse(JSON.stringify(o)); }
