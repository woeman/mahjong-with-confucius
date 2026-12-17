# NOTES-C — lessons, teacher, puzzles (agent C)

All files under `src/learn/**` and `tests/learn/**`. Zero dependencies, no DOM, runs in Node 22 and browsers.
Data format for the renderer: **`src/learn/FORMAT.md`** (binding for D).

## Files
| File | What |
|---|---|
| `src/learn/index.js` | `LESSONS, GLOSSARY, TEACHER, POSES, SCRIPTS, SCORING_REFERENCE, checkAnswer, diagnoseSet, getLesson, getStep, scriptedTiles, engineWallOrder` + schema constants |
| `src/learn/lessons.js` | CONTRACT name; re-exports `LESSONS` |
| `src/learn/lessons/01…12-*.js` | the lesson text (edit here). Tiles written in `parseKinds` notation, converted by `build.js` |
| `src/learn/teacher.js` | Auntie Mei 梅姨 + pose ids with art prompts |
| `src/learn/check.js` | `checkAnswer(step, answer)` → `{ correct, feedback, pose, reveal }` (pure; UI should use it) |
| `src/learn/schema.js` | allowed step types, diagram ids, UI targets, claim actions |
| `src/learn/glossary.js` | 47 terms: English, 中文, Jyutping, pinyin, meaning, example tiles, lesson |
| `src/learn/reference.js` | "Scoring hands" page data — generated from `HK_SCORING_ITEMS` in `src/engine/rules/hk.js`, so it always matches the scorer (adds Jyutping + section intros) |
| `src/learn/scripts/first-game.js` | Lesson 12 scripted hand: deal, wall order, moves, expected result |

## Lessons
| # | Title | Steps | Puzzles | Puzzle types |
|---|---|---|---|---|
| 1 | Welcome to the table | 15 | 5 | 5 quiz |
| 2 | The three suits | 16 | 8 | 5 quiz, 3 pick |
| 3 | Honour tiles: winds and dragons | 15 | 8 | 6 quiz, 2 pick |
| 4 | Bonus tiles: flowers and seasons | 12 | 6 | 5 quiz, 1 pick |
| 5 | Sets: chow, pung, kong and the pair | 13 | 8 | 4 build, 4 quiz |
| 6 | A winning hand | 15 | 8 | 7 quiz, 1 pick |
| 7 | Turn order and taking a turn | 15 | 7 | 6 quiz, 1 discard |
| 8 | Claiming discards | 14 | 7 | 3 claim, 4 quiz |
| 9 | Scoring basics: counting faan | 15 | 7 | 5 score, 2 quiz |
| 10 | Bigger hands and paying up | 16 | 7 | 3 score, 4 quiz |
| 11 | Strategy for beginners | 14 | 7 | 4 discard, 1 claim, 2 quiz |
| 12 | Your first guided game | 9 (incl. 1 `game`) | 5 | 3 quiz, 1 claim, 1 score |

Totals: 169 steps + 83 puzzles = 252. Many lessons also have a "quick check" interactive step inside the steps.

## Teacher poses used (all 10; art prompts in `TEACHER.poses[id].artPrompt`)
`smile`, `explain`, `point`, `proud`, `thinking`, `surprised`, `laugh`, `wink`, `tea` (storytime with a cup of tea —
used for cultural tidbits), `cheer`. Defaults: correct answer → `proud`, wrong answer → `thinking`.

## What D must render
- Step types `say, show, quiz, pick, build, discard, claim, score, game` (FORMAT.md has every field).
- Inline markup in all text: `**bold**`, `[[kind]]` inline mini-tile, `\n`. Optional `note` (small print / tidbit).
- `tiles` row with optional `highlight` indices; `groups` (labelled tile groups with `caption`/`sub`).
- Diagrams (static): `table-seats`, `turn-order`, `wall`, `claim-left`, `hand-anatomy`, `wind-compass`.
- UI pointers (`ui.point`): lessonProgress, hintButton, windIndicator, bonusArea, wall, hand, discardButton,
  discardPool, winButton, meldArea, claimBar, menu, scoreboard (+ pungButton, passButton in the game script).
  In lessons these point at a mock/real piece of the game UI — at minimum show a labelled picture of that control.
- Hint button on every interactive step (`hint`), Check button for pick/build, retry after wrong, reveal via
  `checkAnswer(...).reveal` (suggest after 2 wrong tries).
