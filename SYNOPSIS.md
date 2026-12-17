# Mahjong with Confucius: where it stands and where it could go

*Review written 4 December 2026, version 3 (the garden build). No code was changed for this review.*

## The short version

- **The app is in good shape.** All 104 tests pass. The rules engine, lessons, scoring helper and rank ladder are solid
  and well tested, and the garden looks lovely on a phone.
- **I found one real bug, and it matters.** A one-line mistake in the computer players' maths makes them play almost
  at random whenever their hand could score a fraction of a faan above the table minimum. It is the main reason so
  many hands end in a draw. It is worst at the low minimums I recommended for family games. At 0 faan, 8 in 10 hands
  were draws. Fixed in a test copy, the draw rate fell from about 25% to 9% at 3 faan, and from 45–80% to almost
  zero at 0 or 1 faan.
- **After that fix, "Hard" plays worse than "Normal"**, so the levels need retuning.
- **The biggest risk isn't the code.** The source lives only in this project folder and a zip. There's no Git history
  and no backup. The family link on GitHub Pages is the 10 MB single file, which can't install or work offline.
- **My recommendation for next:** fix the AI, put the app in a proper GitHub repo with a real installable site, then
  build **family play on separate phones**. Riichi can come after that.

---

## 1. Current state

### What's strong

| Area | Verdict |
|---|---|
| **Rules engine** (`src/engine`) | Clean and data-driven. The HK rules are one ruleset object. Over 2,000 random hands check every invariant. Faan values were checked against 8 sources. There are hooks ready for Riichi. |
| **Lessons** (`src/learn`) | 12 lessons with 169 steps and 83 puzzles, and an explanation for every wrong answer. Every puzzle answer is checked against the real engine by the tests, so lessons can't drift from the rules. That's rare and valuable. |
| **Scoring helper** | Thorough. It shows the split into sets, explains every faan item, works out payments and points out near misses. It also has a reference page for all 33 hands. |
| **Teaching inside Play** | Hint, a "Why?" log, a show-all-tiles view, an explanation when a hand is "complete but under the minimum", and an itemised bill after each hand. |
| **Tiles** | All 144 are drawn in SVG with real Chinese text in a bundled font. They look right offline on any device. |
| **Look and feel** | The 3D garden, weather, seasons, generative music, ink art and brush-stroke calls give it a real identity. On a phone-size screen every screen loaded with no errors (checked tonight). |
| **Rank ladder** | Sensible and gentle: kyu ranks can't drop, and harder opponents earn more. It has 10 tests. |

### Bugs found tonight

1. **AI maths bug (high priority, easy fix).** `evalValue` in `src/ai/analysis.js` (line 251) looks up points with
   `rules.basePoints(faan)`, but the AI's faan *estimates* are fractions (for example 1.8, because a flower is counted as 0.8).
   The points table only has whole-number entries, so it returns `undefined` and the hand's value becomes `NaN`.
   With `NaN` values, sorting the choices no longer works, so the bot picks a claim or discard more or less arbitrarily.
   In my runs at 0 faan, Normal bots claimed every chow and pung, never passed, and hung on to dragons.
   The fix is to round down: `basePoints(Math.floor(...))`. With that change, all 104 tests still pass.

   | Normal-vs-Normal draw rate (200 hands) | Now | With the fix |
   |---|---|---|
   | Minimum 0 faan | 82% | 0% |
   | Minimum 1 faan | 42% | 0% |
   | Minimum 3 faan | 25% | 9% |

   So the read-me's advice that "1 faan gives fewer draws" was the wrong way round in practice. The bots were broken there.
2. **Hard is weaker than Normal once the fix is in.** Hard vs three Normals: Hard averages −1.0 points a hand and
   Normal +0.3. Hard's defence (folding) is now too cautious. It needs retuning and a test that checks Hard beats Normal.
3. **Easy bots can't reach 3 faan.** At a 3-faan table with four Easy players, 43% of hands are draws. Easy needs a
   little faan sense, or the default for Easy games should be 1 faan.

### Gaps and rough edges

- **Reloading loses a game in progress.** Only your profile, rank and history are saved. On phones this will happen a
  lot when you switch apps or the browser reloads. Saving after each move would be cheap.
- **Rules not built yet:** liability (包) penalties, the "can't claim a tile you just passed" rule, the 7-flower
  variant, and flower replacement at the deal going strictly round the table. None of these matters for learning,
  but liability comes up in real HK games.
- **Download size.** The four 3D models are about 1.4 MB each (5.5 MB), plus three.js. The single-file build is 10 MB.
  That's fine on Wi-Fi but slow on mobile data the first time.
