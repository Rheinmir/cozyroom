"""One look's frames: see acts.sh. A frame holds only what differs from the picture at rest, so that it lies on it without a seam."""
import glob, os, subprocess, sys
from PIL import Image, ImageChops, ImageFilter

HERE = os.environ.get('here') or os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../..')
# How many frames, where the piece lies in a picture 1280 wide and how large it is, ms a frame. Every movement is made in room.cpp, act("<name>").
ACTS = {
    'books':  (10, 0, 0, 48, 72, 55),   # its place is another in every look
    'comics': (20, 593, 654, 84, 76, 55),
    'films':  (14, 244, 344, 256, 336, 110),
    'github': (14, 686, 204, 132, 304, 95), 'github2': (14, 972, 350, 88, 160, 95),
    'arxiv':  (12, 752, 436, 124, 282, 65),
    'news':   (10, 764, 710, 108, 76, 75),
    'top':    (12, 884, 646, 116, 118, 70),
    'notes':  (20, 206, 652, 148, 142, 85),
    'forms':  (14, 70, 484, 136, 150, 90),
    'ai':     (16, 340, 756, 184, 124, 105),
    'system': (14, 980, 546, 150, 194, 90), 'cat': (14, 1034, 482, 156, 98, 130),
    'diagrams': (14, 948, 744, 132, 168, 70),
    'colors': (12, 128, 556, 104, 100, 75),
    'music':  (12, 292, 530, 146, 174, 95),   # half a breath: to and fro as long as a song plays
}
# drawn together: far enough from each other that none throws its light or its shadow on another
GROUPS = [['books', 'comics', 'notes', 'arxiv', 'system', 'forms'], ['github', 'github2', 'news', 'ai', 'top', 'music'], ['films', 'cat', 'diagrams', 'colors']]
NOTES = [(612, 614, 58, 78), (590, 614, 92, 80)]   # the two notes of the melody, drawn alone
ONLY = os.environ.get('ONLY', '').split()   # when a change in room.cpp touches a few of them: ONLY="music films" acts.sh
if ONLY: GROUPS = [g for g in ([a for a in g if a in ONLY] for g in GROUPS) if g]
GAP = 2

def shelf(tmp, key):
    mode = [key] if key in ('dune', 'gouache') else ['look']
    o = subprocess.run([f'{tmp}/room', *mode, '500', '1', '/dev/null', *([] if mode[0] == key else [f'{tmp}/orders/{key}.txt'])], env={**os.environ, 'ROOM_BOOK': '1'}, capture_output=True, text=True).stdout.split()
    return float(o[0]), float(o[1]), int(o[-1])

