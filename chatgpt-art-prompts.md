# Art prompts for ChatGPT (image generation)

Every picture in the app already has a hand-drawn CSS/SVG fallback, so these are optional upgrades.
Paste one prompt at a time. Save each result at the **target path**, at the **exact size** listed
(resize/crop if the generator gives something else; export PNG with transparency where it says so, otherwise
WebP or PNG). Then run `python3 assets/art/build-manifest.py` so the app knows the file exists, and
`node assets/build-sw.cjs` so it is cached for offline use.

**Tiles are never generated as images** — they are drawn in code with real Chinese text.

All prompts share one style so the set looks consistent:

> **House style:** refined contemporary illustration inspired by traditional Chinese gongbi painting and
> lacquerware — warm ivory and silk tones, cinnabar red, aged jade green, deep rosewood brown, small
> touches of gold leaf; soft ink-brush linework, subtle paper or silk grain; calm, elegant and warm;
> not kitsch, not neon, not glossy 3D, no photorealism.

**The teacher is no longer drawn.** Master Kong (Confucius) and the three opponents are the 3D philosopher
models from your AGORA pack, so the old Auntie Mei prompts (1–10) are gone. Their portraits in
`assets/portraits/` are rendered from those models.

The art below only shows when the living garden is set to **Still picture** or **Off** (Settings → Garden
backdrop), or on phones that are too slow for 3D.

## 1. Painted garden, wide (still backdrop for computers and tablets)
**Target:** `assets/garden/garden-wide.webp` · **1600 × 1000 px** (8:5, landscape) · opaque
> A classical Chinese garden at golden dusk, seen from the shore: a red-lacquered hexagonal pavilion with a sweeping black tiled roof and gold finial stands in the middle of a calm pond, reached by a red zig-zag bridge from the lower left. Inside the pavilion, a small square table with four tiny robed figures seated around it (seen from a distance, no faces in detail). Large lily pads and pink lotus flowers float on jade-green water with soft ripples and orange koi. Weeping willows and bamboo on the banks, a white garden wall with a round moon gate, red maples and plum blossom, misty blue mountains and a pale peach sky behind. Round red paper lanterns glow at the pavilion's corners. Keep the pavilion in the upper middle; the lower 45% of the image is calm water because menus are shown on top of it. Style: refined contemporary illustration inspired by gongbi painting and blue-green landscape painting, soft ink-brush lines, warm ivory, cinnabar, jade and rosewood palette with tiny gold accents, gentle and elegant, not kitsch, not glossy 3D. 1600×1000 pixels. No text, no letters, no Chinese characters, no seals, no writing anywhere in the image.

## 2. Painted garden, tall (still backdrop for phones)
**Target:** `assets/garden/garden-tall.webp` · **900 × 1600 px** (9:16, portrait) · opaque
> The same classical Chinese garden scene as a tall portrait composition: the red-lacquered hexagonal pavilion with a black sweeping roof sits in the upper third, on a calm jade-green pond with lily pads, pink lotus and orange koi; a red zig-zag bridge enters from the left; willows, bamboo, a white wall with a round moon gate and misty mountains under a peach dusk sky behind. The lower 60% is mostly calm water with a few lily pads because menus are shown on top. Same style as prompt 1: gongbi-inspired, soft ink-brush lines, ivory, cinnabar, jade and rosewood with tiny gold accents, elegant, not glossy 3D. 900×1600 pixels. No text, no letters, no Chinese characters, no seals, no writing anywhere in the image.

After saving these two, run `node assets/build-sw.cjs` (no manifest step needed: they replace the rendered
stills I made from the 3D scene).

## 11. Home banner background
**Target:** `assets/art/bg-home.webp` · **1600 × 600 px** (8:3, landscape) · opaque
> A wide decorative banner background: deep rosewood-brown lacquer surface with a soft warm glow from the upper right, delicate gold-leaf auspicious clouds (xiangyun) drifting across the right half, a faint carved lattice-window pattern at the edges, a few plum blossoms on a thin ink-brush branch entering from the right edge. The left 45% stays calm, dark and uncluttered because a title and a red seal are overlaid there in code. Style: refined contemporary illustration inspired by Chinese lacquerware and gongbi painting, subtle silk grain, elegant, not kitsch, not neon. 1600×600 pixels. No text, no letters, no Chinese characters, no seals, no writing anywhere in the image.

## 12. Silk page background (tileable)
**Target:** `assets/art/bg-silk.webp` · **1024 × 1024 px** (1:1), **seamlessly tileable** · opaque
> A seamless, tileable texture of pale warm ivory silk with a very faint woven grain and an extremely subtle tone-on-tone pattern of small auspicious clouds, low contrast so dark text stays perfectly readable on top. Colour around #f6efe0. Even lighting, no vignette, no shadows, edges must tile seamlessly in both directions. 1024×1024 pixels. No text, no letters, no Chinese characters, no writing anywhere in the image.

