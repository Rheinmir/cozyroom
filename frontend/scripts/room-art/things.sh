#!/usr/bin/env bash
# The outline of each thing in the room, for the light around it (FE-A33): src/pages/hub/things.gen.ts. Run it when something in room.cpp has moved; a few seconds.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT; to=${OUT:-$here/../../src/pages/hub/things.gen.ts}
g++ -O3 -march=native -ffast-math -pthread -Wno-narrowing "$here/room.cpp" -o "$tmp/room"
ROOM_THINGS=1 "$tmp/room" look 640 1 "$tmp/things" /dev/null 2>/dev/null
node "$here/things.mjs" "$tmp/things" "$to"
