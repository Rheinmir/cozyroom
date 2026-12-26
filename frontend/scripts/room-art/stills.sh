#!/usr/bin/env bash
# The cards of Studio Mono, public/looks/studio/<card>.webp: still.h builds one thing for each, the materials are those of its room.
#   stills.sh            all        stills.sh music top      only these      SIZE, SAMPLES and OUT as in rooms.sh
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); size=${SIZE:-640}; samples=${SAMPLES:-144}; out=${OUT:-$here/../../public/looks/studio}; tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT; mkdir -p "$out"
for p in room tone; do g++ -O3 -march=native -ffast-math -pthread -Wno-narrowing "$here/$p.cpp" -o "$tmp/$p"; done
node "$here/rooms.mjs" "$tmp" g-studiomono
# more sun and less sky than the room, on a ground a shade darker than the white things
sed -E 's/^sunk .*/sunk 1.75/; s/^airk .*/airk .46/; s/^seam .*//' "$tmp/g-studiomono.txt" > "$tmp/order"; echo 'seam d2d2d5' >> "$tmp/order"
draw() {   # a card that lies alone in its row is three times as wide as it is high: its picture is too
  local k=$1 n=$size h=$size wide=1; case $k in ai|system) wide=3.2; n=$((size * 2)); h=$((n * 10 / 32));; esac
  ROOM_WIDE=$wide ROOM_WIN="0 $((495 - 500 * h / n)) 1000 $((505 + 500 * h / n))" ROOM_STILL=$k "$tmp/room" look "$n" "$samples" "$tmp/$k.raw" "$tmp/order" 2>/dev/null; "$tmp/tone" look "$tmp/$k.raw" "$tmp/$k.px" "$tmp/order"
  python3 -c "import sys; from PIL import Image; n,h=int(sys.argv[2]),int(sys.argv[3]); Image.frombytes('RGBA',(n,n),open(sys.argv[1],'rb').read()).convert('RGB').crop((0,(n-h)//2,n,(n+h)//2)).save(sys.argv[4],quality=84,method=6)" "$tmp/$k.px" "$n" "$h" "$out/$k.webp"; rm -f "$tmp/$k".*; echo "$k"; }
[ $# -gt 0 ] || set -- music films books comics github arxiv top notes forms ai system
export -f draw; export tmp size samples out ROOM_THREADS=${ROOM_THREADS:-8}
printf "%s\n" "$@" | xargs -P 2 -I{} bash -c "draw {}"
