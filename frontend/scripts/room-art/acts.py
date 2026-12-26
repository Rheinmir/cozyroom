"""One look's frames: see acts.sh. A frame holds only what differs from the picture at rest, so that it lies on it without a seam."""
import glob, os, re, subprocess, sys
from PIL import Image, ImageChops, ImageFilter

HERE = os.environ.get('here') or os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../..')
BOOK, COMIC = (10, 48, 72), (20, 84, 76)   # frames, width and height of one, in points of a picture 1280 wide
AT = (593, 654)                            # where the comic's frame begins; the book's is another in every look
GAP = 2

def shelf(tmp, key):
    mode = [key] if key in ('dune', 'gouache') else ['look']
    o = subprocess.run([f'{tmp}/room', *mode, '500', '1', '/dev/null', *([] if mode[0] == key else [f'{tmp}/orders/{key}.txt'])], env={**os.environ, 'ROOM_BOOK': '1'}, capture_output=True, text=True).stdout.split()
    return float(o[0]), float(o[1]), int(o[-1])

def draw(tmp, out, key):
    own = key not in ('dune', 'gouache'); order = [f'{tmp}/orders/{key}.txt'] if own else []; x, y, nth = shelf(tmp, key)
    pic = Image.open(f'{ROOT}/public/looks/room/{key}.webp').convert('RGBA'); n = pic.width; k = n / 1280; at = [(round(x * 1.28) - 8, round(y * 1.28) - 62), AT]
    ease = lambda t: t * t * (3 - 2 * t)
    def frame(f):
        books = f <= BOOK[0]; win = [v for i, (a, b) in enumerate(at) if books or i for v in ((a - 24) / 1.28, (b - 24) / 1.28, (a + (BOOK, COMIC)[i][1] + 24) / 1.28, (b + (BOOK, COMIC)[i][2] + 24) / 1.28)]
        env = {**os.environ, 'ROOM_WIN': ' '.join(f'{v:.2f}' for v in win), 'ROOM_POSE': f'{nth} {30 * ease(min(1, f / BOOK[0])):.3f} {f / COMIC[0]:.4f}'}; raw, px = f'{tmp}/{key}.raw', f'{tmp}/{key}.px'
        subprocess.run([f'{tmp}/room', 'look' if own else key, str(n), '49', raw, *order], env=env, check=True, stderr=subprocess.DEVNULL)
        subprocess.run([f'{tmp}/gouache', raw, px, '1'] if key == 'gouache' else [f'{tmp}/tone', 'look' if own else key, raw, px, *order], check=True)
        im = Image.frombytes('RGBA', (n, n), open(px, 'rb').read()).convert('RGB'); os.remove(raw); os.remove(px); return im
    rest = frame(0); sheet = Image.new('RGBA', ((COMIC[1] + GAP) * COMIC[0], BOOK[2] + GAP + COMIC[2]))
    for f in range(1, COMIC[0] + 1):
        im = frame(f)
        for i, (many, w, h) in enumerate((BOOK, COMIC)):
            if f > many: continue
            a, b = at[i]; box = [round(v * k) for v in (a, b, a + w, b + h)]; one, was, base = im.crop(box), rest.crop(box), pic.crop(box).convert('RGB')
            new = ImageChops.subtract(ImageChops.add(base, ImageChops.subtract(one, was)), ImageChops.subtract(was, one))   # what surrounds it (the glow of a lamp) stays as it is in the picture
            far = ImageChops.difference(one, was); r, g, c = far.split(); mask = ImageChops.lighter(ImageChops.lighter(r, g), c).point(lambda v: 255 if v > 7 else 0).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.7))
            edge = Image.new('L', mask.size, 0); edge.paste(255, (3, 3, mask.width - 3, mask.height - 3)); mask = ImageChops.multiply(mask, edge.filter(ImageFilter.GaussianBlur(1.5))); new.putalpha(mask)
            sheet.paste(new if k == 1 else new.resize((w, h), Image.LANCZOS), ((w + GAP) * (f - 1), i * (BOOK[2] + GAP)))
    sheet.save(f'{out}/{key}.webp', quality=80, method=6, alpha_quality=80, exif=f'{at[0][0]} {at[0][1]}'.encode()); print(key, flush=True)

def lay():
    """Where each look's book is, read back from the sheets."""
    rows = [(os.path.basename(f)[:-5], Image.open(f).info['exif'].decode().split()) for f in sorted(glob.glob(f'{ROOT}/public/looks/acts/*.webp'))]
    with open(f'{ROOT}/src/pages/hub/frames.gen.ts', 'w', newline='\n') as f:
        f.write(f'''// Made by scripts/room-art/acts.sh. Do not edit.
/** The frames of public/looks/acts/<look>.webp, in points of a room 1280 wide: how many, how wide and high one is, the top of its row in the sheet. GAP lies between two. */
export const FRAMES = {{ books: [{BOOK[0]}, {BOOK[1]}, {BOOK[2]}, 0], comics: [{COMIC[0]}, {COMIC[1]}, {COMIC[2]}, {BOOK[2] + GAP}] }}
export const GAP = {GAP}
/** Where the frames lie in the room: the comic, and the book of each look. */
export const COMIC = [{AT[0]}, {AT[1]}]
export const BOOK: Record<string, number[]> = {{
''' + ''.join(f"  '{k}': [{x}, {y}],\n" for k, (x, y) in rows) + '}\n')
    print(len(rows), 'looks')

if sys.argv[1] == '--list': lay()
else: draw(os.environ['tmp'], os.environ['out'], sys.argv[1])