## 13. Table felt (tileable)
**Target:** `assets/art/table-felt.webp` · **1024 × 1024 px** (1:1), **seamlessly tileable** · opaque
> A seamless, tileable texture of deep jade-green mahjong table felt (around #1f5945), soft fine fibres, very subtle tone variation, matte, evenly lit, no vignette, no objects. Edges must tile seamlessly in both directions. Calm and elegant, mid-dark so ivory tiles stand out. 1024×1024 pixels. No text, no letters, no Chinese characters, no writing anywhere in the image.

## 14. Rosewood surround (tileable)
**Target:** `assets/art/table-rosewood.webp` · **1024 × 1024 px** (1:1), **seamlessly tileable** · opaque
> A seamless, tileable texture of dark polished Chinese rosewood (deep red-brown, around #3a1a12) with fine natural wood grain running horizontally and a soft lacquer sheen, evenly lit, no vignette, no carvings. Edges must tile seamlessly in both directions. 1024×1024 pixels. No text, no letters, no Chinese characters, no writing anywhere in the image.

## 15. Menu icon — Learn
**Target:** `assets/art/menu-learn.png` · **512 × 512 px** (1:1) · **transparent background**
> A single small emblem: an open traditional thread-bound book with a calligraphy brush resting across it and a tiny sprig of plum blossom, viewed slightly from above. House style: refined gongbi-inspired illustration, soft ink lines, ivory pages, cinnabar and jade accents, tiny gold details. Centred with generous padding, fully transparent background, no circle or frame behind it. 512×512 pixels. No text, no letters, no Chinese characters, no writing on the pages — the pages are blank or show only abstract wavy brush strokes.

## 16. Menu icon — Play
**Target:** `assets/art/menu-play.png` · **512 × 512 px** · **transparent background**
> A single small emblem: three blank ivory mahjong tiles with jade-green backs, standing in a gentle fan, plus two small dice, viewed slightly from above. The tile faces are completely blank (the real tile faces are drawn by the app). House style: refined gongbi-inspired illustration, soft ink lines, ivory / jade / cinnabar palette, tiny gold details. Centred with generous padding, fully transparent background, no frame. 512×512 pixels. No text, no letters, no Chinese characters, no symbols or pips on the tiles, no writing anywhere.

## 17. Menu icon — Scoring helper
**Target:** `assets/art/menu-scoring.png` · **512 × 512 px** · **transparent background**
> A single small emblem: a small traditional wooden Chinese abacus (suanpan) with red and jade-green beads in a rosewood frame, slightly angled. House style: refined gongbi-inspired illustration, soft ink lines, warm rosewood, cinnabar and jade palette, tiny gold details. Centred with generous padding, fully transparent background, no frame. 512×512 pixels. No text, no letters, no Chinese characters, no numbers, no writing anywhere in the image.

## 18. Menu icon — Profile & rank
**Target:** `assets/art/menu-profile.png` · **512 × 512 px** · **transparent background**
> A single small emblem: a round gold medal with a plain polished centre and a raised border of tiny auspicious clouds, hanging from a short cinnabar-red silk ribbon. House style: refined gongbi-inspired illustration, soft ink lines, gold leaf, cinnabar and jade accents. Centred with generous padding, fully transparent background, no frame. 512×512 pixels. The medal centre is left plain — no text, no letters, no Chinese characters, no numbers, no writing anywhere in the image.

## 19. Menu icon — Settings
**Target:** `assets/art/menu-settings.png` · **512 × 512 px** · **transparent background**
> A single small emblem: a round carved rosewood lattice window (Chinese garden window) with a geometric fretwork pattern and a small jade disc at the centre. House style: refined gongbi-inspired illustration, soft ink lines, warm rosewood, jade and gold accents. Centred with generous padding, fully transparent background, no frame. 512×512 pixels. No text, no letters, no Chinese characters, no writing anywhere in the image.

## 20–27. Player emblems (avatars)
Each **256 × 256 px** (1:1), a **circular emblem filling the canvas with transparent corners**. Use this prompt, replacing SUBJECT and FILE:
> A circular emblem medallion, 256×256 pixels, the circle filling the canvas, transparent outside the circle. Inside: SUBJECT on a soft pale ivory-silk background, with a thin gold rim. House style: refined contemporary gongbi-inspired illustration, soft ink-brush lines, ivory, cinnabar red, aged jade green and rosewood palette with tiny gold accents, calm and elegant, simple and readable at small sizes. No text, no letters, no Chinese characters, no writing anywhere in the image.

| # | FILE (target path) | SUBJECT |
|---|---|---|
| 20 | `assets/art/avatar-plum.png` | a branch of red plum blossoms |
| 21 | `assets/art/avatar-orchid.png` | a purple orchid with long arching leaves |
| 22 | `assets/art/avatar-chrysanthemum.png` | a golden chrysanthemum flower |
| 23 | `assets/art/avatar-bamboo.png` | two green bamboo stalks with leaves |
| 24 | `assets/art/avatar-crane.png` | a red-crowned crane in flight |
| 25 | `assets/art/avatar-carp.png` | an orange koi carp swimming |
| 26 | `assets/art/avatar-moon.png` | a pale gold full moon over gentle ink-wash hills |
| 27 | `assets/art/avatar-teapot.png` | a small blue-and-white porcelain teapot (plain patterns only) |

## 28. App icon (optional painted version)
**Target:** `assets/art/app-icon.png` · **1024 × 1024 px** (1:1) · opaque, full bleed
> An app icon: a single ivory mahjong tile with a jade-green back, standing upright and centred on a deep rosewood-brown lacquer background with a soft warm glow and a thin gold-leaf border inset from the edges. The tile face is completely blank (the red character is added in code). Keep all important content inside the central 80% (safe zone for rounded/maskable icons). House style: refined gongbi-inspired illustration, soft ink lines, ivory / jade / rosewood / gold palette. 1024×1024 pixels. No text, no letters, no Chinese characters, no symbols on the tile, no writing anywhere in the image.
*(The installed-app icons in `assets/icons/` are generated from SVG by `node assets/icons/make-icons.cjs`; to use a
painted icon instead, add the red 中 on the blank tile in an editor and export 192/512 px versions over those files.)*
