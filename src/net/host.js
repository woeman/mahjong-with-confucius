// Family table: one phone ("the host") runs the real game; everyone else's phone shows only what
// that player may see. Pure logic, no DOM and no network, so it runs (and is tested) in Node.
//
// The host phone keeps the engine game and the computer players. A player's phone sends
// { t: 'act', action } and receives { t: 'state', ... } built from game.view(seat) and
// game.eventsFor(seat), so nobody's phone ever holds anyone else's hidden tiles.
// The transport (src/net/peer.js) just moves these plain JSON messages.

export const PROTOCOL = 1;
export const SAGES = [
  { name: 'Laozi', zh: '老子', model: 'laozi' },
  { name: 'Zhuangzi', zh: '莊子', model: 'zhuangzi' },
  { name: 'The Buddha', zh: '佛陀', model: 'buddha' },
];
// Room codes: letters only, no vowels (no accidental words) and none that look alike.
const CODE_ABC = 'BCDFGHJKMNPQRSTVWXZ';

export function makeCode(rand = Math.random) {
  let s = '';
  for (let i = 0; i < 4; i++) s += CODE_ABC[Math.floor(rand() * CODE_ABC.length)];
  return s;
}
export function cleanCode(s) { return String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); }
export function makeToken(rand = Math.random) { return Math.floor(rand() * 2 ** 32).toString(36) + Math.floor(rand() * 2 ** 32).toString(36); }

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function matchLegal(legal, a) {
  if (!a || !a.type) return null;
  return legal.find((x) => x.type === a.type
    && (x.tileId == null || x.tileId === a.tileId)
    && (x.kinds == null || same(x.kinds, a.kinds))
    && (x.kind == null || a.type !== 'kong' || x.kind === a.kind)
    && (x.tileIds == null || a.type !== 'kong' || same(x.tileIds, a.tileIds))) || null;
}

/**
 * The table, as kept by the host phone.
 * seats[i]: { kind: 'host' | 'human' | 'ai', name, token, connected, diff, model, covered }
 *   'covered' = a person's seat that the computer plays while their phone is away.
 * Player index = seat index; the host is always seat 0 (East for the first hand).
 */
export class FamilyHost {
  constructor({ engine, ai, code = makeCode(), hostName = 'Host', cfg = {}, delay = () => 600, timers, seed } = {}) {
    this.engine = engine; this.ai = ai; this.code = code;
    this.cfg = { length: 'east', minFaan: 1, ...cfg };
    this.delay = delay;
    this.timers = timers || { set: (fn, ms) => setTimeout(fn, ms), clear: (id) => clearTimeout(id) };
    this.seedOverride = seed;
    this.seats = [
      { kind: 'host', name: hostName, token: 'host', connected: true },
      ...SAGES.map((s) => ({ kind: 'ai', name: s.name, zh: s.zh, model: s.model, diff: 'easy', connected: true })),
    ];
    this.game = null; this.bots = []; this.actions = []; this.seed = 0;
    this.cursor = [0, 0, 0, 0]; // per seat: events already sent
    this.ready = new Set();     // seats that have finished reading the hand result
    this.listeners = new Set();
    this.timer = null;
    this.closed = false;
  }

  // ------------------------------------------------------------- lobby
  get started() { return !!this.game; }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  changed(why) { for (const fn of this.listeners) { try { fn(why); } catch (e) { console.error(e); } } }

