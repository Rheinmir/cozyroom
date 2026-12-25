#!/usr/bin/env bash
# Draws the rooms of Dune and Gouache (public/looks/room/) and the pictures of the look Gouache (src/styles/gouache/); rooms.sh draws the rooms of all other looks. The room is a small 3D scene (room.cpp), lit by rt.h and
# coloured and inked like a storybook by tone.cpp.
# gouache.cpp paints with a flat brush instead: the same room, the palm court (court.h), the frame (frame.cpp) and the palm leaves (crest.cpp).
# A new thing in a corner is a few lines in scene(); then run this (about five minutes) and rooms.sh
# and check SPOTS in src/pages/hub/room.ts. Needs g++ and Python with PIL.   make.sh [size] [samples] [out dir] [out dir of Gouache]
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); size=${1:-1600}; samples=${2:-144}; out=${3:-$here/../../public/looks/room}; tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
g++ -O3 -march=native -ffast-math -pthread "$here/room.cpp" -o "$tmp/room"; g++ -O3 -march=native -ffast-math -pthread "$here/tone.cpp" -o "$tmp/tone"
for m in dune; do
  "$tmp/room" $m "$size" "$samples" "$tmp/raw"; "$tmp/tone" $m "$tmp/raw" "$tmp/rgba"
  python3 -c "import sys; from PIL import Image; n=int(sys.argv[2]); Image.frombytes('RGBA',(n,n),open(sys.argv[1],'rb').read()).save(sys.argv[3],quality=82,method=6,alpha_quality=90)" "$tmp/rgba" "$size" "$out/$m.webp"
done
# ── Gouache ──
b() { g++ -O3 -march=native -ffast-math -pthread -Wno-narrowing "$here/$1.cpp" -o "$tmp/$1"; }; b gouache; b frame; b crest
for m in gouache court tall; do "$tmp/room" $m "$size" "$samples" "$tmp/raw"; "$tmp/gouache" "$tmp/raw" "$tmp/$m.px" $([ $m = gouache ] && echo 1 || echo 0); done
"$tmp/frame" 1024 "$tmp/raw"; "$tmp/gouache" "$tmp/raw" "$tmp/f.px" 1 .5; "$tmp/frame" 1024 "$tmp/raw" 1; "$tmp/gouache" "$tmp/raw" "$tmp/e.px" 0 .5
"$tmp/frame" 1024 "$tmp/raw" 2; "$tmp/gouache" "$tmp/raw" "$tmp/s.px" 1 .9; "$tmp/crest" 900 "$tmp/raw"; "$tmp/gouache" "$tmp/raw" "$tmp/c.px" 1 .5
python3 - "$tmp" "$size" "$out" "${4:-$here/../../src/styles/gouache}" <<'PY'
import sys; from PIL import Image
tmp, n, out, g = sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4]; k = n / 1600
rd = lambda name, s: Image.frombytes('RGBA', (s, s), open(f'{tmp}/{name}.px', 'rb').read())
sv = lambda im, path, q: im.save(path, quality=q, method=6, alpha_quality=80)
sv(rd('gouache', n), f'{out}/gouache.webp', 70)
sv(rd('court', n).convert('RGB').crop((0, int(300 * k), n, n)), f'{g}/gou-bg.webp', 52); sv(rd('tall', n).convert('RGB').crop((int(200 * k), 0, int(1400 * k), n)), f'{g}/gou-tall.webp', 54)
sv(rd('f', 1024).resize((640, 640), Image.LANCZOS), f'{g}/gou-frame.webp', 80); sv(rd('e', 1024).convert('RGB').crop((0, 2, 1024, 46)).resize((1024, 20), Image.LANCZOS), f'{g}/gou-edge.webp', 80)
sv(rd('c', 900).crop((48, 275, 848, 675)).resize((480, 240), Image.LANCZOS), f'{g}/gou-crest.webp', 82); sv(rd('s', 1024).crop((0, 0, 1024, 206)), f'{g}/gou-stroke.webp', 60)
PY
