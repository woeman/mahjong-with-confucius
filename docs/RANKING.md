# Ranks (段級) — how the ladder works

Inspired by online Riichi ladders (Tenhou, Mahjong Soul) but our own, and gentle for beginners.
Code: `src/profile/rank.js` (pure functions), tests: `tests/profile/rank.test.js`.

## The ladder (lowest → highest)

| # | Rank | Points to promote | Start points | Can drop? |
|---|---|---|---|---|
| 0–2 | 十級 10 Kyu, 九級 9 Kyu, 八級 8 Kyu | 20 each | 0 | no |
| 3–4 | 七級 7 Kyu, 六級 6 Kyu | 40 each | 0 | no |
| 5–6 | 五級 5 Kyu, 四級 4 Kyu | 60 each | 0 | no |
| 7 | 三級 3 Kyu | 80 | 0 | no |
| 8–9 | 二級 2 Kyu, 一級 1 Kyu | 100 each | 0 | no |
| 10 | 初段 Shodan (1st Dan) | 400 | 200 | yes |
| 11 | 二段 Nidan | 800 | 400 | yes |
| 12 | 三段 Sandan | 1200 | 600 | yes |
| 13 | 四段 Yondan | 1600 | 800 | yes |
| 14 | 五段 Godan | 2000 | 1000 | yes |
| 15 | 六段 Rokudan | 2400 | 1200 | yes |
| 16 | 七段 Nanadan | 2800 | 1400 | yes |
| 17 | 八段 Hachidan | 3200 | 1600 | yes |
| 18 | 九段 Kudan | 3600 | 1800 | yes |
| 19 | 十段 Jūdan | — (top) | 1800 | yes |

Everyone starts at 十級 with 0 points.

## Points per finished game

Base points by placement:

| Placement | Kyu ranks | Dan ranks |
|---|---|---|
| 1st | +60 | +60 |
| 2nd | +30 | +30 |
| 3rd | +10 | 0 |
| 4th | 0 | −(20 + 10 × dan level), capped at −120 (初段 −30, 二段 −40 …) |

Multipliers:

- **Game length**: East round only (`east`) ×1, full game of four winds (`full`) ×2.
- **Opponent difficulty** (averaged over the three opponents if they differ):
  gains ×0.5 easy / ×1 normal / ×1.5 hard; losses ×1.25 easy / ×1 normal / ×0.75 hard
  (losing to easy bots hurts a bit more, losing to hard bots a bit less).

Result is rounded to a whole number.

## Promotion and demotion

- Reaching the rank's target promotes you one rank; your points reset to the new rank's start
  (0 for kyu, half the target for dan). At most one promotion per game.
- **Beginner protection**: kyu ranks never drop — points stop at 0.
- Dan ranks demote one step when points fall below 0, resetting to the lower rank's start
  points (初段 can drop back to 一級).
- Your best-ever rank is remembered as `peak`.

## API

```js
import { applyGameResult, rankName, RANKS } from './src/profile/rank.js';
const { profile, change, promoted, demoted } =
  applyGameResult(profile, { placement: 1, difficulty: 'normal' /* or ['easy','hard','normal'] */, length: 'east', score });
// change = { before: {index, points}, after: {index, points, peak}, delta }
```
