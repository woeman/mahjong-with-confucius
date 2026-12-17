#!/usr/bin/env python3
"""Regenerate assets/art/manifest.json from the image files present in assets/art/.
Run after adding or removing art:  python3 assets/art/build-manifest.py
(also re-run nothing else: sw.js precaches the files listed in the manifest at install time)."""
import json, pathlib
d = pathlib.Path(__file__).resolve().parent
files = sorted(p.name for p in d.iterdir() if p.suffix.lower() in ('.png', '.webp', '.jpg'))
(d / 'manifest.json').write_text(json.dumps({'files': files}, indent=1) + '\n')
print(len(files), 'art files:', ', '.join(files) or '(none)')
