#!/usr/bin/env bash
# The outline of each thing in the room, for the light around it (FE-A33): src/pages/hub/things.gen.ts. Run it when something in room.cpp has moved or a look was added; about a minute.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT; to=${OUT:-$here/../../src/pages/hub/things.gen.ts}
g++ -O3 -march=native -ffast-math -pthread -Wno-narrowing "$here/room.cpp" -o "$tmp/room"
node "$here/rooms.mjs" "$tmp/orders"; mkdir "$tmp/still" "$tmp/moved"
# every look, once at rest and once with every thing at the end of its movement (the book on the shelf is another one in every look and keeps its line):
# leaves grow by chance, so a plant is not the same plant in every look
export tmp ROOM_THINGS=1 ROOM_THREADS=2 end="$(python3 "$here/acts.py" --end)"
one() { local o=("$1" 640 1); case $1 in dune | gouache) ;; *) o=(look 640 1) ;; esac; local f="$tmp/orders/$1.txt"; [ -f "$f" ] || f=
  "$tmp/room" "${o[@]}" "$tmp/still/$1" $f > /dev/null 2>&1; ROOM_POSE="-1 0 1" ROOM_ACT="$end" "$tmp/room" "${o[@]}" "$tmp/moved/$1" $f > /dev/null 2>&1; }
export -f one; { ls "$tmp/orders" | sed 's/\.txt$//'; echo dune; echo gouache; } | sort -u | xargs -P "${JOBS:-8}" -I{} bash -c 'one {}'
node "$here/things.mjs" "$tmp/still" "$tmp/moved" "$to"
