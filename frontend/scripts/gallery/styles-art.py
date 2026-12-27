#!/usr/bin/env python3
"""The scenes of the styles of graphic design (Art Nouveau … Mid-century), all drawn here, nothing taken from anywhere.
  python3 styles-art.py DIR [slug …]     writes DIR/<slug>.svg, and DIR/<slug>.png for the two that are modelled; styles-shot.mjs turns the svg into png, scenes.py takes them over"""
import json, math, random, sys
from multiprocessing import Pool
from pathlib import Path
from PIL import Image
W, H = 1920, 1080
f = lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')
P = lambda pts, close=True: 'M' + 'L'.join(f'{f(x)} {f(y)}' for x, y in pts) + ('Z' if close else '')
polar = lambda cx, cy, r, a: (cx + r * math.cos(a), cy + r * math.sin(a))
def soft(p, close=True):
    q = p + p[:2] if close else p; m = lambda a, b: ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); s = m(q[0], q[1]); d = f'M{f(s[0])} {f(s[1])}'
    for a, b in zip(q[1:], q[2:]): e = m(a, b); d += f'Q{f(a[0])} {f(a[1])} {f(e[0])} {f(e[1])}'
    return d + ('Z' if close else '')
def path(d, fill='none', **k): return f'<path d="{d}" fill="{fill}"' + ''.join(f' {a.replace("_", "-")}="{v}"' for a, v in k.items()) + '/>'
def rect(x, y, w, h, fill, **k): return f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" fill="{fill}"' + ''.join(f' {a.replace("_", "-")}="{v}"' for a, v in k.items()) + '/>'
def circ(x, y, r, fill='none', **k): return f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r)}" fill="{fill}"' + ''.join(f' {a.replace("_", "-")}="{v}"' for a, v in k.items()) + '/>'
def lin(i, stops, x2=0, y2=1): return f'<linearGradient id="{i}" x2="{x2}" y2="{y2}">' + ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops) + '</linearGradient>'
def grain(i, freq, amount, octaves=3, seed=2): return f'<filter id="{i}" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="{freq}" numOctaves="{octaves}" seed="{seed}"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  {amount} 0 0 0 {-amount * .42:.2f}"/></filter>'
SHADE = '<filter id="sh" x="-.1" y="-.1" width="1.2" height="1.25"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#000" flood-opacity=".34"/></filter>'

def artnouveau():
    r = random.Random(3); G, D, O = '#b98a3c', '#39594a', '#f3ead2'
    o = f'<defs>{lin("g", [(0, "#f6eed9"), (1, "#e4d6b2")])}{lin("gl", [(0, "#d9b25e"), (.5, "#a97a2e"), (1, "#e0bd6c")], 1, 1)}</defs>' + rect(0, 0, W, H, 'url(#g)')
    # the halo that stands behind a figure of Mucha
    o += circ(960, 560, 560, '#dfe0bf') + circ(960, 560, 560, stroke='url(#gl)', stroke_width=7) + circ(960, 560, 500, '#ecdfb8', stroke='url(#gl)', stroke_width=5)
    for i in range(36):
        a = i * math.pi / 18; x, y = polar(960, 560, 530, a); o += f'<g transform="translate({f(x)} {f(y)}) rotate({i * 10 + 90})">' + path('M0-19C9-9 12 4 0 18C-12 4-9-9 0-19Z', '#c96f4a' if i % 2 else '#6f8f6a', stroke=G, stroke_width=2) + circ(0, 3, 3.4, O) + '</g>'
    def side():
        s = ''
        stems = ['M-40 1120C120 960 40 760 170 640S330 380 180 220S40 60 210 -30', 'M60 1120C240 1000 150 820 290 700S400 520 310 420', 'M-40 860C60 800 100 700 60 560S70 330 20 200']
        for k, d in enumerate(stems): s += path(d, stroke=D, stroke_width=17 - k * 4, stroke_linecap='round') + path(d, stroke='#8fa877', stroke_width=5 - k, stroke_linecap='round') 
        curl = lambda x, y, rot, z, c: f'<g transform="translate({x} {y}) rotate({rot}) scale({z})">' + path('M0 0C70-10 130-70 110-130C95-172 40-160 48-122C54-96 86-102 82-122', stroke=c, stroke_width=9, stroke_linecap='round') + '</g>'
        for x, y, q, z in ((170, 640, -10, 1.15), (120, 880, 20, 1), (250, 420, -40, .9), (290, 700, 8, .8), (40, 520, 10, .8), (180, 220, 30, .85)): s += curl(x, y, q, z, D)
        leaf = lambda x, y, rot, z: f'<g transform="translate({x} {y}) rotate({rot}) scale({z})">' + path('M0 0C30-60 100-90 170-70C140-20 70 20 0 0Z', '#7f9c6b', stroke=D, stroke_width=5) + path('M8-3C60-30 110-55 160-67', stroke=D, stroke_width=3) + '</g>'
        for x, y, q, z in ((95, 930, 30, 1), (165, 660, 200, .9), (238, 470, 70, .85), (300, 640, -30, .75), (62, 600, -70, .8), (120, 160, 190, .9), (20, 1010, -20, 1.1)): s += leaf(x, y, q, z)
        def lily(x, y, rot, z, c, c2):
            g = f'<g transform="translate({x} {y}) rotate({rot}) scale({z})">'
            for a in (-62, 62, -31, 31, 0): g += f'<g transform="rotate({a})">' + path('M0 0C-34-40-32-104 0-150C32-104 34-40 0 0Z', c2 if abs(a) > 40 else c, stroke='#7a3b2c', stroke_width=4) + path('M0-12V-104', stroke='#7a3b2c', stroke_width=2, opacity=.6) + '</g>'
            return g + ''.join(path(f'M0 0Q{a}-60 {a * 1.7}-96', stroke=G, stroke_width=4) + circ(a * 1.7, -98, 6, '#e8b23c') for a in (-14, 0, 14)) + '</g>'
        s += lily(196, 232, 12, 1.12, '#f0c9a8', '#df9d7c') + lily(318, 424, 40, .95, '#f6dcc0', '#e5ad8b') + lily(22, 214, -16, .9, '#f0c9a8', '#df9d7c') + lily(205, 636, 62, .85, '#f6dcc0', '#e5ad8b')
        return s
    o += '<g id="s">' + side() + '</g><use href="#s" transform="translate(1920 0) scale(-1 1)"/>'
    return o + rect(14, 14, W - 28, H - 28, 'none', stroke='url(#gl)', stroke_width=5, rx=60) + rect(28, 28, W - 56, H - 56, 'none', stroke=D, stroke_width=2, rx=48)

def destijl():
    o = rect(0, 0, W, H, '#f4f2ec') + '<g transform="rotate(-45 960 540)">'   # a counter-composition: the grid is turned
    B, R, Y, G = '#1c3f94', '#c9191e', '#f3c71d', '#d9d7d0'
    X, Y0, r = [-420, -140, 60, 280, 530, 1180, 1460, 1700, 1940, 2300], [-700, -300, -110, 60, 480, 860, 1090, 1290, 1700], random.Random(30); last = ''
    for a, b in zip(X, X[1:]):
        for c, d in zip(Y0, Y0[1:]):
            u, v = (a + b) / 2 - 960, (c + d) / 2 - 540; dx, dy = (u + v) * .7071, (v - u) * .7071
            if abs(dx) < 480 or dx < -300 and dy < -300 or r.random() > .62: continue
            k = r.choice([q for q in (R, B, Y, G, R, Y) if q != last]); last = k; o += rect(a, c, b - a, d - c, k)
    for x in X[1:-1]: o += rect(x - 9, -700, 18, 2500, '#141414')
    for y in Y0[1:-1]: o += rect(-600, y - 9, 3200, 18, '#141414')
    return o + '</g>'

