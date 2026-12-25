#!/usr/bin/env bash
# Draws the room of Trang chủ (src/pages/hub/room-{day,night,dune}.webp). The room is a small 3D scene (room.cpp), lit by rt.h and
# coloured and inked like a storybook by tone.cpp. A new thing in a corner is a few lines in scene(); then run this (about four minutes)
# and check SPOTS in src/pages/hub/room.ts. Needs g++ and Python with PIL.   make.sh [size] [samples] [out dir]
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); size=${1:-1600}; samples=${2:-144}; out=${3:-$here/../../src/pages/hub}; tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
g++ -O3 -march=native -ffast-math -pthread "$here/room.cpp" -o "$tmp/room"; g++ -O3 -march=native -ffast-math -pthread "$here/tone.cpp" -o "$tmp/tone"
for m in day night dune; do
  "$tmp/room" $m "$size" "$samples" "$tmp/raw"; "$tmp/tone" $m "$tmp/raw" "$tmp/rgba"
  python3 -c "import sys; from PIL import Image; n=int(sys.argv[2]); Image.frombytes('RGBA',(n,n),open(sys.argv[1],'rb').read()).save(sys.argv[3],quality=82,method=6,alpha_quality=90)" "$tmp/rgba" "$size" "$out/room-$m.webp"
done
