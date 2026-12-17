# NOTES-B — AI opponents and hints

Written by agent B (stopped part-way by a usage limit) and finished by the lead.

- `src/ai/index.js`: `createAI(level)`, `hint`, `explainAction`, `sameAction`. `bot.lastReasons` / `lastExplanation`
  give the "why?" text for a bot's last move.
- `src/ai/analysis.js`: hand evaluation (shanten, useful tiles, plans: free / mixed one suit / pure one suit / all pungs,
  faan estimate against the table minimum), danger estimates (genbutsu, suji, visible copies, flush signals).
  `TUNE` holds the weights.
- `src/ai/policy.js`: per-level decisions. `src/ai/explain.js`: beginner-English reasons.

## Levels
- **easy**: beginner habits: throws lonely honours first with some randomness, claims most pungs, rarely chows, no defence.
- **normal**: efficiency first (fewest tiles from ready, then most useful tiles), plans for the minimum faan, light defence.
- **hard**: same plus full defence (folds when far from ready and an opponent looks close), tighter claiming.

## Lead's fix
Agent B's first version valued "plans" (one-suit hands) so highly that hard bots threw away useful tiles
(41% of discards moved away from ready) and 85% of hard-vs-hard hands ended in a draw. The value is now
efficiency-first (`evalValue`): steps from ready dominate, useful tiles break ties, a faan shortfall costs ~0.9 steps.

## Measured (150 hands each, `tests/ai/sim.js`, default 3 faan minimum)
| Table | Win rate | Deal-in rate | Avg points/hand |
|---|---|---|---|
| hard vs 3 easy | 27% vs 10% | 3% vs 8% | +2.9 vs −1.0 |
| normal vs 3 easy | 35% vs 10% | 7% vs 6% | +3.8 vs −1.3 |
| hard vs 3 normal | 21% vs 16% | 1% vs 2% | +1.3 vs −0.4 |
Average decision time under 1 ms. Draw rate 35–45% at a 3-faan table (lower at 0/1 faan).

## Known weaknesses
- Hard is quite defensive, so hard tables draw often; normal is the more "exciting" opponent.
- No reading of discard timing (tsumogiri vs hand tile is not tracked by the engine).
