# Hong Kong Old Style Mahjong (香港麻雀 / 廣東牌): rules used by this app

This file records the rules the engine (`src/engine/rules/hk.js`) uses and where each one comes from.
HK Old Style ("HKOS") is a family of house rules, not one fixed standard. I checked the rules against
several sources (listed at the end). Where the sources disagree I used the most common convention
and, where that was cheap, made it a ruleset option. Each such decision is marked **Decision**.

Main sources (cited inline as [W], [WM], [SL], [TT], [HK01], [STH], [M4F], [SN], [MT]):

- [W] Wikipedia, *Hong Kong mahjong scoring rules*. https://en.wikipedia.org/wiki/Hong_Kong_mahjong_scoring_rules
- [WM] Wikipedia, *Mahjong* (general play, flowers, claiming, draws, dealer). https://en.wikipedia.org/wiki/Mahjong
- [SL] Sloperama (Tom Sloper), FAQ 17 on HK/Cantonese scoring. https://sloperama.com/mjfaq/mjfaq17.html
- [TT] Tabletopia rules for "Old Hong Kong Mahjong" (procedure, HKOS variants, three scoring tables). https://c.tabletopia.com/games/old-hong-kong-mahjong/rules/mahjong-rules/en
- [HK01] HK01 打麻雀教學 計番 (Hong Kong newspaper, Chinese). https://www.hk01.com/食玩買/859107/打麻雀教學-計番食胡組合-對對胡-混一色-大三元-大四喜幾多番
- [STH] 星島頭條 (Sing Tao, Hong Kong) 麻雀番數 guide. https://www.stheadline.com/lifetips/3315165/
- [M4F] Mahjong 4 Friends, HK Old Style guide. https://mahjong4friends.com/guides/hong-kong-old-style-mahjong-guide
- [SN] Sparrow's Nest HK League rules overview (PDF). https://cdn.shopify.com/s/files/1/0692/7918/7239/files/Sparrow_s_Nest_HK_League_Rules_Overview.pdf
- [MT] MahjongTime, Hong Kong rules. https://mahjongtime.com/Hong-Kong-Mahjong-Rules-4.html

I found no rules published online by a Hong Kong Mahjong Association. [W] mentions it once, saying it caps
Thirteen Orphans at 10 faan.

---

## 1. Equipment

- 144 tiles: 4 of each of the 34 playing kinds (9 × 3 suits, 4 winds, 3 dragons), plus 8 bonus tiles:
  4 flowers 梅蘭菊竹 and 4 seasons 春夏秋冬 [WM][TT].
- Bonus tiles are never part of a set. Flower/season *n* belongs to seat *n*: East 1, South 2, West 3, North 4 [TT][STH].

## 2. Seating, dealer and winds

- Four players. The dealer (莊家) is **East**. The others are South, West and North, in turn order [TT].
- Turn order is **counter-clockwise: East → South → West → North** [MT][M4F][WM]. In the engine, player *p+1* (mod 4) plays after player *p*.
- Each player's **seat wind** is their seat for the current hand. The **prevailing (round) wind** starts as East [WM][TT].

## 3. Dealing

- Each player gets 13 tiles. The dealer gets a 14th and starts by discarding (no draw) [TT][M4F][WM].
  The engine deals one tile at a time in turn order, then the dealer's 14th. Dealing in stacks of 4 does
  not change anything, because the wall is shuffled.
- **Flowers.** Any bonus tile dealt is put face up beside the player and replaced with a tile from the
  **back (end) of the wall**. Replacements repeat while more bonus tiles appear [WM][TT][SN][M4F].
  **Decision:** players replace in turn order, dealer first. Each player replaces all of their own flowers
  before the next player starts. [SN] restarts the cycle from East after every flower. The result is the
  same unless the wall runs out.
- **Decision — dead wall:** `deadWall: 0`. Play continues until the whole wall is used, as in [SN].
  Replacement tiles come from the end of the same wall. Some tables keep 14 tiles back; set `deadWall: 14` for that.

## 4. A turn

1. **Draw** the next tile from the front of the wall. A flower or season is set aside and replaced from the back
   (this can repeat) [WM].
2. You may then declare a **concealed kong** (4 of a kind from your own hand) or an **add-to-pung kong**
   (add a drawn 4th tile to your exposed pung). Each kong is followed by a replacement draw from the back of
   the wall, and you may kong again [TT][M4F]. You cannot kong if no tile is left for the replacement [TT].
3. You may **declare a win** (self-drawn, 自摸) if the hand is complete and worth at least the minimum faan.
4. Otherwise **discard** one tile face up.

## 5. Claiming a discard

