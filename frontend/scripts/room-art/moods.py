"""What one look shows while a background sound is heard (FE-A39): see moods.sh. Each view is drawn by the room's own renderer (room.cpp, moods() and filmed()) and cut to the panes of the window or to the cloth of the screen."""
import glob, os, subprocess, sys
from PIL import Image, ImageChops, ImageFilter

HERE = os.environ.get('here') or os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../..')
# The sound, what room.cpp calls it, how many frames a round has, ms a frame. The last frame leads into the first.
WINDOW = [('night', 'night', 8, 420), ('ocean', 'ocean', 12, 260), ('rain', 'rain', 8, 90), ('stream', 'stream', 8, 120)]
SCREEN = [('fire', 'fire', 14, 100), ('balanced-noise', 'balanced', 4, 110), ('bright-noise', 'bright', 4, 90), ('dark-noise', 'dark', 8, 300)]
PANES, CLOTH = (796, 260, 200, 309), (249, 356, 155, 214)   # where the two lie in a picture 1280 wide: x, y, width, height
GAP = 2

def draw(tmp, out, key):
    own = key not in ('dune', 'gouache'); order = [f'{tmp}/orders/{key}.txt'] if own else []; mode = 'look' if own else key
    pic = Image.open(f'{ROOT}/public/looks/room/{key}.webp').convert('RGB'); n = pic.width; k = n / 1280; base = f'{tmp}/{key}.base'; os.makedirs(f'{out}/{key}', exist_ok=True)
    cut = lambda b: [round(v * k) for v in (b[0], b[1], b[0] + b[2], b[1] + b[3])]
    where = Image.frombytes('L', (n * 2, n * 2), open(f'{tmp}/where{n}', 'rb').read()[4:])
    def render(boxes, env):
        rest = not env; raw, px = base if rest else f'{tmp}/{key}.raw', f'{tmp}/{key}.px'
        env = {**os.environ, **({'ROOM_SAVE': '1'} if rest else {'ROOM_BASE': base}), 'ROOM_WIN': ' '.join(f'{v / 1.28:.2f}' for a, b, w, h in boxes for v in (a - 14, b - 14, a + w + 14, b + h + 14)), **env}
        subprocess.run([f'{tmp}/room', mode, str(n), os.environ.get('SPP', '16'), raw, *order], env=env, check=True, stderr=subprocess.DEVNULL)
        subprocess.run([f'{tmp}/gouache', raw, px, '1'] if key == 'gouache' else [f'{tmp}/tone', mode, raw, px, *order], check=True)
        im = Image.frombytes('RGBA', (n, n), open(px, 'rb').read()).convert('RGB'); os.remove(px); return im
    rest = render([PANES, CLOTH], {}); sides = []
    for tag, box, list_ in ((25, PANES, WINDOW), (26, CLOTH, SCREEN)):
        hole = where.point(lambda v, tag=tag: 255 if v == tag else 0).resize((n, n), Image.BOX).crop(cut(box)); steps = [(s, f) for s in list_ for f in range(s[2])]
        sides.append((box, hole, steps, {s[0]: Image.new('RGBA', ((box[2] + GAP) * s[2] - GAP, box[3])) for s in list_}))
    for i in range(max(len(s[2]) for s in sides)):   # a view of the window and one of the screen in one go: they are far from each other
        now = [(box, hole, steps[i], sheets) for box, hole, steps, sheets in sides if i < len(steps)]
        im = render([b for b, *_ in now], {'ROOM_MOOD': ' '.join(f'{s[1]} {f / s[2]:.4f}' for _, _, (s, f), _ in now)})
        for box, hole, (s, f), sheets in now:
            c = cut(box); one, was = im.crop(c), rest.crop(c); new = ImageChops.subtract(ImageChops.add(pic.crop(c), ImageChops.subtract(one, was)), ImageChops.subtract(was, one)); new.putalpha(hole)   # the glow of the frame around it stays as it is in the picture
            sheets[s[0]].paste(new if k == 1 else new.resize(box[2:], Image.LANCZOS), ((box[2] + GAP) * f, 0))
    for *_, sheets in sides:
        for name, s in sheets.items(): s.save(f'{out}/{key}/{name}.webp', quality=50, method=6, alpha_quality=60)
    for e in ('.raw', '.base', '.base.probe'): os.remove(f'{tmp}/{key}{e}')
    print(key, flush=True)

def lay():
    with open(f'{ROOT}/src/pages/hub/moods.gen.ts', 'w', newline='\n') as f:
        f.write('// Made by scripts/room-art/moods.sh. Do not edit.\n/** What is seen while a sound is heard, public/looks/moods/<look>/<sound>.webp, frames side by side with GAP between: how many, ms a frame, on the screen or in the window, and where that lies in a room 1280 wide. */\nexport const MOODS: Record<string, readonly [many: number, ms: number, screen: boolean, x: number, y: number, w: number, h: number]> = {\n'
                + ''.join(f"  '{s[0]}': [{s[2]}, {s[3]}, {'true' if b is CLOTH else 'false'}, {', '.join(map(str, b))}],\n" for l, b in ((WINDOW, PANES), (SCREEN, CLOTH)) for s in l) + f'}}\nexport const GAP = {GAP}\n')
    print(len(glob.glob(f'{ROOT}/public/looks/moods/*/fire.webp')), 'looks')

if sys.argv[1] == '--list': lay()
else: draw(os.environ['tmp'], os.environ['out'], sys.argv[1])
