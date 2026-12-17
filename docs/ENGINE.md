# Engine design (`src/engine/`)

Plain ES modules with no dependencies. They run in the browser and in Node 22. Import everything from `src/engine/index.js`.

| File | Role | Rule-specific? |
|---|---|---|
| `tiles.js` | tile kinds, names, tile set, PRNG, `parseKinds` (lead) | no |
| `hand.js` | count arrays, decomposition, `isWinningHand`, `waits`, `shanten`, `ukeire`, `discardOptions` | no; special shapes are chosen by the ruleset |
| `scoring.js` | `scoreHand`, `analyseHand`; a generic item-based scorer | no; items come from the ruleset |
| `game.js` | state machine | no; every rule decision goes through the ruleset |
| `rules/hk.js` | `HK_RULES`: Hong Kong Old Style | yes |

## Hand analysis (`hand.js`)

- `toCounts(kinds|tiles)` returns a 34-length count array in `PLAY_KINDS` order (bonus kinds are ignored). `fromCounts`, `KIND_INDEX`, `INDEX_KIND`.
- `decompose(concealedKinds, { melds, rules })` returns **all** splits. Each split is
  `{ shape: 'standard', melds: [4 sets], pair, exposedCount }`, `{ shape: 'thirteenOrphans', pair }` or
  `{ shape: 'sevenPairs', pairs }`. Sets taken from the concealed part have `fromHand: true, concealed: true`.
- `isWinningHand(concealedKinds, melds, rules)` checks the shape only (it ignores faan). The concealed tiles must number 14 − 3 × (declared melds).
- `waits(concealed13, melds, rules)` returns the kinds that complete the hand. Kinds whose 4 copies are all in your own hand or melds are left out.
- `shanten(concealedKinds, melds, rules)`: −1 means complete, 0 means ready. It takes the minimum over the
  standard shape and the ruleset's special shapes (Thirteen Orphans; Seven Pairs only if enabled). Each suit is
  memoised separately, so a call costs about 1 µs once the cache is warm.
- AI helpers: `ukeire(concealed13, melds, rules, visible?)` returns `{ shanten, tiles: [{kind,left}], total }`.
  `discardOptions(concealed14, melds, rules, visible?)` gives, for each distinct discard, the shanten and acceptance afterwards, best first.
  `bestPartialSplit(kinds, melds)` returns the closest split (sets, pair, partial sets, loose tiles), used in explanations.

## Scoring (`scoring.js`)

`scoreHand(input, rules = HK_RULES)` takes this input:

```js
{ concealed: kinds | '123m ...' /* includes the winning tile */, melds: [{ type, kinds, concealed }],
  winTile, bonus: kinds, selfDrawn, seat, seatWind, roundWind,
  lastTile, kongReplacement, kongOnKong, flowerReplacement, robbingKong, heavenly, earthly, bonusWin }
```

It returns:

```js
{ valid, reason?, faan, rawFaan, limit, items: [{ id, name, zh, faan, limit, explain, note? }], alsoQualifies,
  decomposition, decompositionText, basePoints, payments: { fromDiscarder, fromEach, total },
  selfDrawn, meetsMinimum, minFaan, summary }
```

- `valid` means the shape is complete. Check `meetsMinimum` for whether the win is legal at this table.
- `payments.fromEach` is what each non-discarding loser pays. On a self-drawn win that is all three opponents.
- `winTile` defaults to the last concealed kind. Bonus kinds found in `concealed` are moved to `bonus`.

`analyseHand(input, rules)` backs the scoring-helper screen. It returns `{ valid, reason?, score?, faan, items,
nearMisses: [string], closestSplit?, shanten?, waits? }`. Example reasons: "You have 13 tiles; a winning hand
needs 14 (plus 1 per kong). With one more tile this hand could win — it is waiting for …" and "These tiles can't
be split into 4 sets and a pair — the closest split is …".

## Game (`game.js`)

`createGame({ rules, seed, players, options })`. Options are the ruleset options (see `HK_DEFAULT_OPTIONS`:
`minFaan`, `maxFaan`, `length`, `payment`, `pointsTable`, `sevenPairs`, `eightFlowersWin`, `dealerRepeatOnDraw`,
`deadWall`, `startingScore`, `maxHands`, …) plus:

- `presetWall`: an array of 144 kinds (or tiles), in deal/draw order, used for the **first hand only**. The deal
  takes tiles from the front: 13 rounds of one tile each in turn order, dealer first, then the dealer's 14th.
  Later draws also come from the front. Replacement draws come from the **end** of the array. Used by the
  scripted first lesson.

**Players and seats.** Players are fixed indices 0–3 for the whole game. Seats rotate with the dealer:
`seat = (p − dealer + 4) % 4`, so seat 0 is East. Use `game.seatOf(p)`, `game.seatWindOf(p)` and `game.playerAtSeat(seat)`.
Player *p+1* plays after player *p*.

**`game.state`** holds the full truth, for the training view. Its fields: `players, scores, dealer, startDealer, roundWind, handNumber, dealerRepeats,
phase, wall` (live wall: front = next draw, end = next replacement), `deadWall, hands[p]` (tiles), `melds[p]`,
`bonus[p], discards[p]` (claimed tiles are removed from the pond), `turn, drawn, turnInfo { drew, replacement:
null|'kong'|'flower', kongChain, lastTile }, lastDiscard { tile, from }, claim { type: 'discard'|'robKong', tile,
from, options, responses, eligible }, discardCount, callsMade, result, history, final`.

A meld is `{ type, kinds, tiles: [ids], concealed, claimedFrom: seat, claimedFromPlayer, claimedTileId }`.