def memphis():
    r = random.Random(11); K = '#1b1730'; o = '<defs><pattern id="d" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="4.4" fill="#1b1730"/><circle cx="19" cy="19" r="4.4" fill="#1b1730"/></pattern><pattern id="s" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="18" fill="#1b1730"/></pattern><pattern id="g" width="64" height="64" patternUnits="userSpaceOnUse"><path d="M0 0H64M0 0V64" stroke="#8fd8c8" stroke-width="3"/></pattern></defs>' + rect(0, 0, W, H, '#c4f0e4') + rect(0, 0, W, H, 'url(#g)')
    o += circ(150, 900, 250, '#ff7fb5') + circ(200, 860, 250, 'url(#d)', opacity=.9) + path('M1500 1080L1920 560V1080Z', '#ffd23f') + path('M1560 1080L1920 640V1080Z', 'url(#s)') + circ(1790, 170, 190, '#6f5cff') + path('M1600 170A190 190 0 0 1 1980 170Z', '#ff8a4c') + rect(-40, 330, 210, 210, '#ffd23f', transform='rotate(18 60 430)') + rect(-10, 365, 210, 210, 'none', stroke=K, stroke_width=9, transform='rotate(18 60 430)')
    zig = lambda x, y, n, a, c, q=0, w=17: path(P([(x + i * a, y + (i % 2) * a) for i in range(n)], False), stroke=c, stroke_width=w, stroke_linejoin='round', stroke_linecap='round', transform=f'rotate({q} {x} {y})')
    wav = lambda x, y, n, a, c, q=0, w=19: path(f'M{x} {y}' + ''.join(f'q{a / 2} {-a if i % 2 else a} {a} 0' for i in range(n)), stroke=c, stroke_width=w, stroke_linecap='round', transform=f'rotate({q} {x} {y})')
    o += zig(1480, 90, 8, 38, K, 12) + wav(60, 690, 5, 62, '#6f5cff', -14) + wav(1560, 480, 5, 70, '#ff5f9a', 22) + zig(430, 960, 7, 40, '#ff8a4c', -8) + wav(1230, 1010, 5, 60, K, 4) + zig(20, 150, 5, 34, '#ff5f9a', 60)
    for i in range(46):
        x, y = r.choice([(r.uniform(20, 480), r.uniform(200, 1050)), (r.uniform(1420, 1900), r.uniform(20, 1050)), (r.uniform(500, 1400), r.choice([r.uniform(10, 60), r.uniform(1000, 1070)]))]); c = r.choice(['#ff5f9a', '#ffd23f', '#6f5cff', '#ff8a4c', K, '#ffffff']); k = i % 4; q = r.uniform(0, 360)
        o += [rect(x, y, 34, 10, c, rx=5, transform=f'rotate({f(q)} {f(x)} {f(y)})'), circ(x, y, 11, stroke=c, stroke_width=7), path(P([polar(x, y, 19, q + j * 2.094) for j in range(3)]), c), path(f'M{f(x - 13)} {f(y)}h26M{f(x)} {f(y - 13)}v26', stroke=c, stroke_width=8)][k]
    return o

def psychedelic():
    C = ['#ff5a1f', '#ffb52e', '#e8357a', '#7a2a9c', '#ffd766', '#ff7a3a', '#c2266e', '#4a1a78']; o = rect(0, 0, W, H, '#4a1a78')
    def ring(q, k):
        n = 220; p = []
        for i in range(n):
            a = 2 * math.pi * i / n; w = q * (1 + .13 * math.sin(6 * a + k * .16) + .05 * math.sin(11 * a - k * .3)); p.append((960 + 1.18 * w * math.cos(a), 560 + w * math.sin(a)))
        return P(p)
    for k in range(25, 1, -1): o += path(ring(k * 56, k), C[k % 8])
    fl = lambda x, y, z, c, m: f'<g transform="translate({x} {y}) scale({z})">' + ''.join(f'<ellipse cy="-62" rx="33" ry="56" fill="{c}" stroke="#3a0f3d" stroke-width="7" transform="rotate({a})"/>' for a in range(0, 360, 45)) + circ(0, 0, 38, m, stroke='#3a0f3d', stroke_width=7) + circ(0, 0, 15, '#3a0f3d') + '</g>'
    for a in ((150, 930, 1.5, '#ffd766', '#e8357a'), (330, 1010, .8, '#ff7fb5', '#ffb52e'), (1770, 170, 1.3, '#ff7fb5', '#ffd766'), (1600, 70, .7, '#ffd766', '#ff5a1f'), (1790, 960, 1.05, '#ffb52e', '#7a2a9c'), (70, 640, .75, '#ff8a4c', '#ffd766'), (1880, 640, .7, '#ffd766', '#e8357a')): o += fl(*a)
    return o

def vaporwave():
    r = random.Random(5); o = '<defs>' + lin('s', [(0, '#2a1258'), (.42, '#8a3aa8'), (.7, '#ff7ac0'), (1, '#ffc2a0')]) + lin('u', [(0, '#fff07a'), (.5, '#ff8a8a'), (1, '#ff3fa0')]) + lin('fl', [(0, '#7a2a9c'), (1, '#1c0c44')]) + lin('w', [(0, '#ffe8f6'), (.6, '#c8b0f0'), (1, '#7a5ac8')], 1, .3) + '</defs>' + rect(0, 0, W, 700, 'url(#s)') + rect(0, 690, W, 390, 'url(#fl)')
    for _ in range(90): o += circ(r.uniform(0, W), r.uniform(0, 330), r.uniform(.8, 2.4), '#fff', opacity=f(r.uniform(.4, 1)))
    o += '<clipPath id="c">' + ''.join(rect(400, y, 1200, h, '#000') for y, h in ((40, 330), (384, 42), (442, 38), (498, 32), (550, 26), (600, 20), (644, 14))) + '</clipPath><g clip-path="url(#c)">' + circ(960, 400, 330, 'url(#u)') + '</g>'
    o += path(P([(0, 692), (0, 560), (130, 470), (230, 560), (360, 430), (520, 600), (640, 560), (760, 692)]), '#5a2a90', opacity=.75) + path(P([(1200, 692), (1330, 560), (1450, 600), (1600, 420), (1740, 540), (1840, 470), (1920, 540), (1920, 692)]), '#5a2a90', opacity=.75)
    g = ''.join(path(f'M960 692L{f(960 + (i - 15) * 210)} 1080', stroke='#6ff3ff', stroke_width=2.4) for i in range(31)) + ''.join(path(f'M0 {f(692 + 388 * (k / 11) ** 2.1)}H1920', stroke='#6ff3ff', stroke_width=f(1.4 + k * .22)) for k in range(12)); o += f'<g opacity=".85">{g}</g>'
    def col(x, y, h, w):
        s = rect(x - w * .72, y - 24, w * 1.44, 24, 'url(#w)') + rect(x - w * .6, y - 46, w * 1.2, 22, 'url(#w)') + rect(x - w / 2, y - 46 - h, w, h, 'url(#w)')
        s += ''.join(rect(x - w / 2 + w * (i + .5) / 6, y - 46 - h, w * .05, h, '#6a4ab8', opacity=.45) for i in range(6)) + rect(x - w * .66, y - 70 - h, w * 1.32, 26, 'url(#w)') + circ(x - w * .56, y - 58 - h, 17, '#c8b0f0', stroke='#6a4ab8', stroke_width=4) + circ(x + w * .56, y - 58 - h, 17, '#c8b0f0', stroke='#6a4ab8', stroke_width=4); return s
    o += col(130, 1000, 560, 118) + col(1800, 1020, 660, 124) + col(330, 860, 210, 74)
    def palm(x, y, h, m):
        s = path(f'M{x} {y}C{x + m * 20} {y - h * .4} {x + m * 60} {y - h * .7} {x + m * 50} {y - h}', stroke='#24104a', stroke_width=20, stroke_linecap='round'); cx, cy = x + m * 50, y - h
        for a in (-170, -140, -105, -70, -35, -5, 25, 155): t = math.radians(a); e = polar(cx, cy, 190, t); q = polar(cx, cy, 120, t); s += path(f'M{cx} {cy}Q{f(q[0])} {f(q[1] - 60)} {f(e[0])} {f(e[1] + 50)}Q{f(q[0])} {f(q[1] - 10)} {cx} {cy}Z', '#24104a')
        return s
    return o + palm(1610, 1080, 560, -1) + palm(300, 1090, 420, 1)

