// The game in progress, kept on the device so a reload or an app switch on a phone doesn't lose it.
// We store the seed and every action taken; the engine is deterministic, so replaying them rebuilds
// the exact table. Guided (lesson) games are never saved.
export const SAVED_GAME_KEY = 'mahjong.game.v1';

function storage() { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } }

export function saveGame(data) {
  try { storage()?.setItem(SAVED_GAME_KEY, JSON.stringify({ v: 1, ...data, savedAt: new Date().toISOString() })); } catch { /* quota / blocked */ }
}

export function loadSavedGame() {
  try {
    const raw = storage()?.getItem(SAVED_GAME_KEY);
    const s = raw ? JSON.parse(raw) : null;
    return s && s.v === 1 && Array.isArray(s.actions) && s.cfg ? s : null;
  } catch { return null; }
}

export function clearSavedGame() { try { storage()?.removeItem(SAVED_GAME_KEY); } catch { /* ignore */ } }

/** Rebuild a game from a save: returns the engine game, or null if the save no longer replays. */
export function replaySavedGame(engine, saved) {
  try {
    const game = engine.createGame({ rules: engine.HK_RULES, seed: saved.seed, players: saved.players, options: { minFaan: saved.cfg.minFaan, length: saved.cfg.length } });
    for (const [p, a] of saved.actions) game.act(p, a);
    return game;
  } catch (e) {
    console.warn('[play] saved game could not be restored:', e.message);
    return null;
  }
}
