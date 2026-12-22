#!/usr/bin/env bash
# Everything that must pass before a frontend deploy. Changes nothing in production.
#   bash frontend/scripts/gate.sh [image-tag]
# 0. first, the pure-logic checks: every frontend/src/**/*.check.ts, run by the HOST node (Node >= 23.6
#    strips TypeScript types itself; the build image's node:20 cannot), so a failing one stops the gate
# 1. builds the image: Dockerfile.frontend runs fe-static.mjs first, a violation stops the build
# 2. opens that exact build in a browser against fake data (fe-ui-check.mjs)
# 3. checks that the browser checks themselves still catch the old bugs (--self-test)
set -euo pipefail
cd "$(dirname "$0")/../.."
TAG="${1:-cozyroom-frontend:gate}"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
N=0
while IFS= read -r f; do
  N=$((N + 1))
  node "$f" > "$TMP/check" 2>&1 || { cat "$TMP/check"; echo "GATE: $f failed (needs Node >= 23.6 on the host: $(node --version))"; exit 1; }
done < <(find frontend/src -name '*.check.ts' | sort)
[ "$N" -gt 0 ] || { echo "GATE: no *.check.ts found"; exit 1; }
echo "check.ts: $N files PASS"
docker build -t "$TAG" -f Dockerfile.frontend . > "$TMP/build.log" 2>&1 || { grep -E 'FAIL|FE-|rror' "$TMP/build.log" || tail -30 "$TMP/build.log"; echo "GATE: build failed"; exit 1; }
C="$(docker create "$TAG")"; docker cp "$C:/usr/share/nginx/html" "$TMP/dist" > /dev/null; docker rm "$C" > /dev/null
node frontend/scripts/fe-ui-check.mjs --dist "$TMP/dist" > "$TMP/ui" 2>&1 & A=$!
node frontend/scripts/fe-ui-check.mjs --dist "$TMP/dist" --self-test > "$TMP/self" 2>&1 & B=$!
R=0; wait $A || R=1; wait $B || R=1
cat "$TMP/ui"; echo; cat "$TMP/self"
[ $R = 0 ] && echo "GATE: PASS, image $TAG can be pushed" || { echo "GATE: FAIL, do not deploy"; exit 1; }
