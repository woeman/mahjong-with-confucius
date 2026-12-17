# assets/art — optional painted art

The app looks complete without any of these files: every slot has a CSS/SVG fallback drawn in code
(`src/ui/teacher.js`, `src/ui/decor.js`, `styles/*.css`). Drop a file in with the exact name below,
then run:

```sh
python3 assets/art/build-manifest.py   # tells the app which art files exist (assets/art/manifest.json)
node assets/build-sw.cjs               # adds them to the offline cache
```

The app looks up `<name>.webp`, then `.png`, then `.jpg`. Ready-to-paste generation prompts for every
file are in `/chatgpt-art-prompts.md` (prompt numbers in the last column). **No text in any image** —
all writing, Chinese characters and tile faces are drawn in code.

| File | Size (px) | Transparent | Used for | Prompt |
|---|---|---|---|---|
| `bg-home.webp` | 1600 × 600 | no | home screen banner (title overlaid on the left) | 11 |
| `bg-silk.webp` | 1024 × 1024, tileable | no | page background (tiled at 640 px) | 12 |
| `table-felt.webp` | 1024 × 1024, tileable | no | play table felt (tiled at 512 px) | 13 |
| `table-rosewood.webp` | 1024 × 1024, tileable | no | area around the play table | 14 |
| `menu-learn.png` | 512 × 512 | yes | home menu icon: Learn | 15 |
| `menu-play.png` | 512 × 512 | yes | home menu icon: Play | 16 |
| `menu-scoring.png` | 512 × 512 | yes | home menu icon: Scoring helper | 17 |
| `menu-profile.png` | 512 × 512 | yes | home menu icon: Profile & rank | 18 |
| `menu-settings.png` | 512 × 512 | yes | home menu icon: Settings | 19 |
| `avatar-plum.png` … `avatar-teapot.png` (8: plum, orchid, chrysanthemum, bamboo, crane, carp, moon, teapot) | 256 × 256 | corners | player emblem (Profile) | 20–27 |
| `app-icon.png` | 1024 × 1024 | no | source for a painted app icon (manual export to `assets/icons/`) | 28 |

The teacher (Master Kong) and the opponents are 3D models (`assets/models/`) with rendered portraits in
`assets/portraits/`, so there are no teacher images here any more. The two painted garden stills
(`assets/garden/garden-wide.webp`, `garden-tall.webp`, prompts 1 and 2) live outside this folder and need no manifest.