- **Chow** (run of 3, 上): only the **next player in turn order** may chow, i.e. from the player before them [WM][MT][TT][M4F].
- **Pung** (3 of a kind, 碰) and **exposed kong** (槓): from **any** player [MT][M4F].
- **Win** (食糊) on a discard: from any player [M4F].
- **Priority: win > pung/kong > chow** [MT][M4F][TT][SN][WM]. Only one player can hold the two or three tiles
  needed for a pung/kong of a given tile, so pung and kong never compete.
- **Multiple winners — head bump (截糊):** only the claimant **nearest in turn order after the discarder** wins
  [TT (HKOS)][M4F][MT]. [WM] confirms that HK play allows only one winner per discard. [TT] notes a Thirteen
  Orphans exception. **Decision:** no exception.
- After a pung or chow you must discard. You did not draw, so you cannot declare a kong or self-drawn win.
  An exposed kong from a discard gets a replacement draw.
- **Decision — last discard:** once the wall is empty, the final discard may only be claimed for a **win**
  (no pung/chow/kong), as in [SN].
- A pair may be made from a discard only when it completes a winning hand [MT]. This follows from the rules above.
- **Not implemented:** the "missed tile" rule (after passing a tile you may not claim the same tile again before your next
  draw) [TT][SL comment]. It is a known gap, harmless for a family app.

## 6. Robbing the kong (搶槓)

When a player adds a 4th tile to their exposed pung, any other player who can win with that tile may take it
(+1 faan) [TT][W][WM]. The robbed pung stays a pung. The kong-maker pays as if they had discarded the tile.
**Decision:** a concealed kong cannot be robbed (`robConcealedKong: false`). Some tables let a Thirteen Orphans
hand rob it.

## 7. End of a hand

- **Win:** four sets plus a pair (14 tiles, plus one for each kong) [MT][TT], or Thirteen Orphans, or Seven
  Pairs if that option is on (see §9).
- **Exhaustive draw (流局 / 和局):** if the wall runs out and nobody has won, nobody pays [TT][M4F][SN].
  This includes the case where a flower is drawn and no replacement tile is left [SN].
- **All eight flowers (八仙過海):** collecting all 8 bonus tiles is an immediate self-drawn limit win. This is a
  common custom rule [W][STH]. Option `eightFlowersWin` (default on). The 7-flower "花糊 / 七搶一" variant
  ([W][STH][SN]) is **not implemented**.

## 8. Dealer rotation and game length