**`game.view(p)`** hides everything p should not see: `{ me, phase, turn, dealer, roundWind, handNumber, seat, seatWind,
minFaan, hand, drawn, players: [{ name, kind, seat, seatWind, isDealer, score, melds, bonus, discards, handCount }],
scores, wallCount, lastDiscard, claim: { type, tile, from, mustRespond }, result, final }`. `result` is shown only in
`handEnd`/`gameEnd`, and then it includes every hand. **Concealed kongs are shown to everyone**, as at many family tables.

**`game.legalActions(p)`** returns fully specified actions:

- `turn`: `{type:'discard', tileId, kind}` for each tile, `{type:'win'}`, and
  `{type:'kong', kind, tileIds, addToPung?}`. Kongs and self-drawn wins are offered only right after a draw.
- `claim`: `{type:'win'}`, `{type:'pung'}`, `{type:'kong'}`, `{type:'chow', kinds}` (one per possible run), and `{type:'pass'}`.
  The engine waits for **every** eligible player before it resolves the claim. If nobody is eligible there is no claim phase.
- `handEnd`: `{type:'next'}` for every player.

**`game.act(p, action)`** returns the new events and throws if the action is illegal. Matching is by `type` plus `tileId`,
`kind` or `kinds`. Drawing, flowers, replacements and exhaustive draws happen automatically.

**Events** (`game.events`, `game.on(fn)` returns an unsubscribe function): `{ seq, type, player?, ...data, text, secret? }`. Types: `deal, hand,
flower, replacement, draw, discard, claimIntent, claim, claimLost, headBump, addKongDeclared, kong, win,
exhaustiveDraw, handEnd, gameEnd`. `text` is written in the third person, with names and winds, and is safe for
everyone. Hidden details (which tile was drawn, the dealt hand) sit in `secret: { player, kind, tileId, text }`.
**Use `game.eventsFor(p)`** to get events as player p may see them: secrets are removed, and p's own secrets are
merged in with second-person text ("You draw 5 Dots (五筒)."). `on(fn)` subscribers receive the raw events.

**`game.winCheck(p)`** returns `{ complete, canWin, score?, reason? }`. **`game.whyCannotWin(p)`** returns `null` or a reason
such as "Your hand is complete, but it is only worth 1 faan (All chows 1). This table needs at least 3 faan…".

Other helpers: `game.tileCount()` (always 144), `game.liveCount()`, `game.textFor(event, p)`.

## Ruleset interface

The core reads these fields and methods from the ruleset. `HK_RULES` implements all of them.

| Member | Used by | HK value |
|---|---|---|
| `id, name, options, withOptions(o)` | game | |
| `tileSet()` | game | 144 tiles |
| `handSize` | game | 13 |
| `isBonusTile(kind)` | game | flowers/seasons |
| `deadWall` | game | 0 |
| `specialShapes()` returns shape ids | hand, scoring | `['thirteenOrphans']` (+ `'sevenPairs'`) |
| `claims { chow: 'previous'|'any'|false, pung, kong, robKong, claimOnLastDiscard }` | game | |
| `claimPriority { win, kong, pung, chow }` | game | 3/2/2/1 |
| `multipleWin` | documentation; game implements `'headBump'` | `'headBump'` |
| `scoringItems [{ id, faan, limit, excludes, detect(ctx), faanOf? … }]` | scoring | see RULES-HK |
| `totalFaan(items)` returns `{ raw, faan, limit }` | scoring | cap at `maxFaan` |
| `basePoints(faan)`, `payments(faan, { selfDrawn })`, `paymentText` | scoring | half-spicy table |
| `bonusInstantWin(bonusKinds)` | game, scoring | all 8 bonus tiles |
| `nextDealer(state, result)` returns `{ dealer, roundWind, dealerStays, gameOver }` | game | |
| optional `scoreHand(input)` | scoring delegates the whole scoring to it | — |
| optional `settle({ game, winner, from, selfDrawn, score })` returns deltas[4] | game | — |
| optional `canClaimWin(game, p, kind)` | game (veto a discard win) | — |
| optional `extraTurnActions(game, p)` / `applyAction(game, p, action)` | game | — |

### What a Riichi ruleset would add

- `tileSet()` with 136 tiles (and optionally red fives as flagged tiles); `isBonusTile` returning false.
- A **dead wall of 14** (`deadWall: 14`), plus a hook to reveal **dora indicators** (new: `onDeal(game)` / `onKong(game)`
  to flip indicators; dora would be stored in `state.ruleState`).
- **Riichi declaration** as an action: `extraTurnActions` offers `{type:'riichi', tileId}` and `applyAction` handles it
  (stick payment, locking the hand). Already hooked.
- **Furiten**: `canClaimWin` checks your own discards and missed tiles. Already hooked.
- **Fu + han scoring**: a full `scoreHand` override. Its decomposition needs the wait type (ryanmen/kanchan/penchan/tanki),
  so the generic scorer's placement loop (which tries every meld the winning tile could complete) would be reused
  and extended with wait detection.
- **Payments**: a `settle` hook for the dealer's ×1.5, tsumo split, honba and riichi sticks. Already hooked.
- **Multiple ron** (double/triple ron, or atamahane): `multipleWin: 'all'` would need a small change in
  `_claimResponse` (score each winner). **Abortive draws** (four winds, four riichi, nine terminals) and **noten
  payments** would need `onExhaustiveDraw` / `extraTurnActions` hooks. **Kuikae** (swap-call ban) would need a
  `canDiscardAfterCall` hook.
- Dealer rotation (renchan on a dealer tenpai draw) already fits `nextDealer(state, result)` if `result` gains tenpai info.

Nothing in `hand.js` or `game.js` knows about flowers, faan or HK tables except through the members above.