- Score steps: show concealed tiles, exposed melds, bonus tiles, "self-drawn"/"won on a discard" tag, seat & round
  wind; after answering, show `breakdown` as a bill.
- Lesson intro card (`objectives`, `minutes`), end card (`recap`), Glossary page, Scoring reference page.

## Guided game wiring (lead / A / D)
`SCRIPTS['first-game']` + `engineWallOrder()`. You are East (dealer), dealt the Plum flower; you discard North,
pung South's Red Dragon, discard 9 Dots, **pass** on a 5 Bamboo pung (it's your pair), throw back a drawn West,
and self-draw 6 Dots: Self-drawn 1 + Dragon pung 1 + Own flower 1 = 3 faan; each player pays 4.
- `tests/learn/engine.test.js` replays it with hand analysis: no other seat can ever win/pung/chow on any discard
  and no unscripted self-drawn win exists.
- `tests/learn/game-script.test.js` plays it through the **real** `createGame` state machine and checks
  `result.score.faan === 3` and deltas `[12,-4,-4,-4]`. It currently re-deals using engine internals
  (`game.rules.tileSet` + identity shuffle + `game._startHand()`), and skips itself if that stops working.
- **Request for A:** add `options.presetWall` (array of 144 `{id, kind}` tiles, used instead of the shuffle for the
  first hand) so the UI can start the guided game cleanly: `createGame({ ..., options: { minFaan: 3, presetWall: engineWallOrder() } })`.
  The test already passes `presetWall` and will use it as soon as it exists.
- **For D:** guided moves = only that exact action is accepted; AI seats follow `moves` (discard the listed kind;
  pass every claim not listed).

## Engine cross-checks (tests/learn/engine.test.js — skip-if-missing guard on `src/engine/index.js`)
- `verify` blocks on 11 steps (isWinningHand / waits) checked against the engine.
- All 11 `score` steps: `scoreHand` faan AND the exact item ids must equal the lesson's answer + breakdown.
- All 7 `discard` steps: the answer is among the lowest-shanten discards and has the most ukeire among ties.
- All `claim` steps: a Win button is offered iff the engine says the hand completes.
- "Which tile" quizzes: correct tile choices are real waits; wrong tile choices are not.
All pass against agent A's current engine.

Structural tests (`tests/learn/structure.test.js`): 12 lessons, metadata, unique ids, valid types/poses/diagrams/
UI targets, every tile kind valid (incl. inline `[[kind]]`), physical tile counts, exactly one correct choice,
feedback on every choice, hints, pick/build/discard/claim/score well-formedness, build answers list *every* valid
set in the pool, claim bars list every legal chow/pung, glossary + reference sanity, script deal = 144 tiles.

## Running tests
`node --test tests/learn` works (via `tests/learn/index.js`). Note for lead: `npm test` (`node --test tests/`) fails
on Node 22 for *everyone* ("Cannot find module …/tests") because Node 22 doesn't expand directory arguments;
`node --test` with no arguments (or `node --test "tests/**/*.test.js"`) runs the whole suite (96 tests passing now).

## Rules content — sources / reconciliation
- Scoring values in lessons 9, 10, 12 and the reference page match `src/engine/rules/hk.js` (A's table:
  min 3 faan, limit 10, half-spicy points, discarder pays all, self-drawn = each pays half, dealer repeats on draw).
  If A changes the table, the engine tests will flag every lesson answer that needs editing; the reference page
  updates itself. Lesson text that quotes numbers: L9 (1-faan items, min 3), L10 (3/3/7/5/8/6, limit 10, points
  table, payments), L7 (draw → same dealer deals again), L12 (12 points total).
- Cultural notes kept to well-established facts, hedged where folk-etymology (東 "sun through tree" is labelled a
  memory trick; the bird on 1 Bamboo: "nobody knows for certain"). 北 = two people back to back (true origin),
  發 from 恭喜發財, 中 = centre / hit the target, 白板, 八 ~ 發 sound-alike, Four Gentlemen 四君子 for the flowers,
  麻雀 = sparrow, 食糊, 出銃, 截糊, 洗牌, 流局, 叫糊/聽牌.
- Settings mentioned in text (D/lead please make these exist or tweak the wording): minimum faan (0/1/3) in
  Settings (L9), payment style "shared" vs "discarder pays all" (L10 note), seven pairs house rule (reference notes).
