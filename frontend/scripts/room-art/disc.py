"""The light on the label of the record in one look: see disc.sh. The label is drawn once white and once black. White less black is what the light does to a colour, black is what lies over it (haze, ink)."""
import os, subprocess, sys
from PIL import Image, ImageChops

HERE, TMP = os.environ['here'], os.environ['tmp']
BOX = (299, 662, 28, 25)   # in a picture 1280 wide
R = '.17'   # of the record's .34; the label in the picture has .11, too small to know a cover by
GAP = 2
WIN = ' '.join(f'{v / 1.28:.2f}' for v in (BOX[0] - 60, BOX[1] - 60, BOX[0] + BOX[2] + 60, BOX[1] + BOX[3] + 60))

def light(key):
    own = key not in ('dune', 'gouache'); order = [f'{TMP}/orders/{key}.txt'] if own else []; raw, px = f'{TMP}/{key}.raw', f'{TMP}/{key}.px'; seen = []
    for v in '10':
        subprocess.run([f'{TMP}/room', 'look' if own else key, '1280', '49', raw, *order], env={**os.environ, 'ROOM_LABEL': v, 'ROOM_LR': R, 'ROOM_WIN': WIN}, check=True, stderr=subprocess.DEVNULL)
        subprocess.run([f'{TMP}/gouache', raw, px, '1'] if key == 'gouache' else [f'{TMP}/tone', 'look' if own else key, raw, px, *order], check=True)
        seen.append(Image.frombytes('RGBA', (1280, 1280), open(px, 'rb').read()).convert('RGB').crop((BOX[0], BOX[1], BOX[0] + BOX[2], BOX[1] + BOX[3])))
    os.remove(raw); os.remove(px); white, black = seen
    two = Image.new('RGB', (BOX[2] * 2 + GAP, BOX[3])); two.paste(ImageChops.subtract(white, black), (0, 0)); two.paste(black, (BOX[2] + GAP, 0))
    two.save(f"{os.environ['out']}/{key}/disc.webp", quality=90, method=6); print(key, flush=True)

def place():
    """The label as a matrix of the page, and the part of it the horn leaves in sight, from top to bottom column by column."""
    n = 2560; f = f'{TMP}/tags'
    m = subprocess.run([f'{TMP}/room', 'look', str(n), '1', f, '/dev/null'], env={**os.environ, 'ROOM_THINGS': '1', 'ROOM_LABEL': '1', 'ROOM_LR': R, 'ROOM_WIN': WIN}, capture_output=True, text=True, check=True).stdout.split()
    n *= 2; b = open(f, 'rb').read()[4:]; k = 1000 / n; top, end = [], []
    for x in range(int((BOX[0] - 20) / 1280 * n), int((BOX[0] + BOX[2] + 20) / 1280 * n)):
        on = [y for y in range(int((BOX[1] - 20) / 1280 * n), int((BOX[1] + BOX[3] + 20) / 1280 * n)) if b[y * n + x] == 27]
        if on: top.append((x + .5, on[0])); end.append((x + .5, on[-1] + 1))
    pick = lambda l: l[::5] + l[-1:]; line = [(top[0][0] - .5, (top[0][1] + end[0][1]) / 2), *pick(top), *pick(end)[::-1]]
    with open(f'{HERE}/../../src/pages/hub/disc.gen.ts', 'w', newline='\n') as g:
        g.write('// Made by scripts/room-art/disc.sh. Do not edit.\n/** The label of the record on the gramophone: a circle of radius 1 laid down where it lies, as a matrix; and what the horn leaves of it in sight, in thousandths of the picture. */\n'
                f"export const DISC = 'matrix({' '.join(m)})'\nexport const SEEN = 'M{'L'.join(f'{x * k:.2f} {y * k:.2f}' for x, y in line)}Z'\n"
                f'/** The light on it, public/looks/acts/<look>/disc.webp, two pictures side by side: where they lie in a room 1280 wide, their width and height, what lies between them. */\nexport const LIGHT = [{", ".join(map(str, BOX))}, {GAP}] as const\n')

place() if sys.argv[1] == '--place' else light(sys.argv[1])