def draw(tmp, out, key):
    own = key not in ('dune', 'gouache'); order = [f'{tmp}/orders/{key}.txt'] if own else []; x, y, nth = shelf(tmp, key)
    pic = Image.open(f'{ROOT}/public/looks/room/{key}.webp').convert('RGBA'); n = pic.width; k = n / 1280
    box = {a: v[1:5] for a, v in ACTS.items()}; box['books'] = (round(x * 1.28) - 8, round(y * 1.28) - 62, 48, 72)
    ease = lambda t: t * t * (3 - 2 * t); spp = os.environ.get('SPP', '25'); os.makedirs(f'{out}/{key}', exist_ok=True)
    def render(win, env):
        rest = not env; base = f'{tmp}/{key}.base'; env = {**os.environ, **({'ROOM_SAVE': '1'} if rest else {'ROOM_BASE': base} if 'ROOM_NOTE' not in env else {}), 'ROOM_WIN': ' '.join(f'{v / 1.28:.2f}' for a, b, w, h in win for v in (a - 14, b - 14, a + w + 14, b + h + 14)), **env}; raw, px = base if rest else f'{tmp}/{key}.raw', f'{tmp}/{key}.px'
        subprocess.run([f'{tmp}/room', 'look' if own else key, str(n), spp, raw, *order], env=env, check=True, stderr=subprocess.DEVNULL)
        subprocess.run([f'{tmp}/gouache', raw, px, '1'] if key == 'gouache' else [f'{tmp}/tone', 'look' if own else key, raw, px, *order], check=True)
        im = Image.frombytes('RGBA', (n, n), open(px, 'rb').read()); os.remove(px); return im
    cut = lambda b: [round(v * k) for v in (b[0], b[1], b[0] + b[2], b[1] + b[3])]
    def save(sheet, name, **more): sheet.save(f'{out}/{key}/{name}.webp', quality=52, method=6, alpha_quality=40, **more)
    for group in GROUPS:
        rest = render([box[a] for a in group], {}).convert('RGB'); sheets = {a: Image.new('RGBA', ((box[a][2] + GAP) * ACTS[a][0] - GAP, box[a][3])) for a in group}
        for f in range(1, max(ACTS[a][0] for a in group) + 1):
            now = [a for a in group if f <= ACTS[a][0]]; t = {a: f / ACTS[a][0] for a in now}
            env = {'ROOM_ACT': ' '.join(f'{a}={v:.4f}' for a, v in t.items() if a not in ('books', 'comics', 'github2'))}
            if 'comics' in group: env['ROOM_POSE'] = f"{nth} {30 * ease(t.get('books', 0)):.3f} {t.get('comics', 0):.4f}"
            im = render([box[a] for a in now], env).convert('RGB')
            for a in now:
                c, (w, h) = cut(box[a]), box[a][2:]; one, was, base = im.crop(c), rest.crop(c), pic.crop(c).convert('RGB')
                new = ImageChops.subtract(ImageChops.add(base, ImageChops.subtract(one, was)), ImageChops.subtract(was, one))   # what surrounds it (the glow of a lamp) stays as it is in the picture
                r, g, b = ImageChops.difference(one, was).split(); mask = ImageChops.lighter(ImageChops.lighter(r, g), b).point(lambda v: 255 if v > 7 else 0)
                if a not in ('books', 'comics'): mask = mask.filter(ImageFilter.MedianFilter(5))   # a grain here and there is not the thing
                mask = mask.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.7))
                edge = Image.new('L', mask.size, 0); edge.paste(255, (3, 3, mask.width - 3, mask.height - 3)); mask = ImageChops.multiply(mask, edge.filter(ImageFilter.GaussianBlur(1.5))); new.putalpha(mask)
                sheets[a].paste(new if k == 1 else new.resize((w, h), Image.LANCZOS), ((w + GAP) * (f - 1), 0))
        for a, s in sheets.items(): save(s, a, **({'exif': f'{box[a][0]} {box[a][1]}'.encode()} if a == 'books' else {}))
    if not ONLY:
        tune = Image.new('RGBA', (sum(b[2] for b in NOTES), max(b[3] for b in NOTES))); at = 0
        for i, b in enumerate(NOTES): im = render([b], {'ROOM_NOTE': str(i + 1)}).crop(cut(b)); tune.paste(im if k == 1 else im.resize(b[2:], Image.LANCZOS), (at, 0)); at += b[2]
        save(tune, 'tune')
    for e in ('.raw', '.base', '.base.probe'): os.remove(f'{tmp}/{key}{e}')
    print(key, flush=True)

def lay():
    """What the page needs to know, and where each look's book is, read back from the sheets."""
    rows = [(f.split('/')[-2], Image.open(f).info['exif'].decode().split()) for f in sorted(glob.glob(f'{ROOT}/public/looks/acts/*/books.webp'))]
    with open(f'{ROOT}/src/pages/hub/frames.gen.ts', 'w', newline='\n') as f:
        f.write('// Made by scripts/room-art/acts.sh. Do not edit.\n/** The frames of public/looks/acts/<look>/<name>.webp, side by side: how many, where they lie in a room 1280 wide, how wide and high one is, ms a frame. GAP lies between two. */\nexport const FRAMES = {\n'
                + ''.join(f"  {a}: [{', '.join(map(str, v))}],\n" for a, v in ACTS.items()) + '} as const\n'
                + f"export const GAP = {GAP}\n/** The two notes in tune.webp: where each begins, its width and height. */\nexport const TUNE = [[0, {NOTES[0][2]}, {NOTES[0][3]}], [{NOTES[0][2]}, {NOTES[1][2]}, {NOTES[1][3]}]] as const\n/** The book that leans out is another one in every look. */\nexport const BOOK: Record<string, readonly [number, number]> = {{\n"
                + ''.join(f"  '{k}': [{x}, {y}],\n" for k, (x, y) in rows) + '}\n')
    print(len(rows), 'looks')

if sys.argv[1] == '--list': lay()
elif sys.argv[1] == '--end': print(' '.join(f'{a}=1' for a in ACTS if a not in ('books', 'comics', 'github2')))
else: draw(os.environ['tmp'], os.environ['out'], sys.argv[1])