def gear(x, y, R, n, fill, edge, spokes=6, hole=.24, q=0.0):
    p = []
    for i in range(n * 4):
        a = q + 2 * math.pi * (i + (0, .18, -.18 + 1, 1)[i % 4] * 0) / (n * 4); p.append(polar(x, y, R * (1 if i % 4 in (1, 2) else .86), a))
    s = path(P(p), fill, stroke=edge, stroke_width=5, stroke_linejoin='round') + circ(x, y, R * .7, stroke=edge, stroke_width=4)
    for i in range(spokes):
        a = q + 2 * math.pi * i / spokes; b = math.pi / spokes * .62
        s += path(P([polar(x, y, R * .34, a - b * .7), polar(x, y, R * .62, a - b), polar(x, y, R * .66, a), polar(x, y, R * .62, a + b), polar(x, y, R * .34, a + b * .7)]), '#1a0f08', stroke=edge, stroke_width=4)
    return s + circ(x, y, R * hole, fill, stroke=edge, stroke_width=5) + circ(x, y, R * hole * .45, '#1a0f08')
def steampunk():
    o = '<defs>' + lin('b', [(0, '#f0c878'), (.45, '#b5793a'), (1, '#6e421c')], 1, 1) + lin('c', [(0, '#e09a68'), (.5, '#a5552e'), (1, '#5e2a14')], 1, 1) + lin('i', [(0, '#8e8a84'), (.5, '#5a5650'), (1, '#2e2b28')], 1, 1) + lin('p', [(0, '#5e2f16'), (.3, '#f0b070'), (.6, '#a85f30'), (1, '#3e1c0c')]) + '<radialGradient id="v" r=".75"><stop offset=".3" stop-color="#3d2616"/><stop offset="1" stop-color="#180d07"/></radialGradient>' + grain('n', '.012 .3', 1.1, 4) + SHADE + '</defs>' + rect(0, 0, W, H, 'url(#v)') + f'<rect width="{W}" height="{H}" filter="url(#n)" opacity=".5"/>'
    pipe = lambda y, h: rect(0, y, W, h, 'url(#p)') + ''.join(rect(x, y - 9, 34, h + 18, 'url(#b)', rx=5) + circ(x + 9, y + h / 2, 4, '#3e1c0c') + circ(x + 25, y + h / 2, 4, '#3e1c0c') for x in (330, 760, 1230, 1660))
    o += '<g filter="url(#sh)">' + pipe(18, 34) + pipe(1034, 40) + '</g>'
    for a in ((90, 900, 250, 22, 'url(#b)', '#3a200e', 6), (395, 985, 128, 13, 'url(#c)', '#321408', 5), (75, 560, 122, 12, 'url(#i)', '#171412', 5, .24, .1), (300, 700, 92, 10, 'url(#b)', '#3a200e', 4), (1830, 220, 240, 20, 'url(#c)', '#321408', 6), (1560, 150, 112, 12, 'url(#b)', '#3a200e', 5), (1850, 565, 128, 13, 'url(#i)', '#171412', 5), (1790, 930, 190, 17, 'url(#b)', '#3a200e', 6), (1530, 1000, 92, 10, 'url(#c)', '#321408', 4)): o += '<g filter="url(#sh)">' + gear(*a) + '</g>'
    def gauge(x, y, R, a):
        t = math.radians(a); return '<g filter="url(#sh)">' + circ(x, y, R, 'url(#b)', stroke='#3a200e', stroke_width=4) + circ(x, y, R * .8, '#f3e6c8', stroke='#3a200e', stroke_width=4) + ''.join(path(P([polar(x, y, R * .7, math.radians(k)), polar(x, y, R * .56, math.radians(k))], False), stroke='#3a200e', stroke_width=5) for k in range(-220, 41, 26)) + path(P([polar(x, y, R * .62, t), polar(x, y, 8, t + 1.6), polar(x, y, R * .2, t + 3.14), polar(x, y, 8, t - 1.6)]), '#a02818') + circ(x, y, 9, '#3a200e') + '</g>'
    return o + gauge(1640, 420, 88, -60) + gauge(330, 480, 70, -130)

def grunge():
    r = random.Random(8); o = '<defs>' + grain('n', '.006 .011', 1.5, 6) + grain('n2', '.9', .9, 2, 5) + grain('n3', '.004 .5', 2.4, 3, 9) + '<filter id="ro" x="-.05" y="-.05" width="1.1" height="1.1"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="4" seed="4"/><feDisplacementMap in="SourceGraphic" scale="26"/></filter><pattern id="h" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="6" cy="6" r="3.6" fill="#17150f"/></pattern></defs>' + rect(0, 0, W, H, '#4a4740')
    o += '<g filter="url(#ro)">' + path(P([(-60, 640), (420, 560), (520, 1150), (-60, 1150)]), '#cbbf9f') + path(P([(1500, -60), (1990, -60), (1990, 460), (1580, 380)]), '#b9382c') + path(P([(1420, 800), (1990, 690), (1990, 1150), (1380, 1150)]), '#d8cdb0') + path(P([(-60, 180), (260, 240), (190, 520), (-60, 500)]), '#e0b83a') + '</g>'
    o += circ(1690, 940, 210, 'url(#h)', opacity=.8) + rect(40, 800, 330, 220, 'url(#h)', opacity=.55)
    def splat(x, y, R, c, seed):
        q = random.Random(seed); s = path(soft([polar(x, y, R * q.uniform(.62, 1.2), i * math.pi / 15) for i in range(30)]), c)
        for _ in range(26): a, d = q.uniform(0, 6.3), R * q.uniform(1.05, 2.3); s += circ(*polar(x, y, d, a), R * q.uniform(.02, .14), c)
        return s + ''.join(path(f'M{f(x + q.uniform(-.7, .7) * R)} {f(y)}v{f(R * q.uniform(1.2, 2.6))}', stroke=c, stroke_width=f(q.uniform(5, 13)), stroke_linecap='round') for _ in range(5))
    o += splat(1730, 330, 96, '#15130f', 2) + splat(210, 760, 84, '#15130f', 6) + splat(1500, 1010, 50, '#b9382c', 7) + splat(420, 200, 34, '#15130f', 12)
    for _ in range(70): x, y, a = r.uniform(0, W), r.uniform(0, H), r.uniform(-.5, .2); L = r.uniform(30, 260); o += path(f'M{f(x)} {f(y)}l{f(L * math.cos(a))} {f(L * math.sin(a))}', stroke=r.choice(['#e8dfc8', '#15130f', '#15130f']), stroke_width=f(r.uniform(.8, 3)), opacity=f(r.uniform(.25, .7)))
    cross = lambda x, y, s, c: path(f'M{x - s} {y - s}L{x + s} {y + s}M{x + s} {y - s}L{x - s} {y + s}', stroke=c, stroke_width=22, stroke_linecap='round')
    o += '<g filter="url(#ro)">' + cross(110, 350, 46, '#15130f') + cross(1840, 850, 52, '#b9382c') + path('M1540 640q60-60 120 0t120 0 120 0', stroke='#e0b83a', stroke_width=20) + '</g>'
    return o + ''.join(f'<rect width="{W}" height="{H}" filter="url(#{i})" opacity="{a}"/>' for i, a in (('n', .7), ('n3', .35), ('n2', .5)))

