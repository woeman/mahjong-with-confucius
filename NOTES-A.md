# NOTES-A: rules & scoring engine (agent A)

## Done
- `src/engine/hand.js`: count arrays, every decomposition (memoised), `isWinningHand`, `waits`, `shanten` (standard +
  thirteen orphans + optional seven pairs; memoised per suit, about 1 µs per call), and the AI helpers
  `ukeire`, `discardOptions` and `bestPartialSplit`.
- `src/engine/rules/hk.js`: `HK_RULES` (all HK specifics as data and hooks), `HK_SCORING_ITEMS` (33 items, each with
  `id, name, zh, faan, limit, group, definition, explain, example, exampleInput`; every example is tested to score its own item),
  `HK_DEFAULT_OPTIONS`, `POINTS_TABLES`, and `HK_RULES.withOptions(o)`.
- `src/engine/scoring.js`: `scoreHand` (per CONTRACT, picks the best decomposition) and `analyseHand` (reasons,
  closest split, waits, near misses).
- `src/engine/game.js`: the full state machine per CONTRACT, plus `winCheck`/`whyCannotWin`, `eventsFor(p)`,
  `options.presetWall` (requested by C/lead) and Riichi hooks.
- `src/engine/index.js`: re-exports everything.
- Docs: `docs/RULES-HK.md` (rules, the scoring table with sources, decisions) and `docs/ENGINE.md` (API, state and view shape, ruleset interface, Riichi plan).
- Tests: `tests/engine/*.test.js`, 97 tests, all passing (about 24 s). Over 2,000 random-play hands and about
  500 greedy-play hands check every invariant at every step.

## Key decisions (sources in docs/RULES-HK.md)
- Faan values follow Wikipedia's HK table, cross-checked with HK01 and Sing Tao. 清一色 7, 混一色 3, 對對糊 3, 小三元 5 (includes the dragon pungs),
  大三元 8, 小四喜 6. Limit hands are 10 or 13. Only the highest limit hand scores, with nothing else added.
- Default **minFaan 3**. Default **maxFaan 10** (13 and 8 are options). **Half-spicy** table. **Discarder pays all**
  (`payment: 'halfShared'` is an option). On a self-drawn win each opponent pays half the table amount.
- Dealer stays after a dealer win **and after a draw** (`dealerRepeatOnDraw`). Game length `'east'` (default) or `'full'`.
- Seven pairs is **off** by default (not classic HKOS); `sevenPairs: true` enables it at 4 faan.
- All 8 flowers is an instant limit win (option). A flower-replacement win scores 槓上開花. Flower faan count toward the minimum.
- Head bump for multiple winners. Robbing an add-to-pung kong is allowed; a concealed kong cannot be robbed.
  Only wins may be claimed on the last discard. No dead wall (`deadWall: 0`).

## Things other agents must know
- **Players vs seats:** players are fixed 0–3. Seats rotate: `seat = (p − dealer + 4) % 4`. `view(p).seat` /
  `seatWind` / `players[q].seat` give them. Meld `claimedFrom` is a **seat** (per CONTRACT); `claimedFromPlayer` is the player index.
- **UI:** use `game.eventsFor(p)` (not raw `game.events`) for the human's log. It removes other players' secrets
  and gives "You draw …" texts. Raw events hold hidden tile info in `event.secret`.
- In the claim phase every eligible player must answer, either with a claim or `{type:'pass'}`. The UI must send a pass for the human.
  `view(p).claim.mustRespond` tells you when.
- Discard actions carry `kind` as well as `tileId`. Own-turn kong actions carry `kind`, `tileIds` and `addToPung`.
- **Concealed kongs are visible** to everyone in `view()` (they still score as concealed).
- `scoreHand(...).valid` is about the shape only. Check `meetsMinimum` for whether the win is legal at that table.
- Scores start at 0 (net) unless `startingScore` is set. A self-drawn 0-faan win gives fractional payments (0.5 each).
- For the AI: `discardOptions(handKinds, melds, rules, visibleKinds)` and `ukeire(...)` are cheap; `shanten` takes counts or kinds.
- `HK_RULES.scoringItems` lists only the active items (seven pairs hidden unless enabled); `HK_RULES.allScoringItems` lists every item.
- **Test command:** Node 22 `node --test tests/` fails (a directory argument is not supported). Use plain `node --test`
  (package.json now does this).

## Known gaps
- Not implemented: liability/包 penalties (12-tile, big-three-dragons, kong-discard), the 7-flower 花糊/七搶一 variant,
  the "missed tile" rule (no re-claiming a tile you passed before your next draw), and robbing a concealed kong with thirteen orphans.
- Flower replacement at the deal finishes one player at a time, instead of restarting from East after each flower.
- No change to CONTRACT.md was needed. Everything new is an addition, documented in docs/ENGINE.md.

## Sources
Wikipedia (HK scoring rules; Mahjong); Sloperama FAQ 17; Tabletopia Old Hong Kong Mahjong rules; HK01 計番 guide;
星島頭條 麻雀番數; Mahjong 4 Friends HKOS guide; Sparrow's Nest HK League rules; MahjongTime HK rules. Links are in docs/RULES-HK.md.