- **Dealer wins → the dealer stays (連莊)** [TT][MT][WM].
- **Draw → the dealer stays.** This is the default (`dealerRepeatOnDraw: true`) [WM: "an extra hand is played …
  the dealer stays the same"][TT]. Turn it off and the dealer passes after a draw.
- Otherwise the dealer passes to the next player (the old South becomes East) and all seat winds move on [TT][MT].
- When the deal comes back to the first dealer, the prevailing wind moves to the next wind, E → S → W → N [TT][MT][WM].
- **Game length:** `length: 'east'` plays the East round only (at least 4 hands; this is the default) or
  `'full'` for all four rounds (at least 16 hands) [MT]. `maxHands` is an optional safety cap.

## 9. Scoring: faan (番)

A winning hand's faan is the sum of every item that applies, apart from the exclusions below. **Limit hands**
are different: only the single highest limit item counts, and nothing else is added [W].

**Decision — values:** I used the values in Wikipedia's table [W]. Where Chinese-language Hong Kong sources
disagree, I checked them [HK01][STH]: 清一色 7, 大三元 8, 小三元 5, 對對糊 3 and 混一色 3 match. [SL]/[TT] give
older or other values (pure hand 6, little dragons 4). Where they differ, I note it in the table.

### 9.1 Items

| ID | English | 中文 | Faan | Definition | Beginner explanation | Sources |
|---|---|---|---|---|---|---|
| `chicken` | Chicken hand | 雞糊 | 0 | A complete hand with no scoring items. Only legal when min faan = 0. | Complete, but nothing special. | [W][STH] |
| `selfDrawn` | Self-drawn | 自摸 | 1 | Winning tile drawn by the winner, including replacement tiles. | You drew the winning tile yourself. | [W][HK01][SL] |
| `concealedHand` | Concealed hand | 門前清 | 1 | No exposed melds (concealed kongs allowed). Not given to special/limit shapes. | You never called pung or chow. | [W][HK01] |
| `allChows` | All chows | 平糊 | 1 | All four sets are chows. **Decision:** the pair is unrestricted, as in [W]. Some tables also require no flowers. | Every set is a run. | [W][HK01][TT] |
| `allPungs` | All pungs | 對對糊 | 3 | All four sets are pungs/kongs. | Every set is 3 (or 4) of a kind. | [W][HK01][STH] |
| `mixedOneSuit` | Mixed one suit | 混一色 | 3 | One suit plus honours (at least one honour). | One suit with winds/dragons. | [W][HK01][STH] |
| `allOneSuit` | All one suit | 清一色 | 7 | One suit only. Replaces mixed one suit. ([SL]/[TT]: 6) | Only one suit. | [W][HK01][M4F] |
| `mixedOrphans` | Mixed terminals & honours | 混么九 (花么九) | 1 | Only 1s, 9s and honours, with both present. Always also all pungs, so 4 in total. | 1s, 9s and honours only. | [W] |
| `dragonPung` | Dragon pung | 三元牌 / 番子 | 1 each | Each pung/kong of 中, 發 or 白. | A dragon pung always scores. | [W][HK01][STH] |
| `seatWind` | Seat wind pung | 門風 | 1 | Pung/kong of your own seat wind. | The wind of your seat. | [W][HK01] |
| `roundWind` | Prevailing wind pung | 圈風 | 1 | Pung/kong of the round wind. Scores together with seatWind when they are the same wind (double wind = 2). | The wind of the round. | [W][HK01] |
| `smallThreeDragons` | Small three dragons | 小三元 | 5 | Two dragon pungs plus a pair of the third. 5 **includes** the dragon pungs, which are not added again. | 2 dragon pungs + a dragon pair. | [W] (3+2) [HK01][STH] (5) [M4F] |
| `greatThreeDragons` | Great three dragons | 大三元 | 8 | All three dragon pungs. 8 includes the dragon pungs. ([SL]/[TT]: limit) | All three dragons. | [W] (5+3) [HK01][M4F] |
| `smallFourWinds` | Small four winds | 小四喜 | 6 | Three wind pungs plus a pair of the fourth. Wind pungs are not added. ([STH]/[TT]: limit) | 3 wind pungs + a wind pair. | [W][HK01] |
| `noFlowers` | No flowers | 無花 | 1 | No bonus tiles. | No flowers or seasons. | [W][HK01][STH][M4F] |
| `ownFlower` | Own flower | 正花 | 1 | The flower numbered for your seat. Not counted if you hold all 4 flowers. | Your seat's flower. | [W][STH][SN] |
| `ownSeason` | Own season | 正花 | 1 | The season numbered for your seat. Not counted if you hold all 4 seasons. | Your seat's season. | [W][STH][SN] |
| `flowerSet` | Set of four flowers/seasons | 一台花 | 2 each | All 4 flowers, or all 4 seasons. Replaces the own flower of that set. ([SL]: 1–3) | A full set of flowers. | [W][HK01][STH][SN] |
| `lastTile` | Win on the last tile | 海底撈月 | 1 | Win on the last wall tile, or on the discard made after it. ([HK01]: 2 including self-drawn) | Won with the last tile. | [W][TT] |
| `kongReplacement` | Win on a replacement | 槓上開花 | 1 | Self-drawn win on a replacement tile after a kong, or after a flower (option `flowerReplacementWin`, default on per [W]). Also scores self-drawn. | The spare tile won it. | [W][STH][TT] |
| `doubleKong` | Kong upon kong | 槓上槓 | 8 | Win on the replacement after a kong that was itself made from a replacement. Replaces kongReplacement. | Two kongs in a row, then won. | [W][HK01] |
| `robbingKong` | Robbing the kong | 搶槓 | 1 | Win on a tile added to a pung to make a kong. | You stole the kong tile. | [W][STH][TT] |
| `sevenPairs` | Seven pairs | 七對子 | 4 | 7 different pairs. **Option, default off.** Not listed by the HK sources [HK01][STH][M4F][SL], and [W] marks it as a variant. A kong does not count as two pairs. | Seven pairs (a house rule). | [W][TT] |
| **Limit hands** | | | | *Only the highest limit item scores, with nothing else added.* | | |
| `allHonours` | All honours | 字一色 | 10 | Winds and dragons only. | No numbers at all. | [W][M4F] |
| `allTerminals` | All terminals | 清么九 | 10 | 1s and 9s only. | Only 1s and 9s. | [W][TT] |
| `fourConcealedPungs` | Four concealed pungs | 坎坎糊 / 四暗刻 | 10 | Four self-made pungs/kongs. A discard may only complete the pair. | Four hidden pungs. | [W][TT] |
| `nineGates` | Nine gates | 九蓮寶燈 / 九子連環 | 10 | Concealed 1112345678999 in one suit plus any tile of that suit. **Decision:** the 13 tiles before the winning tile must form the pattern. | The "nine lanterns". | [W][TT] |
| `greatFourWinds` | Great four winds | 大四喜 | 13 | Four wind pungs. | All four winds. | [W][TT] |
| `fourKongs` | Four kongs | 十八羅漢 | 13 | Four kongs + a pair. | "Eighteen arhats". | [W][STH] |
| `thirteenOrphans` | Thirteen orphans | 十三么 | 13 | One of each terminal and honour plus a duplicate. (HKMA per [W]: 10) | All 13 "end" tiles + 1. | [W][M4F][TT] |
| `heavenly` | Heavenly hand | 天糊 | 13 | The dealer wins on the initial deal, before any discard or kong. | Dealt a winning hand. | [W][TT] |
| `earthly` | Earthly hand | 地糊 | 13 | A non-dealer wins on the dealer's first discard, before any claim. | Won on the first discard. | [W] |
| `eightFlowers` | All eight flowers | 八仙過海 (大花糊) | 13 | Hold all 8 bonus tiles: instant self-drawn win. Option. | Every flower and season. | [W][STH][SN] |

Every item is also available as data, with a tested example hand: `HK_RULES.scoringItems` (the active items)
or `HK_SCORING_ITEMS` (all of them). Each has `{ id, name, zh, faan, limit, group, definition, explain, example, exampleInput }`.

### 9.2 Which items combine

- All one suit replaces Mixed one suit. Great three dragons replaces Small three dragons and Dragon pung.
  Small three dragons replaces Dragon pung. Small four winds replaces Seat wind and Prevailing wind.
  Kong upon kong replaces Win on a replacement. Set of four replaces Own flower/season for that set.
- Mixed terminals & honours always comes with All pungs (1 + 3).
- Seat wind + prevailing wind of the same wind = 2 faan (double wind) [W].
- Self-drawn is added to Win on a replacement, Kong upon kong and Win on the last tile [W].
- **Limit hands** earn no other faan. If a hand meets several limit criteria, only the highest counts [W].
  This app also adds no self-drawn, concealed or flower faan to a limit hand, which only matters when `maxFaan` > 10.
- Concealed hand is not given to Seven pairs or to limit shapes [W].
- **Decision:** flower faan (no flowers, own flower, set of four) **count toward the minimum**, as in [HK01] and [STH].
  [TT] says flowers do not count; that is not offered as an option.
- When a hand can be split into sets in several ways, the engine scores every split and keeps the
  highest. For a discard win it also tries every set the winning tile could have completed.

### 9.3 Minimum faan (起糊)

`minFaan`, default **3** (三番起糊), the usual Hong Kong standard [W][SL][M4F][SN][STH]. Family games may use 0
(雞糊 allowed, called 跑馬仔 in [STH]) or 1. The UI exposes this as a setting. A hand below the minimum is **not
a legal win**: `legalActions` does not offer it. `game.whyCannotWin(p)` / `game.winCheck(p)` explain why.
Wrong-win (詐糊) penalties are not needed, because the app never lets you declare a false win.

### 9.4 Limit (爆棚 / 滿糊)

`maxFaan`, default **10**. [W] says 10 is "a common ceiling", and [SN] and [STH] use 8 or 10. 13 is [W]'s
absolute maximum and is available as an option, and so is 8. Any total over the cap is capped. With the default
of 10, every limit hand pays the 10-faan amount. `result.limit` is true when the cap is reached.

### 9.5 Points and payments

Base points by faan [W]:

| Faan | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Half spicy 半辣** (default) | 1 | 2 | 4 | 8 | 16 | 24 | 32 | 48 | 64 | 96 | 128 | 192 | 256 | 384 |
| Full spicy 全辣 (`'fullSpicy'`) | 1 | 2 | 4 | 8 | 16 | 32 | 64 | 128 | 256 | 512 | 1024 | 2048 | 4096 | 8192 |

`pointsTable` may also be a custom array.

Who pays [W]:

- **Discard win, `payment: 'discarderPaysAll'` (default, 全銃 / 包):** the discarder pays the whole table amount P.
- **Discard win, `payment: 'halfShared'`:** the discarder pays P/2 and each of the other two pays P/4 [W].
- **Self-drawn:** each of the three others pays P/2, so the winner receives 1.5 × P [W] (example: 3 faan = 8 →
  4 from each). [SN]'s table shows the same ratio (self-draw 4×3 against discard 8 at 3 faan).
- Robbing the kong: the kong-maker pays as the discarder.
- Scores are zero-sum. They start at `startingScore` (default 0), so the running scores are net results.
  A self-drawn chicken hand pays 0.5 each, the only fractional amount.
- **Not implemented:** liability penalties (包自摸 / 十二張, 大三元 liability, 五子包生) [W][SN]. They are a known
  gap and could be added through the `settle` hook.
