# Lesson data format (agent C → agent D)

Everything the lesson screens need is plain data plus one pure helper (`checkAnswer`). No DOM code here.

```js
import { LESSONS, GLOSSARY, TEACHER, SCRIPTS, SCORING_REFERENCE, checkAnswer, getLesson, getStep, scriptedTiles } from './src/learn/index.js';
import { STEP_TYPES, DIAGRAMS, UI_TARGETS } from './src/learn/schema.js';   // allowed values, as arrays
// src/learn/lessons.js re-exports LESSONS too (CONTRACT name).
```

## TEACHER

```js
TEACHER = {
  id: 'confucius', name: 'Master Kong', zh: '孔子', jyutping: 'hung2 zi2', pinyin: 'kǒng zǐ',
  bio: '...one paragraph...',
  poses: { smile: { label, artPrompt }, explain: {...}, ... },   // keys = pose ids used in steps
  defaultPose: 'smile',
}
```
Pose ids (complete list; every step's `pose` is one of these):
`smile`, `explain`, `point`, `proud`, `thinking`, `surprised`, `laugh`, `wink`, `tea`, `cheer`.
Feedback defaults: correct → `proud`, wrong → `thinking` (a step may override with `poseRight`/`poseWrong`).

## LESSONS

Ordered array. Each lesson:

```js
{
  id: 'l02-suits',            // stable, unique
  number: 2,
  title: 'The three suits',
  zh: '三門花色',              // optional decorative heading
  minutes: 8,                 // rough time estimate
  summary: 'One sentence for the lesson list card.',
  objectives: ['You will be able to ...', ...],   // shown on the lesson intro card
  steps: [Step, ...],         // the lesson itself (may include a few interactive "quick check" steps)
  practice: [Step, ...],      // 4–8 interactive puzzles shown after the steps ("Practice time!")
  recap: ['short bullet', ...]  // shown on the end-of-lesson card
}
```

## Step (common fields)

| field | type | notes |
|---|---|---|
| `id` | string | unique across ALL lessons, e.g. `l02-s03`, `l02-p01` (assigned by the lesson builder in order; use for progress) |
| `type` | `'say' \| 'show' \| 'quiz' \| 'pick' \| 'build' \| 'discard' \| 'claim' \| 'score' \| 'game'` | |
| `pose` | pose id | Master Kong's expression for this bubble |
| `text` | string | Master Kong's speech bubble (1–3 sentences). For interactive steps this is the question/instruction. |
| `tiles?` | kind[] | a row of tiles to display under the bubble |
| `groups?` | `{ tiles: kind[], caption?: string, sub?: string, concealed?: bool, faceDown?: bool }[]` | several labelled tile groups (sets, examples) shown side by side |
| `highlight?` | int[] | indices into `tiles` to visually emphasise |
| `diagram?` | diagram id | a built-in illustration D draws (see list below) |
| `ui?` | `{ point: uiTarget, label?: string }` | Mei points at a part of the real game interface (D shows an arrow/glow) |
| `note?` | string | small print shown under the bubble (a cultural tidbit or "house rules vary") |
| `hint?` | string | shown when the player taps "Hint" (every interactive step has one) |
| `verify?` | object[] | engine cross-checks for tests only; UI ignores it. `{ fn: 'isWinningHand'\|'waits'\|'shanten', hand: kind[], melds?, expect }` |

### Inline markup inside any text string
- `**bold**`
- `[[m5]]` → render a small inline tile of that kind (any valid kind). Tests check every inline kind.
- Line break: `\n`.

### Tiles
All tile fields are arrays of **kind strings** (`'m1'`, `'p5'`, `'wE'`, `'dR'`, `'f1'` …) already parsed
from the compact `parseKinds` notation, so the renderer never parses strings. Order = display order.

### Diagram ids (D draws these; static pictures, no logic)
- `table-seats` – square table, four seats labelled East (you, bottom), South (right), West (top), North (left)
- `turn-order` – same table with counter-clockwise arrows East→South→West→North
- `wall` – the four walls of tiles two high forming a square, with a gap where drawing starts
- `claim-left` – table where the player on your left (North when you are East) is highlighted with "chow from here only"
- `hand-anatomy` – a 14-tile hand bracketed into 4 sets + 1 pair
- `wind-compass` – a map compass (N up, E right) next to the mahjong table (E bottom, S right) showing they are mirrored

### UI targets for `ui.point` (D maps to real elements)
`hand`, `discardButton`, `claimBar`, `pungButton`, `chowButton`, `kongButton`, `winButton`, `passButton`,
`wall`, `discardPool`, `meldArea`, `bonusArea`, `hintButton`, `nextButton`, `scoreboard`, `windIndicator`,
`menu`, `lessonProgress`

## Step types

### `say` — Mei talks
Common fields only. Tap "Next" to continue.

### `show` — labelled tile showcase
`groups` is required (`tiles` optional). Same as say but the emphasis is the picture.

### `quiz` — multiple choice
```js
{ type: 'quiz', text: 'Question?', tiles?, groups?,
  choices: [ { text: 'Answer label', tiles?: kind[], correct?: true, feedback: 'Why right / why wrong' } ],
  hint }
```
Exactly one choice has `correct: true`. Every choice has `feedback` (the correct one's is the praise + explanation).
**Answer passed to checkAnswer:** the choice index (number).

### `pick` — tap the right tiles in a hand
```js
{ type: 'pick', text: 'Tap all the Bamboo tiles.', hand: kind[], answer: int[] /* indices into hand, any order */,
  feedback: { right: '...', wrong: 'generic retry text', tiles?: { [index]: 'why THIS tile is wrong' } }, hint }
```
The player selects tiles (toggle) and presses "Check". Correct iff the selected index set equals `answer`.
Show `answer.length` ("Pick 3 tiles") so the player knows how many.
**Answer:** array of selected indices.

### `build` — assemble a set or hand from offered tiles
```js
{ type: 'build', text: 'Make a chow.', pool: kind[], size: 3,
  answers: [ kind[] , ... ],            // every acceptable result, each SORTED (compareKinds order)
  goal: 'chow'|'pung'|'kong'|'pair'|'set'|'hand', // what is being built (for wording + engine tests)
  feedback: { right, wrong, reasons?: { notSameSuit, notConsecutive, honourChow, notSame, wrongCount, notWinning: '...' } }, hint }
```
Player taps pool tiles into a tray (`size` slots), then "Check". Correct iff the sorted tray kinds equal one
of `answers`. `checkAnswer` also diagnoses *why* a wrong build is wrong and returns the matching `reasons` text.
**Answer:** array of pool indices.

### `discard` — choose the best discard
```js
{ type: 'discard', text, hand: kind[] /* 14 tiles, concealed */, melds?: Meld[] /* exposed, CONTRACT meld shape */,
  best: kind[],                       // acceptable discards (usually 1)
  feedback: { right, wrong, kinds?: { [kind]: 'why discarding THIS kind is worse' } }, hint }
```
Interface: same as the real game — tap a tile, then tap Discard.
**Answer:** the discarded kind (string) or hand index (number).

### `claim` — call or pass on a discard
```js
{ type: 'claim', text, hand: kind[] /* 13 concealed */, melds?, discard: kind,
  from: 'left'|'across'|'right',      // who threw it (left = the player just before you)
  choices: [ { action: 'pung'|'chow'|'kong'|'win'|'pass', kinds?: kind[] /* chow tiles */, text: 'button label',
               correct?: true, feedback } ], hint }
```
Render as the real claim bar (buttons). Exactly one `correct`.
**Answer:** choice index.

### `score` — count the faan
```js
{ type: 'score', text,
  hand: { concealed: kind[] /* INCLUDING the winning tile */, melds: Meld[], winTile: kind, bonus: kind[],
          selfDrawn: bool, seatWind: 'wE', roundWind: 'wE', seat: 0..3 },   // = a valid engine scoreHand() input
  faan: 3,                                         // the correct total (HK Old Style, see SCORING_REFERENCE)
  breakdown: [ { id, name, zh, faan } ],           // what makes up the total — show after answering
  choices: [ { text: '3 faan', value: 3, correct?: true, feedback } ], hint }
```
Show the winning hand (concealed tiles, exposed melds, bonus tiles, a "self-drawn"/"won on a discard" tag,
seat & round wind). Exactly one correct choice. After answering, show `breakdown` as a little bill.
**Answer:** choice index.

### `game` — guided game (lesson 12)
```js
{ type: 'game', text, script: 'first-game' }   // key into SCRIPTS
```
`SCRIPTS['first-game']` (source: `src/learn/scripts/first-game.js`):

```js
{ id, title, human: 0, dealer: 0, roundWind: 'wE', options: { minFaan: 3, length: 'east' },
  players: [{ seat, name, kind }],
  hands: kind[][4],      // as dealt, before flower replacement (East has 14)
  wall: kind[],          // undealt tiles; wall[0] = next front draw; replacements come from the END
  moves: [ { seat, type: 'flower'|'draw'|'discard'|'pung'|'chow'|'pass'|'win', kind?, replacement?,
             guided?: true, say?: string, pose?: poseId, wrong?: string, ui?: { point } } ],
  result: { winner, selfDrawn, winTile, concealed, melds, bonus, faan, breakdown, say } }
```
- `engineWallOrder()` → the 144 physical tiles `{id, kind}` in the order the engine deals from (13 rounds
  dealer-first, then the dealer's 14th, then the wall). Feed it to the engine as a preset wall.
- Moves with `guided: true` are the human's: show `say` (with `pose`, and glow `ui.point`), wait until the
  player makes exactly that move; if they try anything else, refuse it and show `wrong`.
- Other moves happen automatically (the engine draws by itself; AI seats discard the listed tile). Show `say` when
  present. Every claim opportunity not listed is a **pass**.
- At the end show `result.say` and the engine's score bill (it equals `result.breakdown`).
- `tests/learn/game-script.test.js` plays the whole script through the real `createGame` state machine.

## checkAnswer(step, answer) → result

```js
{ correct: boolean, feedback: string, pose: poseId, reveal?: any }
```
Pure function, safe for the UI to call. `reveal` is the correct answer (indices/kind/choice index) so the UI can
highlight it after a wrong try (suggested: allow retries; reveal after 2 wrong tries).

## GLOSSARY

```js
[{ id: 'pung', en: 'Pung', zh: '碰', jyutping: 'pung3', pinyin: 'pèng', meaning: '...', tiles?: kind[], lesson?: 5 }]
```
Sorted alphabetically by `en`.

## SCORING_REFERENCE

```js
{ title, intro: string[], sections: [{ title, items: [{ id, name, zh, jyutping, faan /* number or 'limit' */,
  explain, example?: kind[] }] }], points: { intro, table: [{ faan, points }] , payments: string[] }, notes: string[] }
```
