#!/usr/bin/env python3
"""Pictures of the scenes (2400x1350 PNG, taken from Fragma UI, MIT) -> public/looks/<slug>.webp + scenes.json with what build.mjs must know:
the colour at the foot of the picture, and the darkest and lightest colours behind the greeting and anywhere.
  python3 scenes.py DIR_WITH_PNG       (only needed when a scene is added or taken again; pictures that are not in DIR stay as they are)"""
import json, os, re, sys
from multiprocessing import Pool
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../public/looks'); os.makedirs(OUT, exist_ok=True)
specs = open(os.path.join(HERE, 'specs.mjs')).read()
rows = [(m[1], m[0]) for m in re.finditer(r"\{ k: '(\w+)'.*", specs)]
def field(line, k, d=None):
    m = re.search(r"\b%s: ('([^']*)'|[-\d.]+)" % k, line); return d if not m else m[2] if m[2] is not None else float(m[1])
hexs = lambda c: '#%02x%02x%02x' % tuple(int(round(v)) for v in c)
def ends(im):
    """the darkest and the lightest colour, half a pixel in a hundred left out at each end"""
    px = sorted(im.getdata(), key=lambda c: .2126 * (c[0] / 255) ** 2.2 + .7152 * (c[1] / 255) ** 2.2 + .0722 * (c[2] / 255) ** 2.2); n = len(px)
    mean = lambda q: hexs([sum(c[i] for c in q) / len(q) for i in range(3)])
    return [mean(px[int(n * a):int(n * b) + 1]) for a, b in ((.005, .02), (.98, .995))]
def one(row):
    key, line = row; s = field(line, 's')
    if s.startswith('css:') or not os.path.exists(os.path.join(sys.argv[1], s + '.png')): return
    big = Image.open(os.path.join(sys.argv[1], s + '.png')).convert('RGB'); a = big.resize((400, 225), Image.LANCZOS)
    y, x = field(line, 'y'), field(line, 'x', .5)
    f = os.path.join(OUT, s + '.webp')
    big.resize((1920, 1080), Image.LANCZOS).save(f, lossless=True, quality=100, method=6)   # flat colour stays sharp and is smaller this way
    for size, q in (((1920, 1080), 74), ((1920, 1080), 52), ((1600, 900), 46)) if os.path.getsize(f) > 24_000 else ():
        big.resize(size, Image.LANCZOS).save(f, quality=q, method=6)
        if os.path.getsize(f) <= 130_000: break
    top = int((y or 0) * 225); phone = 400 * 393 / 852 * 9 / 16; left = int((400 - phone) * x)
    foot = sorted(a.crop((0, 221, 400, 225)).getdata(), key=sum)
    return key, os.path.getsize(f) // 1024, {'ground': hexs(foot[len(foot) // 2]), 'greet': [*ends(a.crop((0, top, 150, top + 27))), *ends(a.crop((left, 0, left + int(phone * .8), 18)))], 'all': ends(a)}
with Pool(6) as p: got = [r for r in p.map(one, rows) if r]
was = json.load(open(os.path.join(HERE, 'scenes.json'))); new = {**was, **{k: v for k, _, v in got}}
json.dump({k: new[k] for k, _ in rows if k in new}, open(os.path.join(HERE, 'scenes.json'), 'w'), indent=0)
print(len(rows), 'looks,', len(got), 'pictures,', sum(k for _, k, _ in got), 'KB;', 'largest', sorted((k, n) for n, k, _ in got)[-5:])
