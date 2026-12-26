# Mahjong with Confucius — read me first

A Hong Kong mahjong app that teaches beginners step by step, then lets you play three computer opponents.
Plain web app (no build step, no dependencies), works on phones and desktops, offline once loaded, installable.

## How to open it

- **Quickest:** the private Claude page published from this build: https://claude.ai/artifact/3KyQhurWtuJC68XgZ29mTK
  (works in a browser; offline/install won't work there, because that needs your own web address).
- **On your computer:** in this folder run `python3 -m http.server 8080` and open http://localhost:8080/
- **On the family's phones, installable and offline:** put this folder on any static host with https, e.g.
  GitHub Pages (create a repo, upload the folder, Settings → Pages → deploy from main). Then open the address on the
  phone and choose "Add to Home Screen" (iPhone: Share → Add to Home Screen; Android: menu → Install app).
- **One-file version:** `node assets/build-single.cjs` writes `dist/mahjong.html` with everything inlined (no offline install).
- **Watch it play itself:** add `?watch=1` to the address (`&style=lake`, `big`, `quick` or `garden`; `&chapter=0` for one part).
  Real hands, played by the game's own AI. It never touches your profile, rank or saved game. Code in `src/watch/`; lengths in `watch.json`.
- Tests: `node --test` (Node 22). 108 test groups covering rules, scoring, lessons, AI, saved games and rank, all passing.

## New: family table, everyone on their own phone (18 December 2026)

- **Home → Family Table.** One phone taps **Host a table** and shows a four-letter code and a QR code. Everyone else
  taps **Join a table** and types the code (or scans the QR code with the camera). Empty seats get Laozi, Zhuangzi or
  the Buddha, at the level the host picks. Each phone shows only its own tiles; Hint, Why?, Rules and the "how close
  am I?" meter work on every phone. The next hand starts when everyone has tapped Ready.
- **How the phones talk:** the host's phone runs the game. The phones find each other through the free public PeerJS
  service (no account, nothing to set up), then send moves directly to each other over WebRTC, or through PeerJS's free
  relay when two networks can't reach each other. Every phone needs internet (home Wi-Fi or mobile data).
- **Dropping out:** a phone that loses signal or locks its screen reconnects by itself. Meanwhile the host sees a
  banner and can tap **Let the computer play for them**; the person gets their seat back when they return. If the host
  phone reloads, its home screen offers **Re-open your family table** and the game carries on from the same move.
- Family games don't change anyone's rank. Code: `src/net/host.js` (the table, tested in `tests/net`),
  `src/net/peer.js` (connection), `src/ui/screens/family.js` (screens), `styles/family.css`.
- Testing with your own PeerJS server: open the app once with `?peer=localhost:9000` (`?peer=default` switches back).

## New in version 4: plays better, easier to start (17 December 2026)

- **Bots fixed.** A maths bug made Normal and Hard play almost at random, so many hands ended in a draw. A second bug
  meant Normal's deliberate "human" mistakes and most hint explanations never ran. Both are fixed.
- **Levels retuned** (from thousands of simulated hands): Hard now beats Normal, Normal beats Easy. Easy also aims for
  faan now, so an all-Easy table at 3 faan draws about 1 hand in 5 instead of half.
- **Beginners start at 1 faan.** Profiles still on the old default of 3 move to 1 once; change it in Play or Settings.
- **"Start here" at the top of the home screen.** It points to the next thing to do: the quick start, the guided game,
  your saved game, or a new game.
- **Quick start (初學):** one short lesson with the whole game in about 12 minutes, five puzzles, then the guided game.
  The full 12-lesson course is still there.
- **Coach mode:** for your first 3 games Master Kong marks the tile he would throw and says what he would claim, with
  the reason. Settings → Coach: Auto / Always / Off.
- **"How close am I?" meter** under your name: four marks fill up as you get closer, and once you're ready it shows the tiles that would win.
- **Better hints:** they now give real reasons ("you have only one Red Dragon…", "after this you're 2 steps from ready").
- **Saved games:** a game in progress is saved on the device after every move, so a reload or a phone closing the app no
  longer loses it. Home shows "Continue your game".
- **Phone toolbar labels:** Hint, Why?, Show all, Music and Options now have words under the icons.

## New in version 3: the garden comes alive (overnight build)

- **Sitting cross-legged.** All four sages now sit cross-legged on silk cushions round a low rosewood kang table
  (炕桌), hands on the table or folded in the lap, breathing slowly. The pose is set bone by bone in code
  (`src/ui/garden3d.js`, `POSE`), so Meshy wasn't needed. They bow from the waist while seated, talk, point and
  argue now and then, and in lessons Confucius sits on his own cushion at the pavilion entrance facing you.
  You get your own empty cushion at the table when you play.
- **Weather, time of day and colour.** A slow garden day (30 minutes from dawn to night) with colour grading for
  dawn, day, golden hour, dusk and moonlit night: stars, a moon, lanterns that light up at dusk. Weather drifts
  between clear, cloudy, mist, rain (streaks, raindrop rings on the pond, rain on the roof) and occasional snow
  that settles on the shore and roof. Pick a fixed time or weather in the ♪ panel, or "My clock" to follow real time.
- **The camera moves.** It circles the pavilion slowly behind the menu; "Sit in the garden" uses six slow
  cinematic shots that drift into each other.
- **Sound.** Garden sounds made live in the browser (no files): water, breeze, rain, crickets and frogs at night,
  birds by day, wind chimes, drips and a distant temple bell, all following the weather and time.
- **Music, with a button to change it.** The round ♪ button (bottom right on every screen; in the toolbar while
  playing) opens a panel: now playing, previous / play-pause / next, the track list, music and garden-sound
  volumes, time of day and weather. Three pieces are played live by the garden itself with plucked guzheng and
  guqin and a xiao bamboo flute on Chinese pentatonic scales, so music works offline with nothing to download.
  **Ten more tracks were made in your Suno account** (guzheng, dizi, guqin, erhu, pipa and xiao; listed in
  `assets/music/tracks.json`). They show greyed out until their MP3s are added: see "To do" below.
- **Sit in the Garden 靜坐**, a new menu item: no game, just the garden, music, and sayings of the four sages fading
  in and out (15 well-known lines from the Analects, Daodejing, Zhuangzi and Diamond Sutra, with sources).
  A "Saying of the day" also sits on the home screen.
- **Much more scenery.** A white moon bridge, a pagoda on a far hill, pines, six stone lanterns, a rockery
  waterfall, reeds and tall lotus, a little boat with a lantern drifting on the far side, a pair of mandarin ducks,
  floating lotus lanterns at night, dragonflies and butterflies by day, a koi that leaps every so often. On the
  pavilion: the name board 湖心亭 ("pavilion in the heart of the lake"), a pair of couplet boards
  (竹影掃階塵不動 · 月穿潭底水無痕, "bamboo shadows sweep the steps, yet no dust stirs; the moon pierces the pool,
  yet leaves no mark on the water"), an incense burner with rising smoke, a side table with a tea set, and wind bells.
- **More ink-painting artwork** in the screens: a plum branch on the title card, ink-wash mountains under the
  saying, cranes flying across the relax screen, seal-stamp dividers, and a new loading splash.
- **Phones.** The still scenery is merged into a few meshes after it's built, so the garden takes about 250 draw
  calls instead of nearly 700. Low quality has fewer lilies, lanterns and particles. Everything still works offline.

### Added in the second half of the night

- **Four seasons.** The garden follows the calendar (or pick one in the ♪ panel): spring has pink blossom trees and
  plum flowers, summer has lotus flowers on the pond and fireflies, autumn has red and gold trees with leaves
  drifting, and winter has bare plum branches, frosty trees and more snow. The weather changes with the season too.
- **More life on the water.** A grey heron fishes in the shallows and strikes now and then, frogs plop into the
  pond and climb back out, swallows skim the water by day, steam rises from the teapot, and on clear nights a
  shooting star crosses the sky.
- **Calmer sages.** They breathe slowly, look round at each other, down at the tiles or out over the pond, and
  sometimes rest with their heads a little bowed, all eased in and out.
- **Two more live pieces:** "Pipa in the Rain" 雨中琵琶 (light plucking with tremolo) and "Erhu under the Lanterns"
  燈下二胡 (a slow, singing erhu over soft strings). That makes five built-in pieces, plus the ten Suno tracks once added.
- **Lessons look nicer.** Each of the 12 lessons has its own small ink painting (teacup, bamboo, cloud-dragon,
  plum, crane, boat, leaping koi, abacus, mountains, pine, moon over the pavilion). Finishing a lesson stamps a
  red 成 ("done") seal with falling petals, and ends with a saying from the sages that fits the lesson.
- **Game feel.** A big brush-stroke call appears in the middle of the table when someone claims: 碰 Pung, 上 Chow,
  槓 Kong, 食糊 Mahjong or 自摸 Self-drawn. Calls knock on the table with a soft bell, a win sounds a gong, and your
  own win adds a bright run, distant firecrackers and red and gold confetti. Discards have a fuller wooden clack.
- **More artwork:** ink landscapes with cranes at the foot of the Learn, Scoring, Profile, Settings and Tiles screens,
  and gold clouds along the top bar.

### Third pass: a beginner's check on a phone, then more art

I went through all 288 lesson pages and several full games on a phone-sized screen and fixed what got in the way:
- The first tap on the ♪ button started the sound but didn't open the panel. It now opens first time.
- On phones the ♪ button covered the last answer in quizzes. On screens with a top bar it now sits in the bar.
- The music panel stayed open when you moved to another screen. It now closes.
- Opponents' names were cut to "The B…" and "Z…" on phones. They now get their own line ("Buddha", "Zhuangzi", "Laozi").
- Long screen titles on phones wrap to two short lines instead of being cut off.
- Tile gallery headings were hard to read over the garden. Each section now sits on a silk panel.

More art:
- The **Scoring helper** has a lacquer banner with an ink abacus, plum branch and mountains. A winning hand gets a red
  seal stamped with its faan (滿 for a limit hand), and the empty state shows an ink painting with a tip.
- Every **menu card** on the home screen has its own faint ink painting behind it.

### Decisions I made overnight (change any of them)

1. Sitting is done in code, not with Meshy (your choice on the card); cross-legged on cushions at a low table, as you suggested.
2. The tutor sits apart from the table in lessons so he faces you, with the other three playing behind him.
3. Default garden: the slow 30-minute day with changing weather. Snow is rare (about 1 in 20); rain about 1 in 7.
4. Default music: the live guzheng piece at 45% volume, garden sounds at 50%. Music starts at your first tap
   (browsers don't allow sound before that). Both can be turned off in the ♪ panel and are remembered.
5. Suno: I made 10 tracks (two versions of five pieces) using about 150 credits, as agreed. Downloading needs
   download credits the account doesn't have, so the files aren't in the app yet.
6. Sayings are only well-attested lines, with their chapter; no invented quotes put in the sages' mouths.
7. Couplet and name board: classical lines from the Chinese couplet tradition, written in traditional characters.
8. Seasons follow the Northern Hemisphere calendar by default (December to February is winter). Change it in the ♪ panel.
9. The win celebration only plays for your own wins. Other players' wins get a quieter gong.

### To do for you: add the Suno music (5 minutes)

1. Open suno.com → Library. The ten tracks are named Moon over the Lotus Pond, Morning Mist on the Willows,
   Tea with the Master, Willow Breeze and Lanterns at Night (two versions each).
2. Download each as MP3 and save into `assets/music/` with the exact file names in `assets/music/tracks.json`
   (e.g. `moon-over-the-lotus-pond-1.mp3`, `moon-over-the-lotus-pond-2.mp3`).
3. Run `node assets/build-sw.cjs` (or send me the files and I'll do it). They then show up in the ♪ list and
   are cached for offline play after the first listen.

### From version 2

Confucius (孔子, "Master Kong") is the tutor in every lesson, hint and the guided game. Laozi 老子, Zhuangzi 莊子 and
the Buddha 佛陀 are the opponents and react to the game. The 3D garden is drawn in code with three.js (r170, MIT,
bundled in `src/vendor/three`). Settings → Garden backdrop: Auto / Living / Still picture / Off; Auto picks a lighter
version or a still picture on slow phones, and falls back to the picture if 3D fails.

## What works

- **Learn (學):** 12 lessons with Master Kong (Confucius): the table, the three suits, winds and dragons, flowers and seasons,
  sets, a winning hand, taking a turn, claiming discards, scoring basics, bigger hands and payment, beginner strategy,
  and a fully guided first game. 169 steps plus 83 practice puzzles (quizzes, tap-the-tile, build a set, best discard,
  claim or pass, count the faan). Every wrong answer explains why. Tap any tile for its character, meaning,
  Cantonese (Jyutping) and Mandarin (pinyin). Glossary of 47 terms. Puzzle answers are checked against the rules engine
  by the tests, so lessons can't drift from the real rules.
- **Play (玩):** you vs three computer players (Easy, Normal, Hard, or mixed). Claim buttons with plain-English
  explanations, Hint ("What would Master Kong do?"), a "Why?" log of everything that happened, "Show all tiles" training
  view, explanation when a complete hand is below the table minimum, an itemised bill at the end of each hand.
- **Scoring helper (計):** build any hand by tapping tiles, mark exposed sets, flowers and situations (self-drawn, last
  tile, kong replacement…), and get its split into sets, every faan item explained, total and payment, plus
  near-misses ("if your pair of Red Dragons were a pung, +1 faan"). Also a reference page of all 33 scoring hands with
  example hands.
- **Rank (段):** 10 kyu up to 10 dan, rises and falls with game results, harder opponents earn more, kyu ranks can't drop.
  Saved on the device with lesson progress, settings and game history. Training-view games don't count.
- **Tiles:** all 144 drawn in code (SVG) with real Chinese text using a bundled Noto Serif TC subset, so characters
  look right on every device offline. Optional corner labels ("5D") for beginners, on by default.

## Rules decisions (details and sources in `docs/RULES-HK.md`)

Checked against Wikipedia's Hong Kong scoring article, HK01, Sing Tao (星島), Sloperama, Tabletopia, Mahjong4Friends,
Sparrow's Nest and MahjongTime. Where sources disagree:
- **Minimum 3 faan** to win (the usual HK table). You can choose 0 or 1 in Play setup and Settings; I'd suggest **1** for
  your first family games.
- **Limit 10 faan**, half-spicy (半辣) points table. Limit hands score only the limit, nothing added.
- **Discarder pays all** on a discard win; on a self-drawn win each other player pays half. A shared option exists.
- Values: all one suit 7, mixed one suit 3, all pungs 3, small three dragons 5, great three dragons 8, small four winds 6.
- **Seven pairs is off** (not classic HK). Dealer stays after a dealer win and after a draw. East round only by default.
- Not built yet: liability (包) penalties, the 7-flower variant, the "can't claim a tile you just passed" rule.
- The engine keeps rules in a ruleset object (`src/engine/rules/hk.js`); `docs/ENGINE.md` lists what Riichi would add.

## What's rough

- Draws still happen at 3 faan (about 1 hand in 10 with Normal players, 1 in 5 with Easy). At 1 faan they're rare.
- On the play screen the table panels cover part of the 3D players; their faces are also shown in each
  player's header.
- The seated pose is set in code over the models' idle animation; from some angles hands and robes clip a little.
- The Suno tracks need downloading by you (above) before they play.
- Very small phones (under 360 px) get a two-row hand; landscape phones are cramped.
- The wall is shown as a count, not as four physical walls.
- The Claude page link hasn't been tried on a phone by me; if anything doesn't load there, use the local or hosted copy.
- How the team worked: four helper agents built engine, AI, lessons and interface. The AI and interface helpers
  stopped early on a usage limit; I finished the AI myself (its first version played badly and is now rebuilt and
  tested) and fixed integration bugs I found in browser play-tests.

## Questions for you

1. Minimum faan: games now start at 1 while you learn (decided 17 Dec 2026). Say if you want 3 back as the default.
2. Payment on a discard win: discarder pays all (current), or discarder pays double and others single?
3. Should seven pairs (七對子) be allowed as a house rule?
4. Do you want Riichi next, or more polish on HK first (saved games, liability rules)?
5. Where should it live: shall I set up a GitHub repo and Pages site so it installs on phones?

## Art to make in ChatGPT

All prompts are in **`chatgpt-art-prompts.md`**, ready to paste, each with size and exact file path. Every image
is optional. The teacher prompts are gone (he is now a 3D model). The two new ones (1 and 2) are painted
versions of the garden for the still-picture backdrop; the current stills are renders of the 3D scene.
After that: table felt and rosewood, home banner and silk background (shown when the garden is off),
menu icons, player emblems, app icon.

After adding files run `python3 assets/art/build-manifest.py` then `node assets/build-sw.cjs`
(or send them to me and I'll do it). No image should contain text; Chinese text is overlaid in code.
`assets/art/README.md` lists every file and where it shows.

## Where things are

`src/engine` rules and scoring · `src/ai` opponents and hints · `src/learn` lessons, glossary, guided game ·
`src/ui` screens, SVG tiles and the 3D garden (`garden3d.js` scene, `garden-weather.js` time and weather, `garden-props.js` scenery, `garden-audio.js` sounds and music, `music-panel.js` the ♪ panel) · `src/profile` profile and rank · `src/net` family table over the network · `docs/` rules, engine, ranking · `NOTES-*.md` each
area's notes · `CONTRACT.md` how the parts fit together ·
`assets/models` the four philosophers from AGORA · `assets/music` music list and Suno files · `dev/` test pages for the 3D scene (not needed to run the app).
