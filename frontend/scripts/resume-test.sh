#!/usr/bin/env bash
# A browser check run that is stopped halfway must go on, not start over (24/12/2026: six runs hit their time
# limit, every result was thrown away, and the half-finished ones were printed as FAIL).
#   bash frontend/scripts/resume-test.sh <dist> [fe-ui-check.mjs]
set -uo pipefail
CHECK="${2:-$(dirname "$0")/fe-ui-check.mjs}"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT; export FE_UI_KEEP="$T/keep"
DIST="$T/dist"; cp -r "$1" "$DIST"   # a copy, one byte of it is changed below
bad() { echo "resume-test: FAIL, $1"; cat "$T/one" "$T/two" 2>/dev/null | cut -c1-200; exit 1; }
node "$CHECK" --dist "$DIST" --only FE-A1 > "$T/one" 2>&1 & P=$!
for _ in $(seq 300); do grep -q '^PASS' "$T/one" && break; kill -0 $P 2>/dev/null || break; sleep .1; done
kill -TERM $P 2>/dev/null; wait $P; E=$?
grep -q '^PASS' "$T/one" || bad "no result was printed before the stop"
[ $E = 2 ] || bad "a stopped run ended with exit $E, not 2"
grep -q '^FAIL' "$T/one" && bad "a stopped run called something a FAIL"
N="$(grep -c '^PASS' "$T/one")"
first="$(grep -m1 '^PASS' "$T/one" | cut -c7-40)"
timeout 100 node "$CHECK" --dist "$DIST" --only "$first" > "$T/two" 2>&1 || bad "the second run did not pass"
grep -q 'kept: already passed' "$T/two" || bad "the second run started over"
printf ' ' >> "$DIST/index.html"
timeout 100 node "$CHECK" --dist "$DIST" --only "$first" > "$T/two" 2>&1
grep -q 'kept: already passed' "$T/two" && bad "a result was reused for a different build"
echo "resume-test: PASS, $N kept after a stop, none kept for another build"
