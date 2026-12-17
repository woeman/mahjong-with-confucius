// Bot-vs-bot simulation helper for the AI tests and for measuring strength.
import { createGame } from '../../src/engine/index.js';
import { createAI } from '../../src/ai/index.js';

/**
 * Play games until `hands` hands have been played. levels: 4 level names (by player index; the table is
 * rotated every game so each level sits in each seat). Returns per-level stats.
 */
export function simulate({ levels, hands = 100, seed = 1, minFaan, maxHandsPerGame = 16, checkLegal = true } = {}) {
  const stats = {};
  const st = (lv) => (stats[lv] ||= { seats: 0, wins: 0, dealIns: 0, selfDraws: 0, points: 0, faan: 0, decisions: 0, ms: 0, maxMs: 0, hands: 0 });
  let played = 0, draws = 0, games = 0;
  while (played < hands) {
    const rot = games % 4;
    const lv = [0, 1, 2, 3].map((p) => levels[(p + rot) % 4]);
    const options = { length: 'east', maxHands: maxHandsPerGame };
    if (minFaan !== undefined) options.minFaan = minFaan;
    const game = createGame({ seed: seed * 7919 + games, options });
    const bots = lv.map((l, p) => createAI(l, { seed: seed * 31 + games * 4 + p }));
    games++;
    let steps = 0;
    while (game.state.phase !== 'gameEnd' && played < hands) {
      if (++steps > 100000) throw new Error('game stuck');
      if (game.state.phase === 'handEnd') {
        const r = game.state.result;
        played++;
        for (let p = 0; p < 4; p++) { st(lv[p]).seats++; st(lv[p]).points += r.deltas[p]; }
        if (r.type === 'win') {
          const w = st(lv[r.winner]); w.wins++; w.faan += r.score.faan;
          if (r.selfDrawn) w.selfDraws++; else if (r.from != null) st(lv[r.from]).dealIns++;
        } else draws++;
        game.act(0, { type: 'next' });
        continue;
      }
      let acted = false;
      for (let p = 0; p < 4; p++) {
        const legal = game.legalActions(p);
        if (!legal.length) continue;
        const view = game.view(p);
        const t0 = performance.now();
        const a = bots[p].chooseAction(view, legal, game.rules);
        const dt = performance.now() - t0;
        const s = st(lv[p]); s.decisions++; s.ms += dt; if (dt > s.maxMs) s.maxMs = dt;
        if (checkLegal && !legal.includes(a)) throw new Error(`${lv[p]} bot returned a non-legal action ${JSON.stringify(a)}`);
        game.act(p, a);
        acted = true;
        break;
      }
      if (!acted) throw new Error(`nobody can act in phase ${game.state.phase}`);
    }
  }
  for (const s of Object.values(stats)) {
    s.winRate = s.wins / s.seats; s.dealInRate = s.dealIns / s.seats; s.avgPoints = s.points / s.seats;
    s.avgMs = s.ms / Math.max(1, s.decisions); s.avgFaan = s.wins ? s.faan / s.wins : 0;
  }
  return { stats, hands: played, draws, games };
}

export function fmtStats(r) {
  return Object.entries(r.stats).map(([lv, s]) => `${lv.padEnd(6)} seats ${s.seats} win ${(s.winRate * 100).toFixed(1)}% dealIn ${(s.dealInRate * 100).toFixed(1)}% `
    + `avgPts ${s.avgPoints.toFixed(2)} avgFaan ${s.avgFaan.toFixed(2)} ms ${s.avgMs.toFixed(3)} max ${s.maxMs.toFixed(1)}`).join('\n')
    + `\nhands ${r.hands} draws ${r.draws} (${(r.draws / r.hands * 100).toFixed(0)}%) games ${r.games}`;
}
