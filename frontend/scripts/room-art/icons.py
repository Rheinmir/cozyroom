#!/usr/bin/env python3
"""The room as a small picture, cut to its own outline: public/looks/icon/<look>.webp, for the browser tab (FE-A35) and the bubble (FE-A37).
Made from public/looks/room, nothing is drawn again; rooms.sh calls it for the rooms it has drawn.
  icons.py [look ...]    those looks, or all of them
  icons.py --app         the pictures of the installed app and the old names a browser asks for by itself, from the first look
"""
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

PUBLIC = Path(__file__).resolve().parents[2] / 'public'


def room(look, size):
    pic = Image.open(PUBLIC / f'looks/room/{look}.webp').convert('RGBA')
    l, t, r, b = pic.getchannel('A').point(lambda a: 255 if a > 24 else 0).getbbox()
    side, x, y = max(r - l, b - t), (l + r) // 2, (t + b) // 2
    return pic.crop((x - side // 2, y - side // 2, x - side // 2 + side, y - side // 2 + side)).resize((size, size), Image.LANCZOS)


def icon(look):
    (PUBLIC / 'looks/icon').mkdir(exist_ok=True)
    room(look, 256).save(PUBLIC / f'looks/icon/{look}.webp', quality=86, method=6)


def app(look='tron', ground='#04070b'):
    def tile(size, part):   # a phone cuts its own shape out of it: the room stays inside
        t, r = Image.new('RGBA', (size, size), ground), room(look, round(size * part)); d = (size - r.width) // 2
        t.alpha_composite(r, (d, d)); return t.convert('RGB')
    room(look, 192).save(PUBLIC / 'icon-room-192.png', optimize=True)
    room(look, 512).save(PUBLIC / 'icon-room-512.png', optimize=True)
    tile(512, .8).save(PUBLIC / 'icon-room-tile-512.png', optimize=True)
    tile(180, .9).save(PUBLIC / 'apple-touch-icon-room.png', optimize=True)
    room(look, 64).save(PUBLIC / 'favicon.png', optimize=True)
    room(look, 64).save(PUBLIC / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])


if '--app' in sys.argv: app()
else:
    looks = sys.argv[1:] or sorted(p.stem for p in (PUBLIC / 'looks/room').glob('*.webp'))
    with ThreadPoolExecutor(8) as pool: list(pool.map(icon, looks))
    print(len(looks), 'icons')
