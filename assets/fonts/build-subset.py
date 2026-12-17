#!/usr/bin/env python3
"""Subset Noto Serif TC (OFL) to just the Chinese characters this app uses.

Usage:  python3 assets/fonts/build-subset.py /path/to/NotoSerifTC[wght].ttf
Source: https://github.com/google/fonts/tree/main/ofl/notoseriftc  (licence: assets/fonts/OFL.txt)
Scans src/**, index.html and docs for CJK characters, plus a base set, and writes
assets/fonts/mj-serif-tc.woff2 (variable weight axis kept).  Re-run after adding Chinese text.
"""
import sys, re, pathlib
from fontTools import subset
from fontTools.ttLib import TTFont

root = pathlib.Path(__file__).resolve().parents[2]
BASE = ("一二三四五六七八九十萬東南西北中發白梅蘭菊竹春夏秋冬筒索條麻雀將牌風龍花季"
        "初段級名人天地和胡糊自摸碰槓吃食番圈門清平對對碰混一色清一色姨教學玩計分設定排位")
chars = set(BASE)
pat = re.compile(r'[　-〿㐀-䶿一-鿿豈-﫿＀-￯]')
for p in list(root.glob('src/**/*.js')) + list(root.glob('assets/music/*.json')) + [root / 'index.html'] + list(root.glob('src/**/*.md')):
    try:
        chars.update(pat.findall(p.read_text(encoding='utf-8')))
    except Exception:
        pass
text = ''.join(sorted(chars))
print(len(text), 'characters:', text)
src = sys.argv[1]
font = TTFont(src)
opts = subset.Options()
opts.flavor = 'woff2'
opts.layout_features = ['*']
opts.name_IDs = ['*']
opts.notdef_outline = True
sub = subset.Subsetter(opts)
sub.populate(text=text + '0123456789')
sub.subset(font)
# rename family so it never clashes with an installed Noto Serif TC
for rec in font['name'].names:
    if rec.nameID in (1, 4, 16):
        rec.string = 'MJ Serif TC'
out = root / 'assets/fonts/mj-serif-tc.woff2'
font.flavor = 'woff2'
font.save(out)
print('wrote', out, out.stat().st_size, 'bytes')