  /**
   * A phone says hello. Same token as before → the same seat (a reconnect).
   * New person → the first computer seat (before the game starts). Returns { seat } or { error }.
   */
  join({ name, token, v } = {}) {
    if (v != null && v !== PROTOCOL) return { error: 'This table is running a different version of the app. Reload the page on both phones.' };
    const nm = String(name || '').trim().slice(0, 16) || 'Guest';
    let seat = token ? this.seats.findIndex((s) => s.token === token && s.kind !== 'host') : -1;
    if (seat >= 0) {
      const s = this.seats[seat];
      s.connected = true;
      if (s.covered) { s.kind = 'human'; s.covered = false; }
      if (!this.started) s.name = nm;
      this.cursor[seat] = 0;
      this.changed('join');
      return { seat, rejoined: true };
    }
    if (this.started) return { error: 'This game has already started. Ask the host to start a new game, then join again.' };
    seat = this.seats.findIndex((s, i) => i > 0 && s.kind === 'ai');
    if (seat < 0) return { error: 'The table is full: four people are already sitting down.' };
    this.seats[seat] = { kind: 'human', name: this.uniqueName(nm, seat), token: token || makeToken(), connected: true };
    this.cursor[seat] = 0;
    this.changed('join');
    return { seat, token: this.seats[seat].token };
  }
  uniqueName(nm, seat) {
    const taken = new Set(this.seats.filter((s, i) => i !== seat).map((s) => s.name.toLowerCase()));
    if (!taken.has(nm.toLowerCase())) return nm;
    for (let n = 2; ; n++) if (!taken.has(`${nm} ${n}`.toLowerCase())) return `${nm} ${n}`;
  }
  rename(seat, name) {
    const s = this.seats[seat];
    if (!s || this.started || !['host', 'human'].includes(s.kind)) return;
    s.name = this.uniqueName(String(name || '').trim().slice(0, 16) || s.name, seat);
    this.changed('lobby');
  }
  /** A phone went away (screen locked, lost signal, closed the app). */
  disconnect(seat) {
    const s = this.seats[seat];
    if (!s || s.kind === 'host') return;
    if (!this.started && s.kind === 'human') { this.seats[seat] = this.sageFor(seat); this.changed('lobby'); return; }
    s.connected = false;
    this.changed('away');
  }
  sageFor(seat) {
    const used = new Set(this.seats.filter((s) => s.kind === 'ai').map((s) => s.model));
    const sage = SAGES.find((x) => !used.has(x.model)) || SAGES[(seat - 1) % 3];
    return { kind: 'ai', name: sage.name, zh: sage.zh, model: sage.model, diff: this.seats.find((s) => s.kind === 'ai')?.diff || 'easy', connected: true };
  }
  /** Host removes a person (before the game) — their seat goes back to a computer player. */
  kick(seat) {
    if (seat <= 0 || this.started) return;
    this.seats[seat] = this.sageFor(seat);
    this.changed('lobby');
  }
  setDiff(seat, diff) { const s = this.seats[seat]; if (s && s.kind === 'ai') { s.diff = diff; this.changed('lobby'); } }
  setCfg(patch) { if (!this.started) { Object.assign(this.cfg, patch); this.changed('lobby'); } }
  /** While a person's phone is away the computer can play their tiles; they get the seat back when they return. */
  cover(seat, on = true) {
    const s = this.seats[seat];
    if (!s || s.kind === 'host') return;
    if (on && s.kind === 'human') { s.kind = 'ai'; s.covered = true; s.diff = s.diff || 'normal'; this.ensureBot(seat); }
    else if (!on && s.covered) { s.kind = 'human'; s.covered = false; }
    this.changed('cover');
    this.pump();
  }

