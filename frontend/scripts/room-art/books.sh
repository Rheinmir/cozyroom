#!/usr/bin/env bash
# The book of each look's shelf that leans out of it (FE-A36): src/pages/hub/shelf.gen.ts. Every look has other books, so the renderer is asked which one can. Run it after a new look is in rooms.mjs, or when the shelf has moved; about 20 seconds.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT; to=${OUT:-$here/../../src/pages/hub/shelf.gen.ts}; export tmp
g++ -O3 -march=native -ffast-math -pthread -Wno-narrowing "$here/room.cpp" -o "$tmp/room"
node "$here/rooms.mjs" "$tmp/orders"; export ROOM_BOOK=1 ROOM_THREADS=3
{ find "$tmp/orders" -name '*.txt' | xargs -P 4 -I{} bash -c 'echo "$(basename "$1" .txt) $("$tmp/room" look 500 1 /dev/null "$1" 2>/dev/null)"' _ {}
  for m in dune gouache; do echo "$m $("$tmp/room" "$m" 500 1 /dev/null 2>/dev/null)"; done; } | sort > "$tmp/list"
{ echo '// Made by scripts/room-art/books.sh. Do not edit.'; echo '/** One standing book on the shelf of each look, in thousandths of the picture: the lower left corner of its back, how wide and how high that is. */'
  echo 'export const SHELF: Record<string, number[]> = {'; awk '{printf "  \x27%s\x27: [%s, %s, %s, %s],\n",$1,$2,$3,$4,$5}' "$tmp/list"; echo '}'; } > "$to"
wc -l < "$tmp/list"
