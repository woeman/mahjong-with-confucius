// @ts-nocheck
// Generic game state machine. Rule specifics come from the ruleset (rules/hk.js):
// tile set, claim rules, priorities, scoring, payments, dealer rotation, game end.
//
// Players are fixed indices 0..3 for the whole game. Seats (0=East..3=North) rotate as the
// dealer changes: seatOf(p) = (p - dealer + 4) % 4. Turn order p → p+1 is East → South → West → North.

import { rng, shuffle, sortTiles, nameOf, describe, WINDS, BONUS_INFO, isSuited, rankOf, offset } from './tiles.js';
import { toCounts, isWinningCounts, shanten as shantenOf } from './hand.js';
import { scoreHand } from './scoring.js';
import { HK_RULES } from './rules/hk.js';

const WIND_NAMES = ['East', 'South', 'West', 'North'];
const clone = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));
const tileName = (t) => `${nameOf(t.kind)} (${describe(t.kind).zh})`;
const kindsName = (kinds) => {
  if (kinds.length >= 3 && isSuited(kinds[0]) && kinds[0] !== kinds[1]) return `${kinds.map(rankOf).join('-')} ${describe(kinds[0]).info.en}`;
  return nameOf(kinds[0]);
};

export function createGame({ rules = HK_RULES, seed = Date.now(), players, options = {} } = {}) {
  return new Game({ rules, seed, players, options });
}

export class Game {
  constructor({ rules, seed, players, options }) {
    const { presetWall, ...ruleOptions } = options || {};
    this.rules = rules.withOptions ? rules.withOptions(ruleOptions) : rules;
    this._presetWall = presetWall ? buildPresetWall(presetWall, this.rules.tileSet()) : null;
    this.options = this.rules.options;
    this.rand = rng(seed);
    this.events = [];
    this.listeners = new Set();
    const ps = players || [0, 1, 2, 3].map((i) => ({ name: `Player ${i + 1}`, kind: 'ai' }));
    if (ps.length !== 4) throw new Error('A game needs exactly 4 players');
    const start = this.options.startingScore ?? 0;
    this.state = {
      rulesId: this.rules.id, seed, options: { ...this.options },
      players: ps.map((p) => ({ name: p.name, kind: p.kind || 'ai' })),
      scores: [start, start, start, start],
      startDealer: 0, dealer: 0, roundWind: 'wE', handNumber: 0, dealerRepeats: 0,
      phase: 'dealing', wall: [], deadWall: this.rules.deadWall || 0,
      hands: [[], [], [], []], melds: [[], [], [], []], bonus: [[], [], [], []], discards: [[], [], [], []],
      turn: 0, drawn: null, turnInfo: null, lastDiscard: null, claim: null,
      discardCount: 0, callsMade: false, result: null, history: [],
    };
    this._startHand();
  }

