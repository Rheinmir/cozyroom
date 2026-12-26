#!/usr/bin/env bash
# The frames of every thing of the room at work (FE-A36), public/looks/acts/<look>/<name>.webp and src/pages/hub/frames.gen.ts.
# The renderer moves the thing itself and draws only the piece of the picture around it, with the room's own light, colours and ink. After rooms.sh:   acts.sh <key…>     All of them (about two hours, let it run by itself): acts.sh     Only some things: ONLY="music films" acts.sh
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); tmp=$(mktemp -d -p "${TMPDIR:-/dev/shm}"); trap 'rm -rf "$tmp"' EXIT; out=${OUT:-$here/../../public/looks/acts}; mkdir -p "$out"
for p in room tone gouache; do g++ -O3 -march=native -ffast-math -pthread -Wno-narrowing "$here/$p.cpp" -o "$tmp/$p"; done
node "$here/rooms.mjs" "$tmp/orders" "$@"; n=$(ls "$tmp/orders" | wc -l); for m in dune gouache; do if [ $# = 0 ] || [[ " $* " == *" $m "* ]]; then n=$((n + 1)); fi; done
export here tmp out ROOM_THREADS=${ROOM_THREADS:-5}
{ find "$tmp/orders" -name '*.txt' -printf '%f\n' | sed 's/\.txt$//'; for m in dune gouache; do if [ $# = 0 ] || [[ " $* " == *" $m "* ]]; then echo $m; fi; done; } | sort | xargs -P "${JOBS:-4}" -I{} python3 "$here/acts.py" {} | python3 "$here/pace.py" "$n" "${JOBS:-4}"
[ -n "${OUT:-}" ] || python3 "$here/acts.py" --list