def papercut():
    C = ['#8e2f3c', '#b5434a', '#d25f55', '#e57f64', '#f0a07a', '#f7c09a', '#fbdcbd', '#fdeee0']; r = random.Random(6)
    o = '<defs><filter id="sh" x="-.1" y="-.1" width="1.2" height="1.2"><feDropShadow dx="0" dy="9" stdDeviation="13" flood-color="#4a1018" flood-opacity=".5"/></filter></defs>' + rect(0, 0, W, H, C[-1])
    for k in range(7, 0, -1):   # frames of paper, one in front of the other, each cut a little wider
        n = 26; a0 = r.uniform(0, 6); q = 1.02 - .0 * k; e = 1.33 - (k - 1) * .105 if False else .62 + (7 - k) * .092
        p = [(960 + 1010 * e * (1 + .055 * math.sin(3 * t + a0) + .04 * math.sin(7 * t + a0 * 2)) * math.cos(t), 545 + 640 * e * (1 + .06 * math.sin(4 * t + a0) + .035 * math.sin(9 * t)) * math.sin(t)) for t in (2 * math.pi * i / n for i in range(n))]
        o += f'<g filter="url(#sh)"><path fill-rule="evenodd" fill="{C[k - 1]}" d="M-80-80H2000V1160H-80Z{soft(p)}"/></g>'
    leaf = lambda x, y, q, z, c: f'<g transform="translate({x} {y}) rotate({q}) scale({z})" filter="url(#sh)">' + path('M0 0C-60-90-50-210 0-290C50-210 60-90 0 0Z', c) + ''.join(path(f'M0 {-50 - i * 44}l{s * 30}-34l{s * 5} 9l{-s * 33} 40Z', '#5e1826', opacity=.55) for i in range(5) for s in (-1, 1)) + '</g>'
    for a in ((60, 1120, 12, 1.25, '#2f6b63'), (190, 1130, 34, 1, '#4f8f7c'), (-10, 1010, 52, .9, '#7fb59c'), (1870, 1130, -14, 1.3, '#2f6b63'), (1740, 1140, -38, 1, '#4f8f7c'), (1930, 980, -58, .9, '#7fb59c'), (1900, -30, 205, .95, '#4f8f7c'), (1780, -50, 170, .7, '#2f6b63')): o += leaf(*a)
    return o

