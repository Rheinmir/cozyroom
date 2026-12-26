#!/usr/bin/env bash
# The light of each room on the label of the record, public/looks/acts/<look>/disc.webp, and where the label is seen, src/pages/hub/disc.gen.ts (FE-A36).
# The page lays the cover of the song there and this light over it, as a game lights a thing. The picture of the room is not touched. About a minute for all:   disc.sh [key…]
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); tmp=$(mktemp -d -p "${TMPDIR:-/dev/shm}"); trap 'rm -rf "$tmp"' EXIT
for p in room tone gouache; do g++ -O3 -march=native -ffast-math -pthread -Wno-narrowing "$here/$p.cpp" -o "$tmp/$p"; done
node "$here/rooms.mjs" "$tmp/orders" "$@"
export here tmp out=${OUT:-$here/../../public/looks/acts} ROOM_THREADS=${ROOM_THREADS:-5}
{ find "$tmp/orders" -name '*.txt' -printf '%f\n' | sed 's/\.txt$//'; for m in dune gouache; do if [ $# = 0 ] || [[ " $* " == *" $m "* ]]; then echo $m; fi; done; } | sort > "$tmp/keys"
xargs -P "${JOBS:-4}" -I{} python3 "$here/disc.py" {} < "$tmp/keys" | python3 "$here/pace.py" "$(wc -l < "$tmp/keys")" "${JOBS:-4}"
python3 "$here/disc.py" --place