  // ------------------------------------------------------------- game
  start({ seed } = {}) {
    this.seed = seed ?? this.seedOverride ?? ((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
    this.actions = [];
    this.game = this.createGame();
    this.bots = [];
    this.seats.forEach((s, i) => { if (s.kind === 'ai') this.ensureBot(i); });
    this.cursor = [0, 0, 0, 0];
    this.ready.clear();
    this.changed('start');
    this.pump();
  }
  createGame() {
    const players = this.seats.map((s) => ({ name: s.name, kind: s.kind === 'ai' && !s.covered ? 'ai' : 'human' }));
    return this.engine.createGame({ rules: this.engine.HK_RULES, seed: this.seed, players, options: { minFaan: this.cfg.minFaan, length: this.cfg.length } });
  }
  ensureBot(i) { if (!this.bots[i]) this.bots[i] = this.ai.createAI(this.seats[i].diff || 'normal', { seed: this.seed + i + this.actions.length }); }
  /** Back to the lobby for another game with the same people. */
  newGame() {
    this.stopTimer();
    this.game = null; this.bots = []; this.actions = []; this.ready.clear();
    this.seats.forEach((s, i) => { if (s.covered) { s.kind = 'human'; s.covered = false; } if (s.kind === 'human' && !s.connected) this.seats[i] = this.sageFor(i); });
    this.changed('lobby');
  }

  isPerson(i) { const s = this.seats[i]; return s.kind === 'host' || s.kind === 'human'; }
  /** People the table is waiting on right now (to move, to call, or to finish reading the hand result). */
  waitingOn() {
    const g = this.game; if (!g) return [];
    const ph = g.state.phase;
    if (ph === 'handEnd') return [0, 1, 2, 3].filter((i) => this.isPerson(i) && !this.ready.has(i));
    return [0, 1, 2, 3].filter((i) => this.isPerson(i) && g.legalActions(i).length);
  }

  /** A move from seat `seat` (host UI or a player's phone). Returns { ok } or { error }. */
  submit(seat, action) {
    const g = this.game;
    if (!g) return { error: 'The game has not started yet.' };
    if (!this.isPerson(seat)) return { error: 'The computer is playing this seat.' };
    if (action?.type === 'next') {
      if (g.state.phase !== 'handEnd') return { error: 'stale' };
      this.ready.add(seat);
      this.changed('ready');
      this.pump();
      return { ok: true };
    }
    const legal = g.legalActions(seat);
    const a = matchLegal(legal, action);
    if (!a) return { error: 'stale' };
    return this.apply(seat, a);
  }
  apply(seat, a) {
    try { this.game.act(seat, a); } catch (e) { return { error: e.message }; }
    this.actions.push([seat, a]);
    if (this.game.state.phase !== 'handEnd') this.ready.clear();
    this.changed('move');
    this.pump();
    return { ok: true };
  }

  stopTimer() { if (this.timer != null) { this.timers.clear(this.timer); this.timer = null; } }
  /** Let the computer players move, one at a time, with a short pause so people can follow. */
  pump() {
    if (this.closed || !this.game || this.timer != null) return;
    const g = this.game, st = g.state;
    let next = null, ms = this.delay();
    if (st.phase === 'turn' && !this.isPerson(st.turn)) next = st.turn;
    else if (st.phase === 'claim') { next = [1, 2, 3, 0].find((i) => !this.isPerson(i) && g.legalActions(i).length) ?? null; ms = Math.min(300, ms / 2); }
    else if (st.phase === 'handEnd') {
      const waiting = [0, 1, 2, 3].filter((i) => this.isPerson(i) && !this.ready.has(i) && this.seats[i].connected);
      if (!waiting.length) { this.ready.clear(); this.apply(0, { type: 'next' }); }
      return;
    }
    if (next == null) return;
    this.timer = this.timers.set(() => { this.timer = null; this.botMove(next); }, ms);
  }
  botMove(q) {
    const g = this.game;
    if (!g || this.closed) return;
    const legal = g.legalActions(q);
    if (!legal.length || this.isPerson(q)) { this.pump(); return; }
    this.ensureBot(q);
    let a = null;
    try { a = this.bots[q].chooseAction(g.view(q), legal, g.rules); } catch (e) { console.error('AI error', e); }
    a = (a && matchLegal(legal, a)) || legal.find((x) => x.type === 'win') || legal.find((x) => x.type === 'pass') || legal.find((x) => x.type === 'discard') || legal[0];
    this.apply(q, a);
  }

  // ------------------------------------------------------------- what each phone sees
  lobby() {
    return { t: 'lobby', code: this.code, cfg: { ...this.cfg }, started: this.started,
      seats: this.seats.map((s) => ({ kind: s.kind, name: s.name, zh: s.zh, model: s.kind === 'ai' && !s.covered ? s.model : null, diff: s.diff, connected: s.connected, covered: !!s.covered })) };
  }
  /** Everything seat `seat` needs to draw its screen. Events are those not yet sent (all after a reconnect). */
  stateFor(seat, { full = false } = {}) {
    const g = this.game;
    if (!g) return this.lobby();
    const from = full ? 0 : this.cursor[seat];
    const events = g.eventsFor(seat, from).filter((e) => !(e.type === 'hand' && e.player !== seat))
      .map((e) => { const { secret, ...rest } = e; return { ...rest, hand: g.state.handNumber }; });
    this.cursor[seat] = g.events.length;
    const st = g.state;
    const legal = this.isPerson(seat) ? g.legalActions(seat) : [];
    let why = null;
    if (st.phase === 'turn' && st.turn === seat && legal.length) {
      try { const w = g.winCheck(seat); if (w && w.complete && !w.canWin) why = w.reason; } catch { /* teaching extra */ }
    }
    return {
      t: 'state', seat, reset: from === 0, seq: g.events.length,
      view: g.view(seat), legal, events, why,
      thinking: st.phase === 'turn' && !this.isPerson(st.turn) ? st.turn : -1,
      waiting: this.waitingOn().filter((i) => st.phase !== 'claim' || i === seat),
      ready: [...this.ready],
      lobby: this.lobby(),
    };
  }

  // ------------------------------------------------------------- keep the table on the host phone
  toJSON() {
    return { v: 1, code: this.code, cfg: this.cfg, started: this.started, seed: this.seed, actions: this.actions,
      seats: this.seats.map(({ connected, ...s }) => s), ready: [...this.ready], savedAt: new Date().toISOString() };
  }
  /** Rebuild a table from toJSON(). Everyone else starts "away" until their phone reconnects. */
  static restore(saved, opts) {
    const h = new FamilyHost({ ...opts, code: saved.code, cfg: saved.cfg });
    h.seats = saved.seats.map((s) => ({ ...s, connected: s.kind !== 'human' }));
    if (saved.started && saved.actions) {
      h.seed = saved.seed;
      h.game = h.createGame();
      for (const [p, a] of saved.actions) h.game.act(p, a);
      h.actions = saved.actions.slice();
      h.seats.forEach((s, i) => { if (s.kind === 'ai') h.ensureBot(i); });
      for (const r of saved.ready || []) h.ready.add(r);
    }
    return h;
  }
  close() { this.closed = true; this.stopTimer(); this.listeners.clear(); }
}