def glitch():
    r = random.Random(21); o = '<defs><pattern id="l" width="8" height="5" patternUnits="userSpaceOnUse"><rect width="8" height="2" fill="#000" opacity=".5"/></pattern>' + grain('n', '.75', 1.2, 2) + '</defs>' + rect(0, 0, W, H, '#0a0a12')
    sq = lambda dx, c: f'<g style="mix-blend-mode:screen" transform="translate({dx} 0)" fill="none" stroke="{c}" stroke-width="16">' + '<circle cx="1660" cy="330" r="210"/><circle cx="1660" cy="330" r="96"/><path d="M90 1010L330 590L570 1010Z"/><path d="M1370 940H1850M1610 700V1180"/><path d="M60 250H400V470H60Z"/></g>'
    body = sq(-16, '#ff1f5a') + sq(0, '#20ff9a') + sq(16, '#2f6bff'); o += f'<g id="b">{body}</g>'
    y = 0; k = 0
    while y < H:   # the picture slips sideways in strips
        h = r.choice([8, 14, 22, 40, 70, 120]); dx = r.choice([0, 0, 0, 0, -60, 46, 120, -150])
        if dx: o += f'<clipPath id="k{k}"><rect y="{y}" width="{W}" height="{h}"/></clipPath><g clip-path="url(#k{k})">' + rect(0, y, W, h, '#0a0a12') + f'<use href="#b" x="{dx}"/></g>'
        y += h; k += 1
    for _ in range(64):
        x = r.choice([r.uniform(-60, 460), r.uniform(1400, 1880)]); o += rect(x, r.uniform(110, H), r.uniform(20, 260), r.choice([3, 5, 9, 16, 28]), r.choice(['#ff1f5a', '#19f0ff', '#f5ff3a', '#ffffff', '#2f6bff']), opacity=f(r.uniform(.45, 1)))
    for _ in range(9): x, y = r.choice([r.uniform(0, 380), r.uniform(1480, 1800)]), r.uniform(130, 1000); o += ''.join(rect(x + (i % 8) * 13, y + (i // 8) * 13, 13, 13, r.choice(['#ff1f5a', '#19f0ff', '#0a0a12', '#ffffff', '#6a2fff'])) for i in range(40))
    return o + rect(0, 0, W, H, 'url(#l)') + f'<rect width="{W}" height="{H}" filter="url(#n)" opacity=".25"/>'

def antidesign():
    r = random.Random(13); o = '<defs><pattern id="c" width="56" height="56" patternUnits="userSpaceOnUse"><rect width="56" height="56" fill="#fff"/><path d="M0 0H28V56H56V28H0Z" fill="#111"/></pattern>' + lin('a', [(0, '#ff2d00'), (.5, '#ff7ae0'), (1, '#2b2bff')], 1, 1) + lin('g', [(0, '#00e676'), (1, '#f4ff3a')], 1, 0) + '<filter id="w" x="-.2" y="-.2" width="1.4" height="1.4"><feTurbulence type="turbulence" baseFrequency=".004 .009" numOctaves="1" seed="3"/><feDisplacementMap in="SourceGraphic" scale="170"/></filter></defs>' + rect(0, 0, W, H, '#eaff2e')
    o += '<g filter="url(#w)">' + rect(-160, 640, 720, 620, 'url(#c)') + '</g>' + f'<ellipse cx="1700" cy="240" rx="330" ry="170" fill="url(#a)" transform="rotate(-24 1700 240)"/>' + rect(1420, 760, 640, 150, '#2b2bff', transform='rotate(-7 1700 830)') + rect(1500, 900, 460, 260, 'url(#g)', transform='rotate(11 1700 1000)') + '<g filter="url(#w)">' + circ(1830, 610, 150, '#ff7ae0') + '</g>'
    burst = lambda x, y, R, n, c, q=0: path(P([polar(x, y, R * (1 if i % 2 else .62), q + i * math.pi / n) for i in range(2 * n)]), c)
    o += burst(270, 330, 150, 13, '#ff2d00') + burst(1560, 560, 82, 8, '#111') + burst(560, 1010, 90, 5, '#ff7ae0', .3) + circ(210, 312, 13, '#111') + circ(318, 300, 24, '#111') + path('M200 372q70 60 150-14', stroke='#111', stroke_width=13, stroke_linecap='round')
    arrow = lambda x, y, q, z, c: f'<g transform="translate({x} {y}) rotate({q}) scale({z})">' + path('M0-24H190V-74L300 0L190 74V24H0Z', c, stroke='#111', stroke_width=7) + '</g>'
    o += arrow(60, 560, -18, .8, '#ffffff') + arrow(1890, 420, 160, .75, '#00e676') + arrow(1330, 1020, 200, .7, '#ff2d00')
    # letters that say nothing: only their shapes
    o += path('M640 40H1120V104H1012V300H748V104H640Z', '#ff2d00', opacity=.92, transform='rotate(4 880 160)') + path('M1230 -40a120 120 0 1 0 1 0Zm0 62a58 58 0 1 1-1 0Z', '#2b2bff', fill_rule='evenodd') + path('M30 960L190 700L250 1080', stroke='#2b2bff', stroke_width=44) 
    for i in range(12): o += path(f'M{r.choice([r.randint(0, 420), r.randint(1440, 1860)])} {r.randint(130, 1040)}h{r.randint(60, 240)}', stroke=r.choice(['#111', '#2b2bff', '#ff2d00']), stroke_width=r.choice([4, 9, 17]))
    return o

def isometric():
    r = random.Random(17); o = '<defs>' + lin('g', [(0, '#f4f7ff'), (1, '#dbe4fb')]) + '</defs>' + rect(0, 0, W, H, 'url(#g)'); u, c30, s30 = 74, math.cos(math.pi / 6), .5
    o += ''.join(path(f'M{-1200 + i * 128} 0l{f(1080 / math.tan(math.pi / 6))} 1080M{i * 128} 0l{f(-1080 / math.tan(math.pi / 6))} 1080', stroke='#c4d0f2', stroke_width=1.6) for i in range(32))
    SETS = [('#8f94ff', '#5a5fd8', '#3b3fa8'), ('#ffc08a', '#f08a4a', '#c45f26'), ('#8fe0d0', '#4ab8a4', '#2a8474'), ('#ffffff', '#cfd8f4', '#a4b0dc'), ('#ff9fb8', '#e8638a', '#b03a62')]
    def cube(x, y, h, s, w=u):
        t, l, q = SETS[s]; a, b = w * c30, w * s30
        g = path(P([(x, y - h), (x + a, y - b - h), (x, y - 2 * b - h), (x - a, y - b - h)]), t) + path(P([(x - a, y - b), (x, y), (x, y - h), (x - a, y - b - h)]), l) + path(P([(x + a, y - b), (x, y), (x, y - h), (x + a, y - b - h)]), q)
        if h > 100:   # windows
            for k in range(int(h // 46)):
                for j in range(3):
                    X, Y = x - a + a * (j + .25) / 3, y - b + b * (j + .25) / 3 - 20 - k * 46; g += path(P([(X, Y), (X + a / 7, Y + b / 7), (X + a / 7, Y + b / 7 - 22), (X, Y - 22)]), t, opacity=.75)
        return g
    cells = []
    for i in range(-2, 34):
        for j in range(-2, 34):
            x, y = 960 + (i - j) * u * c30, 60 + (i + j) * u * s30
            d = abs(x - 960) / 960
            if -80 < x < W + 80 and 180 < y < H + 260 and d > .52 + .1 * (y < 500) and (y > 620 or d > .8): cells.append((y, x))
    for y, x in sorted(cells):
        if r.random() < .8: d = abs(x - 960) / 960; o += cube(x, y, r.choice([24, 40, 74, 110, 170, 230]) * (.5 + .8 * max(0, d - .5) / .5), r.choice([0, 0, 1, 2, 3, 3, 4]))
    return o

def ukiyoe():
    r = random.Random(9); N, M, L, F = '#1b3560', '#2f5f92', '#8fb4c4', '#f6efd9'
    o = '<defs>' + lin('s', [(0, '#7d9fae'), (.16, '#e9d8ae'), (.7, '#f1e4c4'), (1, '#efdcb4')]) + grain('n', '.6 .05', .8, 3) + '</defs>' + rect(0, 0, W, H, 'url(#s)') + circ(1430, 250, 118, '#c8452e')
    for x, y, w in ((900, 170, 520), (1240, 330, 620), (520, 330, 300), (1560, 130, 420)): o += ''.join(rect(x + d, y + i * 17, w - d * 1.6, 15, F, rx=8, opacity=.92) for i, d in enumerate((60, 0, 90)))
    o += path('M560 800C700 740 800 610 880 560L930 548L985 566C1080 640 1180 750 1330 800Z', '#5f7f98') + path('M880 560L930 548L985 566L1010 592L980 604L958 586L932 612L905 588L858 582Z', F)
    def wave(m):
        body = 'M-60 1120V430C40 330 200 270 350 330C480 382 540 500 470 610C450 540 380 500 310 540C230 590 250 720 350 800C450 880 640 900 820 880L820 1120Z'
        s = path(body, N) + path('M-60 1120V560C40 440 170 420 230 520C170 640 230 800 380 880C300 960 100 1010 -60 1120Z', M)
        for i in range(7): s += path(f'M-60 {620 + i * 66}C{60 + i * 12} {520 + i * 62} {150 + i * 14} {560 + i * 58} {190 + i * 26} {690 + i * 44}S{360 + i * 30} {900 + i * 22} {560 + i * 30} {930 + i * 24}', stroke=F if i % 2 else L, stroke_width=f(11 - i * .7), stroke_linecap='round')
        # foam: hooks along the crest
        crest = [(-30, 412), (40, 356), (118, 314), (200, 292), (284, 296), (362, 324), (430, 374), (480, 440), (500, 516), (486, 590)]
        for i, (x, y) in enumerate(crest):
            a = -60 + i * 24
            for k in range(3): t = math.radians(a + (k - 1) * 34); e = polar(x, y, 62 - k * 6, t); s += path(f'M{x} {y}Q{f(x + 46 * math.cos(t - .7))} {f(y + 46 * math.sin(t - .7))} {f(e[0])} {f(e[1])}Q{f(e[0] + 18 * math.cos(t + 1.6))} {f(e[1] + 18 * math.sin(t + 1.6))} {f(x + 26 * math.cos(t + .9))} {f(y + 26 * math.sin(t + .9))}Z', F, stroke=N, stroke_width=4, stroke_linejoin='round')
            s += circ(x, y, 34, F)
        for _ in range(46): t = r.uniform(-1.6, .9); q = r.uniform(300, 420); s += circ(300 + q * math.cos(t), 560 + q * .85 * math.sin(t), r.uniform(3, 9), F, stroke=N, stroke_width=1.6)
        return s
    o += '<g>' + wave(1) + '</g><g transform="translate(1960 110) scale(-.94 .94)">' + wave(-1) + '</g>'
    low = 'M-20 1100V872' + ''.join(f'Q{i * 160 + 40} {790 if i % 2 else 830} {i * 160 + 80} 872T{i * 160 + 160} 872' for i in range(12)) + 'V1100Z'; o += path(low, N) + ''.join(path('M-20 0' + ''.join('q40 -26 80 0t80 0' for _ in range(13)), stroke=c, stroke_width=6, transform=f'translate({d} {y})') for y, c, d in ((906, L, 0), (944, F, 40), (986, L, 0), (1034, F, 40)))
    return o + f'<rect width="{W}" height="{H}" filter="url(#n)" opacity=".28"/>'

def brutalism():
    o = '<defs>' + grain('n', '.004 .009', 1.1, 6) + grain('n2', '.8', .8, 2) + lin('a', [(0, '#c9c6be'), (1, '#a9a69e')]) + lin('d', [(0, '#6e6b65'), (1, '#54514c')], 1, 0) + '<pattern id="b" width="1920" height="46" patternUnits="userSpaceOnUse"><path d="M0 0H1920" stroke="#000" stroke-opacity=".2" stroke-width="3"/><path d="M0 3H1920" stroke="#fff" stroke-opacity=".22" stroke-width="2"/></pattern></defs>' + rect(0, 0, W, H, '#d6d3cb')
    def slab(x, y, w, h, z=60, side=1):   # front, the top in the light, the flank in the dark, the shadow it throws
        a = x + w if side > 0 else x; b = a + z * side
        s = path(P([(a, y + h), (a + 210 * side, y + h + 120), (a + 210 * side, y + 150), (a, y + 30)]), '#000', opacity=.2)
        s += path(P([(x, y), (x + z * side, y - z * .5), (x + w + z * side, y - z * .5), (x + w, y)]), '#ebe8e0') + path(P([(a, y), (b, y - z * .5), (b, y + h - z * .5), (a, y + h)]), '#5f5c56')
        s += rect(x, y, w, h, 'url(#a)') + rect(x, y, w, h, 'url(#b)')
        return s + ''.join(circ(x + 40 + i * 150, y + 34 + j * 138, 6, '#3e3c38', opacity=.6) for i in range(int((w - 40) // 150) + 1) for j in range(int((h - 20) // 138) + 1))
    void = lambda x, y, w, h: rect(x, y, w, h, '#2c2a27') + path(P([(x, y), (x + w, y), (x + w, y + 22), (x + 26, y + 22), (x + 26, y + h), (x, y + h)]), '#1a1917')
    o += slab(-60, 330, 210, 200, 60) + slab(-60, 520, 330, 260, 80) + slab(-60, 770, 480, 400, 100) + ''.join(void(20 + i * 122, 590, 78, 116) for i in range(2)) + slab(1540, 80, 460, 260, 80, -1) + void(1620, 150, 330, 74) + slab(1640, 340, 420, 330, 70, -1) + slab(1500, 660, 520, 500, 100, -1) + ''.join(void(1700 + i * 120, 430, 76, 140) for i in range(2))
    o += ''.join(rect(420 + i * 62, 1080 - (6 - i) * 32, 62, 240, '#b9b6ae') + rect(420 + i * 62, 1080 - (6 - i) * 32, 62, 8, '#e4e1d9') + rect(476 + i * 62, 1080 - (6 - i) * 32, 6, 32, '#5e5b55') for i in range(6))
    return o + rect(1500, 820, 300, 26, '#d4541a') + f'<rect width="{W}" height="{H}" filter="url(#n)" opacity=".4"/><rect width="{W}" height="{H}" filter="url(#n2)" opacity=".34"/>'

def bauhaus():
    R, B, Y, K, C = '#cf2f22', '#1f4e9c', '#efb21e', '#1b1a18', '#f3ead6'; o = rect(0, 0, W, H, C); u = 180; r = random.Random(4)
    def tile(x, y, k, a, b, q):
        g = [circ(90, 90, 90, b), path('M0 0A180 180 0 0 1 180 180H0Z', b), path('M0 0H180L0 180Z', b), path('M0 90A90 90 0 0 1 180 90ZM0 180A90 90 0 0 1 180 180Z', b), ''.join(rect(0, i * 36, 180, 18, b) for i in range(5)), circ(90, 90, 90, b) + circ(90, 90, 58, a) + circ(90, 90, 26, b), path('M0 0H90V90H180V180H90V90H0Z', b), path('M0 180A180 180 0 0 1 180 0V60A120 120 0 0 0 60 180Z', b) + circ(150, 150, 26, b)][k]
        return f'<g transform="translate({x} {y}) rotate({q * 90} 90 90)">' + rect(0, 0, 180.6, 180.6, a) + g + '</g>'
    pairs = [(C, R), (Y, K), (B, C), (R, C), (C, B), (K, Y), (C, K), (Y, R), (B, Y)]; last = None
    for i, x in enumerate((0, 180, 1560, 1740)):
        for j in range(6):
            if x == 0 and j == 0 or x == 180 and j in (0, 2, 4) or x == 1560 and j in (1, 3): continue
            p = r.choice([q for q in pairs if q != last]); last = p; o += tile(x, j * 180, (i * 3 + j * 5 + r.randint(0, 2)) % 8, *p, r.randint(0, 3))
    return o + circ(960, 560, 500, stroke=K, stroke_width=5) + path('M400 1010H1520', stroke=K, stroke_width=5) + circ(1400, 150, 62, R) + rect(420, 880, 90, 90, B) + path('M1380 1000L1440 890L1500 1000Z', Y)

def midcentury():
    o = rect(0, 0, W, H, '#f3e6cd'); T, M, O, V, K = '#2f6f66', '#d9982b', '#c4561c', '#7a8040', '#4a2c1a'
    def ogee(x, y, a, b, c): return ''.join(f'<g transform="translate({x} {y}) scale({s})">' + path('M0-150C60-90 92-40 92 0S60 90 0 150C-60 90-92 40-92 0S-60-90 0-150Z', q) + '</g>' for s, q in ((1, a), (.72, b), (.42, c)))
    sets = [(T, '#f3e6cd', O), (M, K, '#f3e6cd'), (O, M, K), (V, '#f3e6cd', T), (K, O, M)]; n = 0
    for i, x in enumerate((60, 250, 1670, 1860)):
        for j in range(5): n += 1; o += ogee(x, j * 300 - (150 if i % 2 else 0) + (40 if x > 900 else 200), *sets[(n * 2 + i) % 5])
    def star(x, y, R, c, d):
        s = ''
        for i in range(16): a = i * math.pi / 8; q = R * (1 if i % 4 == 0 else .74 if i % 2 == 0 else .52); s += path(P([polar(x, y, q, a), polar(x, y, R * .08, a + 1.57), polar(x, y, R * .08, a - 1.57)]), c) + circ(*polar(x, y, q, a), R * (.045 if i % 2 else .03), d)
        return s + circ(x, y, R * .16, d) + circ(x, y, R * .07, '#f3e6cd')
    boom = lambda x, y, q, z, c: f'<g transform="translate({x} {y}) rotate({q}) scale({z})">' + path('M-120 60C-60-60 60-60 120 60C130 90 96 96 80 70C40 10-40 10-80 70C-96 96-130 90-120 60Z', c) + '</g>'
    return o + star(480, 270, 128, K, O) + star(1450, 860, 150, K, T) + star(1440, 170, 74, T, M) + star(470, 930, 70, O, K) + boom(500, 610, 24, .9, M) + boom(1430, 480, -30, 1, O) + boom(720, 1020, 8, .7, T) + boom(1160, 60, 186, .66, V)

def onitsuka():
    # a sports poster of the sixties: a tiger before the red sun, the bend of a running track
    r = random.Random(8); Y, K, E, B, C, O = '#f8c41c', '#17130f', '#d42a1e', '#1f3f94', '#fff8e6', '#f08a18'
    def wedge(x, y, q, L, w, c=K): return f'<g transform="translate({f(x)} {f(y)}) rotate({f(q)})">' + path(f'M0 {f(-w / 2)}C{f(L * .3)} {f(-w * .8)} {f(L * .62)} {f(-w * .1)} {f(L)} {f(w * .35)}C{f(L * .6)} {f(w * .5)} {f(L * .3)} {f(w * .9)} 0 {f(w / 2)}Z', c) + '</g>'
    o = rect(0, 0, W, H, Y)
    # the track: lanes round the lower right corner
    o += ''.join(circ(2010, 1190, R, c) for R, c in ((900, K), (884, C), (874, E), (764, C), (754, E), (644, C), (634, E), (524, C), (514, B), (404, C), (394, Y)))
    for i, R in enumerate((819, 699, 579)):
        for a in (196, 232): x, y = polar(2010, 1190, R, math.radians(a)); o += f'<text x="{f(x)}" y="{f(y)}" fill="{C}" font-family="DejaVu Sans" font-weight="700" font-size="74" text-anchor="middle" dominant-baseline="central" transform="rotate({a + 90} {f(x)} {f(y)})">{i + 1}</text>'
    # the coat comes in from the edges
    for x, L, w in ((640, 250, 58), (790, 170, 46), (930, 230, 56), (1080, 150, 44), (1230, 240, 58), (1390, 180, 50), (1530, 210, 54)): o += wedge(x, -8, 90 + r.uniform(-9, 9), L, w)
    for y, L, w in ((60, 330, 66), (170, 220, 54), (280, 300, 60)): o += wedge(1930, y, 180 + r.uniform(-8, 8), L, w)
    for x, L, w in ((650, 210, 54), (800, 150, 44), (950, 190, 50)): o += wedge(x, 1090, -90 + r.uniform(-9, 9), L, w)
    o += circ(320, 560, 372, E)
    def half():
        s = path('M118-196C122-262 176-292 226-262C272-234 270-172 232-138Z', O, stroke=K, stroke_width=11, stroke_linejoin='round') + path('M150-190C156-228 184-242 212-226C236-210 234-180 212-160Z', C)
        s += path('M0-226C70-232 142-214 188-160C224-116 238-62 236-10L276 26L238 44L262 92L218 98L226 146L178 142C142 206 78 246 0 246', O, stroke=K, stroke_width=11, stroke_linejoin='round') + path('M-2-220H40V240H-2Z', O)
        s += path('M226 30L262 34L230 50L246 88L208 90L212 134L172 130C140 186 84 226 -2 230V150L60 40C110 66 170 60 226 30Z', C)                       # cheek
        s += path('M34-66C54-112 122-118 154-76C126-84 76-82 34-66Z', C)                                                                            # brow
        s += path('M38-22C66-62 124-62 152-36C130-2 74 6 38-22Z', '#ffe14a', stroke=K, stroke_width=9, stroke_linejoin='round') + circ(98, -31, 15, K) + circ(103, -37, 5, C) + path('M30-20C60-72 126-74 164-38C126-54 74-52 30-20Z', K)
        s += path('M-2 44C34 40 84 62 92 108C94 146 46 160 -2 146Z', C) + path('M0 122V146C22 176 70 172 92 138', stroke=K, stroke_width=9, stroke_linecap='round') + path('M0 178C26 188 44 186 56 178C50 206 26 218 -2 218V178Z', '#f4e2c0')
        s += ''.join(circ(a, b, 4.5, K) for a, b in ((40, 104), (60, 96), (58, 118), (78, 110)))
        for a in ((214, -104, 168, 92, 30), (236, -52, 176, 84, 30), (240, 4, 186, 84, 28), (242, 70, 172, 80, 24), (206, 132, 196, 78, 24), (168, -160, 142, 84, 28), (150, 190, 212, 74, 22)): s += wedge(*a)
        return s + wedge(0, -128, -16, 104, 26) + wedge(0, -168, -12, 88, 24) + wedge(0, -92, -22, 70, 20)
    o += '<g transform="translate(320 640) scale(1.1)">' + '<g transform="scale(-1 1)">' + half() + '</g>' + half()
    o += path('M-8-216C-10-160-9-120 0-60C9-120 10-160 8-216Z', K) + path('M-44 44C-30 32 30 32 44 44C44 74 16 92 0 100C-16 92-44 74-44 44Z', '#c8362a', stroke=K, stroke_width=9, stroke_linejoin='round') + path('M0 100V124', stroke=K, stroke_width=9)
    return o + ''.join(path(f'M{m * 96} {a}Q{m * 190} {b} {m * 300} {c}', stroke=K, stroke_width=4, stroke_linecap='round') for m in (-1, 1) for a, b, c in ((98, 70, 84), (112, 104, 132), (124, 140, 178))) + '</g>'

# ── four blends: wide soft fields of colour, one over the other, and the grain of a print ──
def _blend(ground, fields, foot=''):
    white = grain('gw', .58, 1.1, 2, 9).replace('0 0 0 0 0  0 0 0 0 0  0 0 0 0 0', '0 0 0 0 1  0 0 0 0 1  0 0 0 0 1')
    s = f'<defs>{grain("gr", .62, 1.1, 2, 5)}{white}' + ''.join(f'<filter id="b{i}" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="{b}"/></filter>' for i, (_, _, b, _) in enumerate(fields)) + '</defs>' + rect(0, 0, W, H, ground)
    return s + ''.join(f'<g filter="url(#b{i})" opacity="{o}">{path(d, c)}</g>' for i, (d, c, b, o) in enumerate(fields)) + foot + rect(0, 0, W, H, '#fff', filter='url(#gr)', opacity=.3) + rect(0, 0, W, H, '#fff', filter='url(#gw)', opacity=.13)
def peachrust(): return _blend('#fff1e2', [('M-300-300H2200V60C1500 190 600 40-300 210Z', '#ffc6a8', 110, .9), ('M-300 1400V640C300 520 620 420 960 470S1700 640 2200 520V1400Z', '#ffc6a8', 90, 1), ('M-300 1400V800C300 700 640 560 980 610S1700 800 2200 700V1400Z', '#ff7b6b', 80, 1), ('M-300 1400V930C300 860 660 740 990 780S1700 940 2200 860V1400Z', '#c13b1e', 75, 1)])
def tealnavy(): return _blend('#062a4a', [('M1290-300C900 120 900 900 1330 1400H2300V-300Z', '#0d7f7b', 120, 1), ('M1500-300C1120 160 1130 900 1560 1400H2300V-300Z', '#36d9c6', 85, 1), ('M1720-300C1330 200 1360 860 1790 1400H2400V-300Z', '#d3f8ee', 70, 1), ('M-300 1400V1130C120 1120 520 1010 900 700C760 1010 520 1260 200 1400Z', '#0d7f7b', 70, .9), ('M240 1180C560 1090 800 930 1010 640C900 960 660 1180 330 1290Z', '#36d9c6', 46, .75)])
def oatcharcoal(): return _blend('#3a3732', [('M-300 1400V700C300 760 660 560 1000 560S1700 760 2200 640V1400Z', '#a89a8c', 130, .9), ('M-300 1400V960C300 980 700 790 1010 790S1700 960 2200 880V1400Z', '#e6d8c8', 100, .95), ('M-300 1400V1120C300 1120 720 960 1020 960S1700 1110 2200 1050V1400Z', '#f7f2e8', 70, .9)])
def skyelectric(): return _blend('#e6f7fc', [('M1150-300C1240 200 1520 520 2300 640V-300Z', '#c9a6ff', 130, 1), ('M-300 1400V640C260 660 620 520 980 540S1760 760 2300 470V1400Z', '#6fc8ff', 110, 1), ('M-300 1400V860C260 860 640 720 1000 740S1760 900 2300 700V1400Z', '#2861ff', 90, 1)])

# ── the two that are modelled: a height at every point, lit ──
def mapped(fn, name, out, w=1200, h=675):
    with Pool(12) as p: rows = p.map(fn, [(y, w, h) for y in range(h)], chunksize=8)
    im = Image.frombytes('RGB', (w, h), b''.join(rows)); im.resize((2400, 1350), Image.LANCZOS).save(Path(out) / f'{name}.png')
_r = random.Random(12)
BLOBS = [(_r.uniform(-.05, 1.05) * 1.778, _r.uniform(-.05, 1.05), _r.uniform(.07, .2)) for _ in range(26)]
BANDS = [(0, 246), (.2, 226), (.38, 176), (.47, 96), (.5, 44), (.535, 70), (.56, 250), (.72, 214), (.86, 236), (1, 246)]
def chrome_row(a):
    y, w, h = a; out = bytearray()
    def hgt(u, v): return sum(math.exp(-((u - x) ** 2 + (v - z) ** 2) / (q * q)) * q for x, z, q in BLOBS) + .028 * math.sin(5 * u + 3 * math.sin(3 * v)) + .02 * math.sin(7 * v - 4 * u)
    e = .0025
    for x in range(w):
        u, v = x / h, y / h; c = hgt(u, v); nx, ny = (hgt(u + e, v) - c) / e, (hgt(u, v + e) - c) / e; k = 1 / math.sqrt(nx * nx + ny * ny + .16); t = ny * k * .62 + nx * k * .34 + .10 * v
        # what a polished drop sees: a bright sky, a hard dark line of horizon, a floor that shines again
        q = (t * .8 + .3) % 1.; b = 0
        for (o0, c0), (o1, c1) in zip(BANDS, BANDS[1:]):
            if o0 <= q <= o1: b = c0 + (c1 - c0) * (q - o0) / (o1 - o0); break
        g = .5 + .5 * math.sin(q * 6.283 + u * 2)
        out += bytes((int(min(255, b * (.955 + .05 * g))), int(min(255, b * (.965 + .01 * g))), int(min(255, b * 1.0 + 7))))
    return bytes(out)
def _sd(kind, x, y, s, q):
    c, d = math.cos(q), math.sin(q); x, y = (x * c + y * d) / s, (-x * d + y * c) / s
    if kind == 'ball': v = math.hypot(x, y) - 1
    elif kind == 'ring': v = abs(math.hypot(x, y) - .72) - .32
    elif kind == 'star': a = math.atan2(y, x); v = math.hypot(x, y) - (.74 + .2 * math.cos(5 * a))
    elif kind == 'flower': a = math.atan2(y, x); v = math.hypot(x, y) - (.8 + .2 * math.cos(6 * a))
    elif kind == 'pill': x = max(abs(x) - .75, 0); v = math.hypot(x, y) - .42
    elif kind == 'heart':
        x, y = abs(x) / 1.5, (.72 - y) / 1.5
        if x + y > 1: v = math.hypot(x - .25, y - .75) - .35355
        else: m = .5 * max(x + y, 0); v = math.sqrt(min(x * x + (y - 1) ** 2, (x - m) ** 2 + (y - m) ** 2)) * (1 if x > y else -1)
        v *= 1.5
    else: v = -.11 * math.log(sum(math.exp(-(math.hypot(x - a, y - b) - c) / .11) for a, b, c in ((-.62, .14, .34), (-.24, -.16, .46), (.3, -.1, .42), (.68, .16, .32), (0, .2, .32))))
    return v * s
PUFFS = [('star', .16, .84, .24, .2, (255, 196, 60)), ('ring', .42, .3, .15, 0, (120, 150, 255)), ('heart', 1.62, .2, .23, -.25, (255, 92, 150)), ('cloud', 1.6, .84, .25, .05, (255, 255, 255)), ('ball', .06, .47, .12, 0, (255, 122, 184)), ('flower', 1.42, .5, .13, .3, (150, 120, 255)), ('pill', .5, .95, .12, -.5, (92, 214, 190)), ('ball', 1.72, .52, .09, 0, (255, 170, 90)), ('ball', .36, .62, .06, 0, (255, 255, 255)), ('pill', 1.28, .06, .1, .5, (255, 196, 60)), ('ball', 1.3, .93, .07, 0, (255, 92, 150)), ('star', .9, .97, .09, .5, (120, 150, 255))]
def puff_row(a):
    y, w, h = a; out = bytearray(); v = y / h; L = (-.42, -.62, .66)
    for x in range(w):
        u = x / h; m = v * .5 + .1 * u; col = [255 - 14 * m, 226 - 34 * m, 240 - 6 * m]
        for k, cx, cy, s, q, c in PUFFS:
            if abs(u - cx) > s * 1.6 + .12 or abs(v - cy) > s * 1.6 + .12: continue
            d = _sd(k, u - cx - .02, v - cy - .045, s, q)
            if d < .05: t = max(0., min(1., (.05 - d) / .1)); col = [z * (1 - .26 * t) for z in col]   # its shadow on the wall
            d = _sd(k, u - cx, v - cy, s, q)
            if d < .002:
                w0 = s * (.92 if k == 'ball' else .4); e = .002
                def hg(dx, dy): z = min(1., max(0., -_sd(k, u - cx + dx, v - cy + dy, s, q) / w0)); return w0 * math.sqrt(1 - (1 - z) ** 2) * 1.15
                z = hg(0, 0); gx, gy = (hg(e, 0) - z) / e, (hg(0, e) - z) / e; n = 1 / math.sqrt(gx * gx + gy * gy + 1); nx, ny, nz = -gx * n, -gy * n, n
                li = max(0., nx * L[0] + ny * L[1] + nz * L[2]); hv = (L[0], L[1], L[2] + 1); hn = math.sqrt(sum(i * i for i in hv)); sp = max(0., (nx * hv[0] + ny * hv[1] + nz * hv[2]) / hn) ** 70; rim = (1 - nz) ** 3 * max(0, ny) * .5
                al = min(1., (.002 - d) / .003); new = [min(255, i * (.56 + .5 * li) + 235 * sp + 90 * rim) for i in c]; col = [p * (1 - al) + r * al for p, r in zip(col, new)]
        out += bytes(int(max(0, min(255, z))) for z in col)
    return bytes(out)

def studiomono():
    # a white studio wall and floor without a seam, the light of a tall window lying across it
    pane = lambda x: path(f'M{x} -80L{x + 250} -80L{x - 330} 1180L{x - 640} 1180Z', '#ffffff')
    return ('<defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6f6f7"/><stop offset=".55" stop-color="#f0f0f1"/><stop offset="1" stop-color="#e6e6e8"/></linearGradient>'
            '<filter id="sb" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="16"/></filter></defs>' + rect(0, 0, W, H, 'url(#sg)')
            + '<g filter="url(#sb)" opacity=".85">' + pane(620) + pane(905) + pane(1690) + '</g>')

def wada():
    # a page of the dictionary: every plate is one combination of the book, its colours one on top of the other; the middle and the corner of the greeting stay paper
    book = json.loads((Path(__file__).parent / 'wada.json').read_text()); w, gap, out = 222, 30, 64
    cols = [(-out, 150, (208, 315, 263)), (w + gap - out, 250, (264, 140, 254)), (W + out - 2 * w - gap, 150, (343, 227, 284)), (W + out - w, -250, (166, 330, 309, 270, 127))]
    o = rect(0, 0, W, H, '#faf6ec')
    for x, y, ks in cols:
        for i, k in enumerate(ks):
            c = [q[1] for q in book[str(k)]]; h = 306 / len(c)
            for j, q in enumerate(c): o += rect(x, y + i * (306 + gap) + j * h, w, h + (.6 if j < len(c) - 1 else 0), q)
    return o

DRAWN = {g.__name__: g for g in (artnouveau, destijl, memphis, psychedelic, vaporwave, steampunk, grunge, papercut, glitch, antidesign, isometric, ukiyoe, brutalism, bauhaus, midcentury, onitsuka, studiomono, wada, peachrust, tealnavy, oatcharcoal, skyelectric)}
if __name__ == '__main__':
    out, only = sys.argv[1], sys.argv[2:]; Path(out).mkdir(parents=True, exist_ok=True)
    for k, g in DRAWN.items():
        if not only or k in only: (Path(out) / f'style-{k}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">{g()}</svg>')
    for k, g in (('liquidchrome', chrome_row), ('inflated', puff_row)):
        if not only or k in only: mapped(g, f'style-{k}', out)
