# Mahjong app — shared contract (read this first)

Zero-dependency, no-build web app: plain ES modules in `src/`, served as static files, PWA with a
service worker. Tests use Node's built-in runner (`node --test`). Node 22. No frameworks.
Every module must run in both the browser and Node (no DOM access outside `src/ui/` and `src/learn/ui*`).

## Folders and ownership

| Path | Owner | What |
|---|---|---|
| `src/engine/tiles.js` | lead (done) | Tile kinds, Chinese text, meanings, tile set, PRNG, `parseKinds` |
| `src/engine/**` | agent A (rules) | Hand decomposition, rulesets, scoring, game state machine |
| `tests/engine/**` | agent A | Engine tests |
| `src/ai/**`, `tests/ai/**` | agent B (AI) | Opponents, hint engine, explanations of AI choices |
| `src/learn/**`, `tests/learn/**` | agent C (lessons) | Lesson content, teacher script, practice puzzles, glossary |
| `src/ui/**`, `index.html`, `styles/**`, `assets/**`, `sw.js`, `manifest.webmanifest` | agent D (UI) | Screens, SVG tiles, art placeholders, PWA, profile/rank UI |
| `src/profile/**`, `tests/profile/**` | agent D | Profile storage + dan/kyu rank ladder logic |

Don't edit another owner's files. If you need something from another area, write it into
`NOTES-<yourletter>.md` at repo root ("Requests for A: ...") and code against this contract.

## Tile kinds (from `src/engine/tiles.js`)

- Suited: `m1..m9` Characters 萬, `p1..p9` Dots 筒, `s1..s9` Bamboo 索
- Winds: `wE wS wW wN` (東 南 西 北). Dragons: `dR dG dW` (中 發 白)
- Bonus: flowers `f1..f4` (梅 蘭 菊 竹), seasons `n1..n4` (春 夏 秋 冬). Bonus #k belongs to seat k-1 (East=0).
- Physical tile: `{ id: 0..143, kind }`. Seats are 0..3 = East, South, West, North **for the current hand**
  (seat winds rotate as the dealer changes; the game tracks which player sits in which seat).
- `parseKinds("123m 456p EE RRR Wh")` → kinds. `describe(kind)` → names, Chinese, meanings.

## Melds

```js
// A meld as stored in a player's exposed area or produced by decomposition:
{ type: 'chow' | 'pung' | 'kong' | 'pair', kinds: ['m1','m2','m3'], tiles?: [tileIds], concealed: boolean,
  claimedFrom?: seat, claimedTileId?: id }   // kong: 4 kinds; concealed kong has concealed:true
```

## Engine public API (agent A implements in `src/engine/index.js`)

```js
import { createGame, HK_RULES, decompose, isWinningHand, scoreHand, shanten, waits } from './src/engine/index.js';

// Hand analysis (pure, kinds-based, ruleset-aware where needed)
decompose(concealedKinds, { melds })   // -> array of all ways to split into 4 melds + pair (or special hands)
isWinningHand(concealedKinds, melds, rules)  // concealedKinds includes the winning tile -> boolean
waits(concealedKinds13, melds, rules)  // -> kinds that would complete the hand
shanten(concealedKinds, melds)         // -> number of tiles away from ready (-1 = complete, 0 = ready/tenpai)

// Scoring
scoreHand({ concealed: kinds, melds, winTile: kind, bonus: kinds,
            selfDrawn, seatWind: 'wE', roundWind: 'wE', seat: 0..3,
            lastTile, kongReplacement, robbingKong, heavenly, earthly, ... }, rules)
// -> { valid: boolean, reason?, faan, limit: boolean, items: [{ id, name, zh, faan, explain }],
//      decomposition, basePoints, payments: { fromDiscarder, fromEach } , summary: string }
// Every scoring item has a plain-English `explain` for beginners.

// Game state machine
const game = createGame({ rules: HK_RULES, seed, players: [{ name, kind: 'human' | 'ai' }...4],
                          options: { minFaan, length: 'east' | 'full' } });
game.state            // full truth (for training view / debugging)
game.view(playerIdx)  // what that player may see: own hand, all discards, all exposed melds, bonus tiles,
                      // counts of others' hidden tiles, wall count, round/seat winds, scores, phase
game.legalActions(playerIdx) // -> array of actions this player may take right now (empty if none)
game.act(playerIdx, action)  // -> returns new events; throws on illegal action
game.events           // append-only log; each event: { seq, type, player, ...data, text }
                      // `text` = plain-English explanation ("West claimed your 5 Dots to make a pung")
game.on(fn)           // subscribe to events
```

Actions:
```js
{ type: 'discard', tileId }
{ type: 'kong', kind, tileIds }        // concealed kong, or add-to-pung ("small exposed kong") on own turn
{ type: 'win' }                        // self-drawn (on own turn) or on a discard (in claim phase)
{ type: 'pung' } | { type: 'kong' }    // claim last discard
{ type: 'chow', kinds: ['p3','p4','p5'] } // claim last discard (only next player)
{ type: 'pass' }
{ type: 'next' }                       // after hand end, start next hand (any player; UI drives it)
```

Phases (`state.phase`): `'turn'` (current player must discard / declare kong / declare win),
`'claim'` (other players respond to `state.lastDiscard`; engine waits for every eligible player to
act or pass, then resolves by priority: win > pung/kong > chow; multiple wins → nearest in turn
order after discarder wins ["head bump" 截糊]), `'handEnd'` (result in `state.result`), `'gameEnd'`.
Drawing, flower replacement and kong replacement are automatic and appear as events.

## Rulesets (Riichi-ready)

`src/engine/rules/hk.js` exports `HK_RULES`. Everything rule-specific (tile set, claims allowed,
scoring table, payments, min faan, limit, dealer rotation, special hands) lives in the ruleset
object; `game.js` and `hand.js` are generic. A future `rules/riichi.js` must be addable without
touching the game core (only adding hooks if needed).

## AI API (agent B, `src/ai/index.js`)

```js
import { createAI, hint, explainAction } from './src/ai/index.js';
const bot = createAI('easy' | 'normal' | 'hard', { seed });
bot.chooseAction(view, legalActions, rules) // -> one of legalActions (must be legal)
hint(view, legalActions, rules)              // -> { action, reasons: [string], alternatives: [...] } for the human
explainAction(view, action, rules)           // -> string: why a bot (or the hint) would do that
```

## Lessons API (agent C, `src/learn/`)

Data-driven: `src/learn/lessons.js` exports an ordered array of lessons; each lesson is an array of
steps the UI renders. Step types: `say` (teacher speech, optional tiles to show), `show` (tiles/melds
with captions), `quiz` (multiple choice), `pick` (tap the right tiles in a hand), `build` (assemble a
meld/hand from offered tiles), `discard` (choose the best discard), `claim` (call or pass), `score`
(count the faan). Puzzles validate using the engine. The teacher is "Auntie Mei" (梅姨, Mui4 Ji1), a warm, patient Hong Kong grandmother figure.

## Profile (agent D, `src/profile/`)

`localStorage` key `mahjong.profile.v1`. Lesson progress, settings, rank (dan/kyu), game history.
