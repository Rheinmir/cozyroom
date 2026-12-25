#!/usr/bin/env python3
"""The drawings of the look zen, ours from the first line: src/styles/worlds/zen-bg.svg, the raked garden, and zen-enso.svg, a circle in one stroke.
  python3 scripts/zen-art.py"""
import math
import random
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / 'src/styles/worlds'
W, H = 1920, 1080
SAND, LO, HI = '#e4e2d8', '#cbc8b8', '#f5f3ea'
# x, y, half width, half height, how large: 3 and 2 have moss
STONES = [(236, 884, 150, 92, 3), (392, 960, 62, 38, 1), (1688, 842, 128, 84, 3), (1560, 934, 74, 44, 2), (1806, 214, 84, 50, 2), (742, 1012, 40, 24, 1)]


def f(v): return f'{v:.1f}'.rstrip('0').rstrip('.')


def soft(points, closed):
    """A line through the middles of its points, so that it has no corner."""
    if closed: points = points + points[:2]
    mid = lambda a, b: ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    m = mid(points[0], points[1]); d = f'M{f(m[0])} {f(m[1])}'
    for a, b in zip(points[1:], points[2:]):
        m = mid(a, b); d += f'Q{f(a[0])} {f(a[1])} {f(m[0])} {f(m[1])}'
    return d + ('Z' if closed else '')


def stone(cx, cy, a, b, seed, n=11):
    r = random.Random(seed); pts = []
    for i in range(n):
        t = 2 * math.pi * i / n; k = 1 + r.uniform(-.09, .09); s = math.sin(t)
        pts.append((cx + a * k * math.cos(t), cy + b * k * (s if s < 0 else s * .62)))
    return soft(pts, True)


def garden():
    r = random.Random(7)
    wave = 'M-20 0' + ''.join(f'q60 {-7 if i % 2 else 7} 120 0' for i in range(17))
    o = (f'<defs><g id="r" fill="none" stroke-width="2.6"><path d="{wave}" stroke="{LO}"/><path d="{wave}" stroke="{HI}" transform="translate(0 3.2)"/></g>'
         '<g id="r5">' + ''.join(f'<use href="#r" y="{i * 15}"/>' for i in range(6)) + '</g>'
         '<linearGradient id="s" x1=".2" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#a3a59d"/><stop offset=".55" stop-color="#74776f"/><stop offset="1" stop-color="#4c4f49"/></linearGradient></defs>'
         f'<rect width="{W}" height="{H}" fill="{SAND}"/>' + ''.join(f'<use href="#r5" y="{i * 90 + 4}"/>' for i in range(12)))
    # the rings go round every stone; all of them first, so two stones that stand together share theirs
    o += '<g fill="none" stroke-width="2.6">'
    for cx, cy, a, b, n in STONES:
        for i in range(n * 2 + 2, 0, -1):
            y, rx, ry = cy + b * .18, a + 12 + i * 15, (b + 12 + i * 15) * .72
            if i == n * 2 + 2: o += f'<ellipse cx="{cx}" cy="{f(y)}" rx="{rx}" ry="{f(ry)}" fill="{SAND}"/>'
            o += f'<ellipse cx="{cx}" cy="{f(y)}" rx="{rx}" ry="{f(ry)}" stroke="{LO}"/><ellipse cx="{cx}" cy="{f(y + 3.2)}" rx="{rx}" ry="{f(ry)}" stroke="{HI}"/>'
    o += '</g>'
    for i, (x, y, a, b, n) in enumerate(STONES):
        o += f'<ellipse cx="{f(x + a * .1)}" cy="{f(y + b * .56)}" rx="{f(a * 1.04)}" ry="{f(b * .34)}" fill="#8f8c7c" opacity=".5"/>'
        if n > 1:
            for k in range(9):   # moss at its foot
                t = math.pi * (.1 + .8 * k / 8)
                o += f'<ellipse cx="{f(x + a * .97 * math.cos(t))}" cy="{f(y + b * .6 * math.sin(t))}" rx="{f(a * r.uniform(.12, .19))}" ry="{f(b * r.uniform(.1, .16))}" fill="{r.choice(("#6f8052", "#7f9160", "#5d6e45"))}"/>'
        o += f'<path d="{stone(x, y, a, b, i + 3)}" fill="url(#s)"/><path d="{stone(x - a * .16, y - b * .34, a * .62, b * .42, i + 20)}" fill="#fff" opacity=".1"/>'
        if n == 3: o += f'<path d="{stone(x + a * .3, y - b * .62, a * .42, b * .2, i + 31)}" fill="#7f9160"/><path d="{stone(x + a * .22, y - b * .68, a * .24, b * .1, i + 41)}" fill="#96a874"/>'
    # one leaf of a maple that is not there
    leaf = 'M0-20C2-12 4-10 12-15C10-7 11-5 19-5C13 0 12 3 15 9C8 6 4 7 1 12L2 24H-1L0 12C-4 7-8 6-15 9C-12 3-13 0-19-5C-11-5-10-7-12-15C-4-10-2-12 0-20Z'
    o += f'<g transform="translate(1398 1010) rotate(28) scale(1.15)"><path d="{leaf}" fill="#8f8c7c" opacity=".45" transform="translate(4 5)"/><path d="{leaf}" fill="#b9482c"/></g>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice">{o}</svg>\n'


def enso():
    """One stroke of a wet brush, made of hairs; they run dry one after another."""
    r = random.Random(4); o = ''
    for k in range(26):
        q = 78 + k * 1.05 + r.uniform(-.5, .5); a0 = -1.9 + r.uniform(-.05, .05); a1 = a0 + 5.35 + r.uniform(-.7, .34) * (1 if k % 3 else .3)
        pts = [(100 + (q + 2.4 * math.sin(t * 1.7)) * math.cos(t), 100 + (q * .97 + 2 * math.sin(t * 2.1 + 1)) * math.sin(t)) for t in (a0 + (a1 - a0) * i / 18 for i in range(19))]
        o += f'<path d="{soft(pts, False)}" stroke-width="{f(r.uniform(.8, 2))}" opacity="{f(r.uniform(.55, 1))}"/>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 -12 224 224"><g fill="none" stroke="#26241f" stroke-linecap="round" stroke-linejoin="round">{o}</g></svg>\n'


(OUT / 'zen-bg.svg').write_text(garden())
(OUT / 'zen-enso.svg').write_text(enso())