- **Phones:** landscape is cramped, screens under 360 px wide get a two-row hand, and the table panels hide part of the 3D players.
- **The seated pose clips a little** (hands and robes) from some camera angles.
- **Music:** the 10 Suno tracks still need downloading by you. There are 5 built-in pieces, so music already works without them.
- **The wall shows as a number**, not as four walls. That's fine for play but a small teaching loss.
- **The test command:** `npm test` works, but `node --test tests/` fails on Node 22. This is already documented.
- **Code size to watch:** `garden3d.js` is 1,181 lines and growing. Splitting it before more scenery goes in would help.

---

## 2. Where it could go (prioritised)

### A. Near-term polish (about one session)
1. **Fix the AI bug, retune Hard, give Easy some faan sense**, and add tests that pin draw rates and check
   Hard > Normal > Easy. *This is the highest value for the least effort: games will feel far livelier.*
2. **Save the game in progress** to the device after every move, and resume it on reload.
3. **A proper home:** a private GitHub repo for the source (history and backup), plus a GitHub Pages site built from
   the full folder, so the app **installs and works offline on phones**. The current Pages link is the single file, which can't.
4. **Lighter first load:** load the 3D garden after the menu appears, and use smaller models on phones.
5. **Answer the three rule questions** (below) and set the defaults to match.

### B. Make it a family game (the biggest step up)
- **Family play, one phone each.** Each person sees their own hand on their own phone, sitting round the virtual
  table, with bots filling empty seats. The engine is already built for this: `view(p)` and `eventsFor(p)` hide other
  players' tiles, so the game logic doesn't need to change. It needs a small relay service to carry moves between phones.
  - *Simplest:* a free hosted service (for example Firebase, or a small Cloudflare Worker) with a 4-letter room code.
  - *No server:* phone-to-phone connections. That's harder to make reliable on home networks.
  - Passing one phone round the table doesn't work well for mahjong, because everyone's hand is secret.
- **Several profiles on one device**, so each family member keeps their own rank and lesson progress.
- **Family leaderboard and game history**, such as "Grandma's best hand".
- **Coach mode during family games:** Master Kong whispers hints only to the person who asks, which is great for new learners.

### C. Deeper teaching
- **"Review my game":** after a game, step through your decisions with Master Kong pointing out better discards
  (the AI's ranking already exists for this).
- **Daily puzzle:** one discard or scoring puzzle a day, with a streak counter. It's cheap to make from the puzzle engine.
- **Lesson 13+:** defence (reading discards), liability rules, common house rules.
- **Show the wall** as four physical walls in the lessons on dealing.

### D. Riichi (Japanese mahjong)
- The engine was designed for it, and `docs/ENGINE.md` lists the hooks. It needs: 136 tiles, a dead wall, dora, the
  riichi call, furiten, **fu + han scoring** (the largest job), new payments, and abortive draws.
- It's a big piece of work: roughly the engine plus a new set of lessons, around the size of the original build.
  Riichi is also much harder to teach than HK. I'd do it **after** family play, unless someone in the family already plays Riichi.
- The dan/kyu ladder already borrows from Riichi, so it would carry straight over.

### E. Look and feel extras (nice to have)
- Painted backdrops from the ChatGPT prompt list (`chatgpt-art-prompts.md`) for the still-picture mode.
- Voice lines for Master Kong (Suno has speech), and sayings read aloud in "Sit in the Garden".
- Sages that react to *your* play: a nod for a good discard, a raised eyebrow for a risky one.

---

## 3. Recommended next steps

1. **AI fix and retune**, with tests. Small job, big difference.
2. **GitHub repo + installable Pages site + saved games.** Makes it safe and usable on the family's phones.
3. **Family play on separate phones** with room codes, bots filling empty seats, and a profile for each person.
4. Then pick from **Review my game / Daily puzzle** or **Riichi**, depending on what the family enjoys.

## 4. Decisions needed from you

1. **Minimum faan for family games:** 3 (standard HK) or 1 while you learn? *With the AI fixed I'd suggest 1 for the
   first weeks, then 3.*
2. **Payment on a discard win:** discarder pays all (current), or the discarder pays half and the others a quarter each?
3. **Seven pairs as a house rule:** on or off? (Currently off.)
4. **GitHub:** may I create a private repo in your account for the source and set up the installable site? (It needs
   your OK, because it creates something in your GitHub.)
5. **Family play:** is one phone each, by room code, what you picture? Is a free hosted service such as Firebase or
   Cloudflare acceptable, or should it work with no server at all?
6. **Riichi:** now, or after family play?
7. **Suno tracks:** still needs you to download the 10 MP3s (steps in `READ-ME-FIRST.md`), or drop the idea and keep the 5 built-in pieces.