  // ------------------------------------------------------------------ helpers
  seatOf(p) { return (p - this.state.dealer + 4) % 4; }
  seatWindOf(p) { return WINDS[this.seatOf(p)]; }
  playerAtSeat(seat) { return (this.state.dealer + seat) % 4; }
  name(p) { return `${this.state.players[p].name} (${WIND_NAMES[this.seatOf(p)]})`; }
  liveCount() { return Math.max(0, this.state.wall.length - this.state.deadWall); }
  /** All 144 tiles must always be somewhere. Returns the number of tiles accounted for. */
  tileCount() {
    const s = this.state;
    let n = s.wall.length;
    for (let p = 0; p < 4; p++) {
      n += s.hands[p].length + s.bonus[p].length + s.discards[p].length;
      for (const m of s.melds[p]) n += m.tiles.length;
    }
    return n;
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  _emit(type, data, text, secret) {
    const ev = { seq: this.events.length, type, ...data, text };
    if (secret) ev.secret = secret; // { player, text, ...hidden fields } — only that player may see it
    this.events.push(ev);
    for (const fn of this.listeners) { try { fn(ev); } catch (e) { /* listener errors must not break the game */ } }
    return ev;
  }

  /** Events as player p may see them (other players' secrets stripped; own secret text used). */
  eventsFor(p, fromSeq = 0) {
    const nm = this.state.players[p] ? this.name(p) : null;
    return this.events.slice(fromSeq).map((e) => {
      const r = textForEvent(e, p);
      return nm && typeof r.text === 'string' && !(e.secret && e.secret.player === p) ? { ...r, text: youify(r.text, nm) } : r;
    });
  }
  /** Text of one event from the point of view of player p. */
  textFor(event, p) { return textForEvent(event, p).text; }

  // ------------------------------------------------------------------ dealing
  _startHand() {
    const s = this.state;
    s.handNumber++;
    s.phase = 'dealing';
    // options.presetWall (first hand only): tiles in deal/draw order — the deal takes from the front
    // (13 rounds of one tile each, dealer first, then the dealer's 14th), replacements come from the end.
    if (this._presetWall) { s.wall = this._presetWall; this._presetWall = null; } else s.wall = shuffle(this.rules.tileSet(), this.rand);
    s.hands = [[], [], [], []]; s.melds = [[], [], [], []]; s.bonus = [[], [], [], []]; s.discards = [[], [], [], []];
    s.drawn = null; s.lastDiscard = null; s.claim = null; s.result = null; s.discardCount = 0; s.callsMade = false;
    const d = s.dealer;
    for (let r = 0; r < this.rules.handSize; r++) for (let i = 0; i < 4; i++) s.hands[(d + i) % 4].push(s.wall.shift());
    s.hands[d].push(s.wall.shift());
    const seatList = [0, 1, 2, 3].map((i) => `${s.players[(d + i) % 4].name} is ${WIND_NAMES[i]}`).join(', ');
    this._emit('deal', { hand: s.handNumber, dealer: d, roundWind: s.roundWind },
      `Hand ${s.handNumber} (${WIND_NAMES[WINDS.indexOf(s.roundWind)]} round): ${seatList}. `
      + `Everyone gets 13 tiles; the dealer, ${s.players[d].name}, gets 14 and starts by discarding.`);
    for (let p = 0; p < 4; p++) {
      this._emit('hand', { player: p }, `${this.name(p)} picks up 13 tiles${p === d ? ' plus 1' : ''}.`,
        { player: p, tiles: clone(sortTiles(s.hands[p])), text: `Your tiles: ${sortTiles(s.hands[p]).map((t) => nameOf(t.kind)).join(', ')}.` });
    }
    // Initial flower replacement, dealer first, in turn order.
    for (let i = 0; i < 4; i++) {
      const p = (d + i) % 4;
      for (;;) {
        const b = s.hands[p].find((t) => this.rules.isBonusTile(t.kind));
        if (!b) break;
        s.hands[p] = s.hands[p].filter((t) => t !== b);
        if (!this._takeBonus(p, b)) return;
        const r = this._drawRaw('back');
        if (!r) return this._exhaustiveDraw();
        s.hands[p].push(r);
        this._emit('replacement', { player: p }, `${this.name(p)} draws a replacement tile from the back of the wall.`,
          { player: p, tileId: r.id, kind: r.kind, text: `You draw a replacement: ${tileName(r)}.` });
      }
    }
    s.turn = d;
    const lastDealt = s.hands[d][s.hands[d].length - 1];
    s.drawn = lastDealt;
    s.turnInfo = { drew: true, replacement: null, kongChain: 0, lastTile: false };
    s.phase = 'turn';
  }

  /** Put a bonus tile aside. Returns false if that triggered the end of the hand. */
  _takeBonus(p, tile) {
    const s = this.state;
    s.bonus[p].push(tile);
    const info = BONUS_INFO[tile.kind];
    const own = info.seat === this.seatOf(p);
    this._emit('flower', { player: p, tileId: tile.id, kind: tile.kind },
      `${this.name(p)} drew a ${info.group} — ${info.en} (${info.zh}). ${info.group === 'flower' ? 'Flowers' : 'Seasons'} are put aside`
      + ` face up and a replacement is drawn from the back of the wall.${own ? ` It is ${s.players[p].name}'s own ${info.group} (worth 1 faan if they win).` : ''}`);
    if (this.rules.bonusInstantWin?.(s.bonus[p].map((t) => t.kind))) {
      this._win(p, { selfDrawn: true, bonusWin: true });
      return false;
    }
    return true;
  }

  _drawRaw(end) {
    const s = this.state;
    if (this.liveCount() <= 0) return null;
    return end === 'front' ? s.wall.shift() : s.wall.pop();
  }

  /** Draw for player p (from the front, or the back for a kong replacement). Handles flowers. */
  _draw(p, reason = 'turn') {
    const s = this.state;
    let replacement = reason === 'kong' ? 'kong' : null;
    let t = this._drawRaw(reason === 'kong' ? 'back' : 'front');
    if (!t) return this._exhaustiveDraw();
    while (this.rules.isBonusTile(t.kind)) {
      if (!this._takeBonus(p, t)) return;
      replacement = replacement || 'flower';
      t = this._drawRaw('back');
      if (!t) return this._exhaustiveDraw();
    }
    s.hands[p].push(t);
    s.drawn = t;
    s.turn = p;
    const kongChain = reason === 'kong' ? (s.turnInfo?.kongChain || 0) + 1 : 0;
    s.turnInfo = { drew: true, replacement, kongChain, lastTile: this.liveCount() === 0 };
    s.phase = 'turn';
    const where = replacement ? 'a replacement tile from the back of the wall' : 'a tile from the wall';
    this._emit('draw', { player: p, replacement: !!replacement, wallCount: this.liveCount() },
      `${this.name(p)} draws ${where}.`,
      { player: p, tileId: t.id, kind: t.kind, text: `You draw ${tileName(t)}${replacement ? ' (a replacement tile)' : ''}.` });
  }

  // ------------------------------------------------------------------ win checks
  _winInput(p, { winTile, selfDrawn, extra = {} }) {
    const s = this.state;
    const concealed = s.hands[p].map((t) => t.kind);
    if (!selfDrawn) concealed.push(winTile);
    return {
      concealed, melds: s.melds[p].map((m) => ({ type: m.type, kinds: m.kinds, concealed: m.concealed })),
      winTile, selfDrawn, bonus: s.bonus[p].map((t) => t.kind),
      seat: this.seatOf(p), seatWind: this.seatWindOf(p), roundWind: s.roundWind, ...extra,
    };
  }

  /** Can p win right now, and if not why? → { complete, canWin, score?, reason? } */
  winCheck(p) {
    const s = this.state;
    let inp;
    if (s.phase === 'turn' && s.turn === p && s.turnInfo?.drew) {
      inp = this._winInput(p, { winTile: s.drawn.kind, selfDrawn: true, extra: this._selfFlags(p) });
    } else if (s.phase === 'claim' && s.claim && s.claim.from !== p) {
      inp = this._winInput(p, { winTile: s.claim.tile.kind, selfDrawn: false, extra: this._discardFlags(p) });
    } else return { complete: false, canWin: false, reason: s.phase === 'turn' && s.turn === p ? 'You can only declare a win right after drawing a tile, or on someone else\'s discard.' : 'There is no tile to win on right now.' };
    const counts = toCounts(inp.concealed);
    if (!isWinningCounts(counts, inp.melds, this.rules)) {
      const sh = shantenOf(counts, inp.melds, this.rules);
      return { complete: false, canWin: false, reason: `Your hand is not complete yet — it can't be split into 4 sets and a pair. You are ${sh <= 0 ? 'still one tile' : `${sh + 1} tiles`} away from winning.` };
    }
    const score = scoreHand(inp, this.rules);
    if (!score.valid) return { complete: false, canWin: false, reason: score.reason };
    if (!score.meetsMinimum) {
      return { complete: true, canWin: false, score, reason: `Your hand is complete, but it is only worth ${score.faan} faan `
        + `(${score.items.map((x) => `${x.name} ${x.faan}`).join(', ')}). This table needs at least ${this.options.minFaan} faan to win, so you must keep playing.` };
    }
    return { complete: true, canWin: true, score };
  }
  /** null if p may win now, else a beginner-friendly reason. */
  whyCannotWin(p) { const w = this.winCheck(p); return w.canWin ? null : w.reason; }

  _selfFlags(p) {
    const s = this.state, ti = s.turnInfo || {};
    return {
      lastTile: !!ti.lastTile, kongReplacement: ti.replacement === 'kong', kongOnKong: ti.replacement === 'kong' && ti.kongChain >= 2,
      flowerReplacement: ti.replacement === 'flower',
      heavenly: p === s.dealer && s.discardCount === 0 && !s.callsMade,
    };
  }
  _discardFlags(p) {
    const s = this.state, c = s.claim;
    return {
      lastTile: c.type === 'discard' && this.liveCount() === 0,
      robbingKong: c.type === 'robKong',
      earthly: c.type === 'discard' && c.from === s.dealer && p !== s.dealer && s.discardCount === 1 && !s.callsMade,
    };
  }
  _canWinOn(p, kind, flags) {
    const s = this.state;
    const inp = this._winInput(p, { winTile: kind, selfDrawn: false, extra: flags });
    if (!isWinningCounts(toCounts(inp.concealed), inp.melds, this.rules)) return false;
    const sc = scoreHand(inp, this.rules);
    if (!(sc.valid && sc.meetsMinimum)) return false;
    // ruleset hook (e.g. Riichi furiten): may forbid a discard win the shape/score allows
    return this.rules.canClaimWin ? this.rules.canClaimWin(this, p, kind) !== false : true;
  }

  // ------------------------------------------------------------------ legal actions
  legalActions(p) {
    const s = this.state;
    if (s.phase === 'handEnd') return [{ type: 'next' }];
    if (s.phase === 'turn') {
      if (p !== s.turn) return [];
      const acts = [];
      const hand = s.hands[p];
      if (s.turnInfo.drew) {
        if (this.winCheck(p).canWin) acts.push({ type: 'win' });
        if (this.liveCount() > 0) {
          const byKind = {};
          for (const t of hand) (byKind[t.kind] ||= []).push(t.id);
          for (const [kind, ids] of Object.entries(byKind)) if (ids.length === 4) acts.push({ type: 'kong', kind, tileIds: ids });
          for (const m of s.melds[p]) {
            if (m.type === 'pung' && byKind[m.kinds[0]]) acts.push({ type: 'kong', kind: m.kinds[0], tileIds: [byKind[m.kinds[0]][0]], addToPung: true });
          }
        }
      }
      for (const t of sortTiles(hand)) acts.push({ type: 'discard', tileId: t.id, kind: t.kind });
      // ruleset hook for extra own-turn actions (e.g. Riichi declaration); applied by rules.applyAction
      if (this.rules.extraTurnActions) acts.push(...this.rules.extraTurnActions(this, p));
      return acts;
    }
    if (s.phase === 'claim') {
      const c = s.claim;
      if (!c.options[p] || c.responses[p]) return [];
      return [...c.options[p], { type: 'pass' }];
    }
    return [];
  }

  _claimOptions(q, c) {
    const s = this.state;
    const kind = c.tile.kind;
    const opts = [];
    const flags = { lastTile: c.type === 'discard' && this.liveCount() === 0, robbingKong: c.type === 'robKong',
      earthly: c.type === 'discard' && c.from === s.dealer && q !== s.dealer && s.discardCount === 1 && !s.callsMade };
    if (this._canWinOn(q, kind, flags)) opts.push({ type: 'win' });
    if (c.type !== 'discard') return opts;
    if (this.liveCount() === 0 && this.rules.claims.claimOnLastDiscard === 'winOnly') return opts;
    const have = s.hands[q].filter((t) => t.kind === kind).length;
    if (this.rules.claims.pung && have >= 2) opts.push({ type: 'pung' });
    if (this.rules.claims.kong && have >= 3 && this.liveCount() > 0) opts.push({ type: 'kong' });
    const chowOk = this.rules.claims.chow === 'previous' ? q === (c.from + 1) % 4 : this.rules.claims.chow === 'any';
    if (chowOk && isSuited(kind)) {
      const ks = new Set(s.hands[q].map((t) => t.kind));
      for (const start of [-2, -1, 0]) {
        const run = [0, 1, 2].map((i) => offset(kind, start + i));
        if (run.some((k) => !k)) continue;
        if (run.every((k) => k === kind || ks.has(k))) opts.push({ type: 'chow', kinds: run });
      }
    }
    return opts;
  }

  // ------------------------------------------------------------------ act
  act(p, action) {
    const s = this.state;
    const before = this.events.length;
    const legal = this.legalActions(p);
    const match = legal.find((a) => sameAction(a, action));
    if (!match) {
      throw new Error(`Illegal action for player ${p} in phase ${s.phase}: ${JSON.stringify(action)}`
        + (action?.type === 'win' ? ` — ${this.whyCannotWin(p) || ''}` : ''));
    }
    switch (s.phase) {
      case 'turn': this._turnAction(p, match); break;
      case 'claim': this._claimResponse(p, match); break;
      case 'handEnd': this._next(); break;
      default: throw new Error(`No actions in phase ${s.phase}`);
    }
    return this.events.slice(before);
  }

  _turnAction(p, a) {
    const s = this.state;
    if (this.rules.applyAction && this.rules.applyAction(this, p, a)) return;
    if (a.type === 'win') return this._win(p, { selfDrawn: true });
    if (a.type === 'discard') {
      const t = s.hands[p].find((x) => x.id === a.tileId);
      s.hands[p] = s.hands[p].filter((x) => x !== t);
      s.discards[p].push(t);
      s.discardCount++;
      s.drawn = null;
      s.lastDiscard = { tile: { ...t }, from: p };
      this._emit('discard', { player: p, tileId: t.id, kind: t.kind }, `${this.name(p)} discards ${tileName(t)}.`);
      return this._openClaims({ type: 'discard', tile: t, from: p });
    }
    if (a.type === 'kong') {
      if (a.addToPung) {
        const t = s.hands[p].find((x) => x.id === a.tileIds[0]);
        const mi = s.melds[p].findIndex((m) => m.type === 'pung' && m.kinds[0] === a.kind);
        this._emit('addKongDeclared', { player: p, kind: a.kind, tileId: t.id },
          `${this.name(p)} adds a fourth ${tileName(t)} to their pung to make a kong.`);
        return this._openClaims({ type: 'robKong', tile: t, from: p, meldIndex: mi });
      }
      const tiles = s.hands[p].filter((x) => x.kind === a.kind);
      s.hands[p] = s.hands[p].filter((x) => x.kind !== a.kind);
      s.melds[p].push({ type: 'kong', kinds: tiles.map((x) => x.kind), tiles: tiles.map((x) => x.id), concealed: true });
      s.callsMade = true;
      this._emit('kong', { player: p, kind: a.kind, concealed: true },
        `${this.name(p)} declares a concealed kong of ${nameOf(a.kind)} — all four tiles from their own hand. `
        + 'A kong is a set of four; they draw a replacement tile from the back of the wall so they still have enough tiles.');
      return this._draw(p, 'kong');
    }
  }

  _openClaims(c) {
    const s = this.state;
    const claim = { type: c.type, tile: { ...c.tile }, from: c.from, meldIndex: c.meldIndex, options: {}, responses: {}, eligible: [] };
    s.claim = claim; // needed by _claimOptions via flags
    for (let i = 1; i < 4; i++) {
      const q = (c.from + i) % 4;
      const opts = this._claimOptions(q, claim);
      if (opts.length) { claim.options[q] = opts; claim.eligible.push(q); }
    }
    if (!claim.eligible.length) { s.claim = null; return this._afterNoClaim(c); }
    s.phase = 'claim';
  }

  _afterNoClaim(c) {
    const s = this.state;
    if (c.type === 'robKong') return this._completeAddKong(c.from, c.meldIndex, c.tile.id);
    if (this.liveCount() === 0) return this._exhaustiveDraw();
    return this._draw((c.from + 1) % 4);
  }

  _claimResponse(p, a) {
    const s = this.state, c = s.claim;
    c.responses[p] = a;
    if (a.type !== 'pass') this._emit('claimIntent', { player: p, claim: a.type }, `${this.name(p)} calls "${a.type}".`);
    if (c.eligible.some((q) => !c.responses[q])) return;
    // resolve by priority
    const pr = this.rules.claimPriority;
    const dist = (q) => (q - c.from + 4) % 4;
    const calls = c.eligible.filter((q) => c.responses[q].type !== 'pass')
      .sort((x, y) => (pr[c.responses[y].type] - pr[c.responses[x].type]) || dist(x) - dist(y));
    s.claim = null;
    s.phase = 'resolving';
    if (!calls.length) return this._afterNoClaim(c);
    const q = calls[0], resp = c.responses[q];
    if (resp.type === 'win') {
      const others = calls.filter((x) => x !== q && c.responses[x].type === 'win');
      if (others.length) {
        this._emit('headBump', { player: q, others },
          `${others.map((x) => this.name(x)).join(' and ')} also wanted to win on this tile, but ${this.name(q)} is next in turn order after the discarder, so only they win ("head bump", 截糊).`);
      }
      return this._win(q, { selfDrawn: false, from: c.from, tile: c.tile, robbing: c.type === 'robKong', claim: c });
    }
    for (const x of calls.slice(1)) {
      this._emit('claimLost', { player: x, claim: c.responses[x].type },
        `${this.name(x)}'s ${c.responses[x].type} loses to ${this.name(q)}'s ${resp.type} (${resp.type === 'chow' ? 'chow' : 'pung and kong'} beat${resp.type === 'chow' ? 's' : ''} ${c.responses[x].type}).`);
    }
    return this._claimMeld(q, resp, c);
  }

  _claimMeld(q, a, c) {
    const s = this.state;
    const tile = s.discards[c.from].pop();
    if (!tile || tile.id !== c.tile.id) throw new Error('internal: claimed tile is not the last discard');
    let need;
    if (a.type === 'chow') {
      need = a.kinds.filter((k, i) => !(k === tile.kind && a.kinds.indexOf(k) === i));
    } else need = Array(a.type === 'kong' ? 3 : 2).fill(tile.kind);
    const used = [];
    for (const k of need) {
      const t = s.hands[q].find((x) => x.kind === k && !used.includes(x));
      used.push(t);
    }
    s.hands[q] = s.hands[q].filter((x) => !used.includes(x));
    const tiles = [...used, tile].sort((x, y) => x.kind.localeCompare(y.kind));
    s.melds[q].push({ type: a.type, kinds: tiles.map((x) => x.kind).sort((x, y) => (x[1] || 0) - (y[1] || 0)), tiles: tiles.map((x) => x.id),
      concealed: false, claimedFrom: this.seatOf(c.from), claimedFromPlayer: c.from, claimedTileId: tile.id });
    s.callsMade = true;
    s.lastDiscard = null;
    const what = a.type === 'chow' ? `the chow ${kindsName(a.kinds)}` : a.type === 'pung' ? `a pung of ${nameOf(tile.kind)}` : `a kong of ${nameOf(tile.kind)}`;
    const extra = a.type === 'chow' ? ' (only the next player may chow)'
      : a.type === 'kong' ? '. They draw a replacement tile from the back of the wall' : '';
    this._emit('claim', { player: q, from: c.from, claim: a.type, kinds: s.melds[q].at(-1).kinds, tileId: tile.id },
      `${this.name(q)} claimed ${this.name(c.from)}'s ${nameOf(tile.kind)} to make ${what}${extra}. The set is laid face up.`);
    s.turn = q;
    s.drawn = null;
    s.turnInfo = { drew: false, replacement: null, kongChain: 0, lastTile: false };
    if (a.type === 'kong') return this._draw(q, 'kong');
    s.phase = 'turn';
  }

  _completeAddKong(p, mi, tileId) {
    const s = this.state;
    const t = s.hands[p].find((x) => x.id === tileId);
    s.hands[p] = s.hands[p].filter((x) => x !== t);
    const m = s.melds[p][mi];
    m.type = 'kong'; m.kinds = [...m.kinds, t.kind]; m.tiles = [...m.tiles, t.id];
    s.callsMade = true;
    this._emit('kong', { player: p, kind: t.kind, concealed: false, addToPung: true },
      `${this.name(p)} completes the kong of ${nameOf(t.kind)} and draws a replacement tile from the back of the wall.`);
    return this._draw(p, 'kong');
  }

  // ------------------------------------------------------------------ hand end
  _win(p, { selfDrawn, from = null, tile = null, robbing = false, bonusWin = false, claim = null }) {
    const s = this.state;
    let inp;
    if (bonusWin) {
      inp = { ...this._winInput(p, { winTile: null, selfDrawn: true }), bonusWin: true };
    } else if (selfDrawn) {
      inp = this._winInput(p, { winTile: s.drawn.kind, selfDrawn: true, extra: this._selfFlags(p) });
    } else {
      // restore claim for flag computation
      s.claim = claim;
      const flags = this._discardFlags(p);
      s.claim = null;
      inp = this._winInput(p, { winTile: tile.kind, selfDrawn: false, extra: flags });
      // move the winning tile into the winner's hand
      let t;
      if (robbing) {
        t = s.hands[from].find((x) => x.id === tile.id);
        s.hands[from] = s.hands[from].filter((x) => x !== t);
      } else {
        t = s.discards[from].pop();
      }
      s.hands[p].push(t);
    }
    const score = scoreHand(inp, this.rules);
    let deltas = [0, 0, 0, 0];
    if (this.rules.settle) {
      // ruleset hook (e.g. Riichi: dealer pays double on tsumo, honba, riichi sticks)
      deltas = this.rules.settle({ game: this, winner: p, from, selfDrawn, score });
    } else {
      for (let q = 0; q < 4; q++) {
        if (q === p) continue;
        const amt = selfDrawn ? score.payments.fromEach : q === from ? score.payments.fromDiscarder : score.payments.fromEach;
        deltas[q] -= amt; deltas[p] += amt;
      }
    }
    for (let q = 0; q < 4; q++) s.scores[q] += deltas[q];
    const how = bonusWin ? 'by collecting all eight flowers and seasons'
      : selfDrawn ? 'by drawing the winning tile themselves (self-drawn, 自摸)'
        : robbing ? `by robbing ${this.name(from)}'s kong (搶槓)` : `on ${this.name(from)}'s discard of ${tileName(tile)}`;
    const result = {
      type: 'win', winner: p, from, selfDrawn, robbing, bonusWin, winTile: tile ? tile.kind : (s.drawn?.kind ?? null),
      score, deltas, scores: [...s.scores], hands: s.hands.map((h) => sortTiles(h).map((t) => t.kind)),
      melds: clone(s.melds), bonus: s.bonus.map((b) => b.map((t) => t.kind)),
      text: `${this.name(p)} wins ${how}! ${score.summary}`,
    };
    this._emit('win', { player: p, from, selfDrawn, faan: score.faan, deltas }, result.text);
    this._endHand(result);
  }

  _exhaustiveDraw() {
    const s = this.state;
    const result = { type: 'draw', deltas: [0, 0, 0, 0], scores: [...s.scores], hands: s.hands.map((h) => sortTiles(h).map((t) => t.kind)),
      melds: clone(s.melds), bonus: s.bonus.map((b) => b.map((t) => t.kind)),
      text: 'The wall has run out and nobody has won: this hand is a draw (流局). Nobody pays anything.' };
    this._emit('exhaustiveDraw', {}, result.text);
    this._endHand(result);
  }

  _endHand(result) {
    const s = this.state;
    s.drawn = null; s.claim = null; s.turnInfo = null;
    const nd = this.rules.nextDealer({ dealer: s.dealer, roundWind: s.roundWind, startDealer: s.startDealer, handNumber: s.handNumber }, result);
    result.next = nd;
    result.handNumber = s.handNumber;
    s.result = result;
    s.history.push({ handNumber: s.handNumber, dealer: s.dealer, roundWind: s.roundWind, type: result.type, winner: result.winner ?? null,
      from: result.from ?? null, faan: result.score?.faan ?? null, deltas: result.deltas });
    s.phase = 'handEnd';
    let txt;
    if (nd.gameOver) txt = 'That was the last hand of the game.';
    else if (nd.dealerStays) txt = `${s.players[s.dealer].name} stays as dealer (East) for the next hand${result.type === 'draw' ? ' because the hand was drawn' : ' because the dealer won'}.`;
    else txt = `The dealer passes to ${s.players[nd.dealer].name}, who becomes East.${nd.roundWind !== s.roundWind ? ` The prevailing wind is now ${nameOf(nd.roundWind)}.` : ''}`;
    this._emit('handEnd', { result: result.type, scores: [...s.scores] }, txt);
  }

  _next() {
    const s = this.state;
    const nd = s.result.next;
    if (nd.gameOver) {
      s.phase = 'gameEnd';
      const order = [0, 1, 2, 3].sort((a, b) => s.scores[b] - s.scores[a]);
      s.final = { scores: [...s.scores], ranking: order };
      this._emit('gameEnd', { scores: [...s.scores], ranking: order },
        `The game is over. ${order.map((p, i) => `${i + 1}. ${s.players[p].name}: ${s.scores[p]}`).join(', ')}.`);
      return;
    }
    if (nd.dealerStays) s.dealerRepeats++; else s.dealerRepeats = 0;
    s.dealer = nd.dealer;
    s.roundWind = nd.roundWind;
    this._startHand();
  }

  // ------------------------------------------------------------------ view
  view(p) {
    const s = this.state;
    const reveal = s.phase === 'handEnd' || s.phase === 'gameEnd';
    const c = s.claim;
    return {
      me: p, phase: s.phase, turn: s.turn, dealer: s.dealer, roundWind: s.roundWind, handNumber: s.handNumber,
      seat: this.seatOf(p), seatWind: this.seatWindOf(p), minFaan: this.options.minFaan, rulesId: this.rules.id,
      hand: clone(sortTiles(s.hands[p])),
      drawn: s.phase === 'turn' && s.turn === p && s.drawn ? { ...s.drawn } : null,
      players: s.players.map((pl, q) => ({
        name: pl.name, kind: pl.kind, seat: this.seatOf(q), seatWind: this.seatWindOf(q), isDealer: q === s.dealer,
        score: s.scores[q], melds: clone(s.melds[q]), bonus: clone(s.bonus[q]), discards: clone(s.discards[q]),
        handCount: s.hands[q].length,
      })),
      scores: [...s.scores],
      wallCount: this.liveCount(),
      lastDiscard: clone(s.lastDiscard),
      claim: c ? { type: c.type, tile: { ...c.tile }, from: c.from, mustRespond: !!c.options[p] && !c.responses[p] } : null,
      result: reveal ? clone(s.result) : null,
      final: s.phase === 'gameEnd' ? clone(s.final) : null,
    };
  }
}

/** Turn a preset wall (kinds or tiles, full set) into tile objects with stable ids, validating counts. */
function buildPresetWall(preset, fullSet) {
  if (preset.length !== fullSet.length) throw new Error(`presetWall must have ${fullSet.length} tiles, got ${preset.length}`);
  const pool = new Map();
  for (const t of fullSet) (pool.get(t.kind) || pool.set(t.kind, []).get(t.kind)).push(t);
  const used = new Set();
  return preset.map((x) => {
    const kind = typeof x === 'string' ? x : x.kind;
    const free = pool.get(kind);
    if (!free) throw new Error(`presetWall: unknown tile kind ${kind}`);
    let t = typeof x === 'object' && x.id !== undefined ? free.find((y) => y.id === x.id && !used.has(y.id)) : null;
    t = t || free.find((y) => !used.has(y.id));
    if (!t) throw new Error(`presetWall: too many ${kind}`);
    used.add(t.id);
    return { ...t };
  });
}

function sameAction(legal, a) {
  if (!a || legal.type !== a.type) return false;
  if (a.type === 'discard') return legal.tileId === a.tileId;
  if (a.type === 'kong' && legal.kind !== undefined) return a.kind === legal.kind || (a.tileIds && a.tileIds.length && legal.tileIds.includes(a.tileIds[0]) && !a.kind);
  if (a.type === 'chow') return !!a.kinds && [...a.kinds].sort().join() === [...legal.kinds].sort().join();
  if (legal.match) return legal.match(a); // extra ruleset actions may define their own matching
  return true;
}

const IRREGULAR = { has: 'have', is: 'are', passes: 'pass', was: 'were' };
/** Rewrite third-person text about player `nm` ("Will (East) discards ...") as second person ("You discard ..."). */
export function youify(text, nm) {
  if (!text.includes(nm)) return text;
  let t = text.replace(new RegExp(`(^|[.!?]\\s+)${escRe(nm)} (\\w+)`, 'g'), (m, pre, verb) => `${pre}You ${IRREGULAR[verb] || (/[^s]s$/.test(verb) ? verb.slice(0, -1) : verb)}`);
  t = t.split(`${nm}'s`).join('your').split(nm).join('you');
  return t;
}
const escRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function textForEvent(e, p) {
  const { secret, ...pub } = e;
  if (secret && secret.player === p) return { ...pub, ...secret, text: secret.text, player: e.player };
  return pub;
}
