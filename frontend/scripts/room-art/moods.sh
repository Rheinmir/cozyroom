#!/usr/bin/env bash
# What each look shows while a background sound is heard (FE-A39), public/looks/moods/<look>/<sound>.webp and src/pages/hub/moods.gen.ts.
# The weather and the water stand on the stage outside the window, the fire and the noises run on the screen; room.cpp draws them with the room. After rooms.sh:   moods.sh <key…>     All of them (about an hour): moods.sh
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); tmp=$(mktemp -d -p "${TMPDIR:-/dev/shm}"); trap 'rm -rf "$tmp"' EXIT; out=${OUT:-$here/../../public/looks/moods}; mkdir -p "$out"
for p in room tone gouache; do g++ -O3 -march=native -ffast-math -pthread -Wno-narrowing "$here/$p.cpp" -o "$tmp/$p"; done
node "$here/rooms.mjs" "$tmp/orders" "$@"; n=$(ls "$tmp/orders" | wc -l); for m in dune gouache; do if [ $# = 0 ] || [[ " $* " == *" $m "* ]]; then n=$((n + 1)); fi; done
export here tmp out ROOM_THREADS=${ROOM_THREADS:-5}
for n in $(python3 -c 'import glob, sys; from PIL import Image; print(*{Image.open(f).width for f in glob.glob(sys.argv[1] + "/../../public/looks/room/*.webp")})' "$here"); do ROOM_THINGS=1 "$tmp/room" look "$n" 1 "$tmp/where$n" /dev/null 2>/dev/null; done   # which points are glass, which are cloth
{ find "$tmp/orders" -name '*.txt' -printf '%f\n' | sed 's/\.txt$//'; for m in dune gouache; do if [ $# = 0 ] || [[ " $* " == *" $m "* ]]; then echo $m; fi; done; } | sort | xargs -P "${JOBS:-4}" -I{} python3 "$here/moods.py" {} | python3 "$here/pace.py" "$n" "${JOBS:-4}"
[ -n "${OUT:-}" ] || python3 "$here/moods.py" --list
