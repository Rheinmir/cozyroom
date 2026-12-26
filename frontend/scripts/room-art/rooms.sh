#!/usr/bin/env bash
# Draws the room of a look, public/looks/room/<key>.webp: rooms.mjs says what it is made of, room.cpp builds and lights it, tone.cpp colours and inks it.
# A new look: a line in rooms.mjs (ROOMS, or HINTS for one of the gallery), then   rooms.sh <key>     All of them (about 40 minutes): rooms.sh
# SIZE, SAMPLES and OUT can be set for a quick look: SIZE=400 SAMPLES=9 OUT=/tmp/rooms rooms.sh tron
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); size=${SIZE:-1280}; samples=${SAMPLES:-49}; out=${OUT:-$here/../../public/looks/room}; tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT; mkdir -p "$out"
for p in room tone; do g++ -O3 -march=native -ffast-math -pthread -Wno-narrowing "$here/$p.cpp" -o "$tmp/$p"; done
node "$here/rooms.mjs" "$tmp/orders" "$@"
draw() { local k; k=$(basename "$1" .txt); "$tmp/room" look "$size" "$samples" "$tmp/$k.raw" "$1" 2>/dev/null; "$tmp/tone" look "$tmp/$k.raw" "$tmp/$k.px" "$1"
  python3 -c "import sys; from PIL import Image; n=int(sys.argv[2]); Image.frombytes('RGBA',(n,n),open(sys.argv[1],'rb').read()).save(sys.argv[3],quality=78,method=6,alpha_quality=85)" "$tmp/$k.px" "$size" "$out/$k.webp"; rm -f "$tmp/$k.raw" "$tmp/$k.px"; echo "$k"; }
export -f draw; export tmp size samples out ROOM_THREADS=${ROOM_THREADS:-8}
find "$tmp/orders" -name '*.txt' | sort | xargs -P 2 -I{} bash -c 'draw {}' | python3 "$here/pace.py" "$(ls "$tmp/orders" | wc -l)" 2
[ -n "${OUT:-}" ] || python3 "$here/icons.py" "$@"   # the same room, small
