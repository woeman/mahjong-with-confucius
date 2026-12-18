// Master Kong's after-hand review: the best move is never flagged, a clearly worse one usually is,
// and passing up a win always is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../../src/engine/index.js';
import { reviewMove, hint } from '../../src/ai/index.js';

test('reviewMove flags weak choices and never the recommended one', () => {
  let flaggedWorst = 0, checked = 0, missedWins = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const g = E.createGame({ rules: E.HK_RULES, seed, players: [0, 1, 2, 3].map((i) => ({ name: `p${i}`, kind: 'ai' })), options: { minFaan: 1 } });
    for (let n = 0; n < 300 && !['handEnd', 'gameEnd'].includes(g.state.phase); n++) {
      const q = [0, 1, 2, 3].find((i) => g.legalActions(i).length);
      if (q == null) break;
      const legal = g.legalActions(q), v = g.view(q);
      const best = hint(v, legal, E.HK_RULES).action;
      assert.equal(reviewMove(v, legal, best, E.HK_RULES), null, 'the recommended move is never criticised');
      if (legal.some((a) => a.type === 'win')) {
        const other = legal.find((a) => a.type !== 'win');
        if (other) { assert.equal(reviewMove(v, legal, other, E.HK_RULES)?.missedWin, true); missedWins++; }
      } else if (v.phase === 'turn' && legal.filter((a) => a.type === 'discard').length > 3) {
        checked++;
        const worst = legal.filter((a) => a.type === 'discard').map((a) => ({ a, r: reviewMove(v, legal, a, E.HK_RULES) }))
          .sort((x, y) => (y.r?.gap || 0) - (x.r?.gap || 0))[0];
        if (worst.r) { flaggedWorst++; assert.ok(worst.r.best && worst.r.gap > 0); }
      }
      g.act(q, best);
    }
  }
  assert.ok(checked > 10 && flaggedWorst / checked > 0.5, `worst discard flagged ${flaggedWorst}/${checked}`);
});
