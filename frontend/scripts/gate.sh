#!/usr/bin/env bash
# Everything that must pass before a frontend deploy. Changes nothing in production.
#   bash frontend/scripts/gate.sh [image-tag]
# 0. first, the pure-logic checks: every frontend/src/**/*.check.ts, run by the HOST node (Node >= 23.6
#    strips TypeScript types itself; the build image's node:20 cannot), so a failing one stops the gate
# 1. builds the image: Dockerfile.frontend runs fe-static.mjs first, a violation stops the build
#    and the image starts with its own nginx.conf: pages open, /feeds/ answers only the addresses it lists
# 2. opens that exact build in a browser against fake data (fe-ui-check.mjs)
#    in three browsers beside each other (one alone: 498 s, three: 258 s for the same checks, 26/12/2026),
#    except the two that measure time, they run with nothing beside them: FE-P13, how long scrolling blocks the screen
#    (24/12/2026: with 120 other pages open it read 676 ms, alone under 200 every time), and FE-A33, the mouse on its way to a card
# 3. one round, no more (the owner, 26/12/2026: "bớt unittest đi unit test 1 vòng thôi"). That a check still catches its old bug is
#    proved once, when the check is written or changed: fe-ui-check.mjs --only <its name> --self-test
#    a gate that was stopped goes on where it was: same command, checks already passed on this build are kept
#    (resume-test.sh proves that first)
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
node frontend/scripts/gallery/build.mjs --check || { echo "GATE: a look is older than the lines it is made from"; exit 1; }
python3 -B frontend/scripts/reports-digest.py --self-test > "$TMP/check" || { cat "$TMP/check"; echo "GATE: the reports let a made-up number through"; exit 1; }
docker build -t "$TAG" -f Dockerfile.frontend . > "$TMP/build.log" 2>&1 || { grep -E 'FAIL|FE-|rror' "$TMP/build.log" || tail -30 "$TMP/build.log"; echo "GATE: build failed"; exit 1; }
C="$(docker create "$TAG")"; docker cp "$C:/usr/share/nginx/html" "$TMP/dist" > /dev/null; docker rm "$C" > /dev/null
W="$(docker run -d "$TAG")"; trap 'rm -rf "$TMP"; docker rm -f "$W" > /dev/null 2>&1' EXIT
code() { docker exec "$W" sh -c "wget -S -T 5 -O /dev/null 'http://127.0.0.1$1' 2>&1 | awk '/HTTP\//{print \$2; exit}'"; }
for _ in 1 2 3 4 5 6 7 8 9 10; do [ "$(code /)" = 200 ] && break; sleep 1; done
for want in 200:/ 200:/explore/arxiv 200:/bao/index.json 200:/looks/g-halong.css 200:/looks/t/tron.webp 200:/looks/room/tron.webp 404:/looks/none.css 404:/feeds/arxiv/other/0 404:/feeds/arxiv/all/10 404:/feeds/http://example.org 200:/f/any; do
  got="$(code "${want#*:}")"; [ "$got" = "${want%%:*}" ] || { echo "GATE: nginx.conf answers '${got:-nothing}' for ${want#*:}, expected ${want%%:*}"; docker logs "$W" 2>&1 | tail -3; exit 1; }
done
# forms are a service of their own: the address must lead there (200, or 502/504 where this machine cannot reach it), never to the music backend or to a page
case "$(code /api/v1/forms/health)" in 200|502|504|'') ;; *) echo "GATE: /api/v1/forms does not lead to the forms service"; exit 1 ;; esac
# so is the trace service, and the door writes one JSON line for each request without what stands behind the "?" (trace/mark.go reads it)
case "$(code /api/v1/trace/ping)" in 200|502|504|'') ;; *) echo "GATE: /api/v1/trace does not lead to the trace service"; exit 1 ;; esac
docker exec "$W" wget -q -T 5 -O /dev/null --header 'traceparent: 00-0af7651916cd43dd8448eb211c80319c-0000000000000001-01' 'http://127.0.0.1/bao/index.json?q=private' && sleep 0.3
docker logs "$W" 2>/dev/null | grep '/bao/index.json' | tail -n 1 | python3 -c 'import json,sys; l=sys.stdin.read(); x=json.loads(l); sys.exit(not (x["trace"]=="0af7651916cd43dd8448eb211c80319c" and x["s"]==200 and "private" not in l))' || { echo "GATE: the line nginx writes for a request is not the one the trace service reads"; exit 1; }
docker exec "$W" sh -c "ps | grep -q '[9]0-feeds-warm'" || { echo "GATE: feeds-warm.sh does not run in the image"; exit 1; }
# the other apps of the house read the look of the day in this list, and nothing else here (FE-A32)
open_to() { docker exec "$W" wget -q -T 5 -S -O /dev/null "http://127.0.0.1$1" 2>&1 | grep -ci 'access-control-allow-origin: \*'; }
[ "$(open_to /bao/index.json)" = 1 ] && [ "$(open_to /bao/base.json)" = 0 ] || { echo "GATE: /bao/index.json must be open to the other apps of the house, and only it"; exit 1; }
papers() { docker exec "$W" wget -q -T 5 -O - http://127.0.0.1/bao/papers.json; }
papers | grep -q '"by"' || { echo "GATE: /bao/papers.json is not the one of the image"; exit 1; }
docker exec "$W" sh -c 'mkdir -p /usr/share/nginx/html/bao/live && echo morning > /usr/share/nginx/html/bao/live/papers.json'
[ "$(papers)" = morning ] || { echo "GATE: the summaries of the morning do not replace those of the image"; exit 1; }
# an issue written in the morning comes before those of the image, and an address that is no issue stays closed
docker exec "$W" sh -c 'mkdir -p /usr/share/nginx/html/bao/issues/img && cd /usr/share/nginx/html/bao/issues && for f in index.json 2099-01-01.json bao.md img/x.webp; do echo morning > $f; done'
for f in bao/index.json bao/2099-01-01.json bao.md bao/img/x.webp; do
  [ "$(docker exec "$W" wget -q -T 5 -O - "http://127.0.0.1/$f")" = morning ] || { echo "GATE: /$f does not show the issue of the morning"; exit 1; }
done
[ "$(open_to /bao/index.json)" = 1 ] || { echo "GATE: the list of the morning is closed to the other apps of the house"; exit 1; }
docker exec "$W" wget -q -T 5 -O - http://127.0.0.1/bao/base.json | grep -q '"reports"' || { echo "GATE: /bao/base.json is not the list of the image"; exit 1; }
[ "$(code /bao/2098-01-01.json)" = 404 ] || { echo "GATE: an issue that does not exist answers"; exit 1; }
docker rm -f "$W" > /dev/null
echo "nginx.conf: starts, addresses PASS, feeds are kept warm"
bash frontend/scripts/resume-test.sh "$TMP/dist" || { echo "GATE: FAIL, a stopped check run would start over"; exit 1; }
R=0
ALONE='FE-P13|FE-A33' P=()
for i in 1 2 3; do node frontend/scripts/fe-ui-check.mjs --dist "$TMP/dist" --skip "$ALONE" --part $i/3 > "$TMP/ui$i" 2>&1 & P+=($!); done
for p in "${P[@]}"; do wait "$p" || R=1; done
node frontend/scripts/fe-ui-check.mjs --dist "$TMP/dist" --only "$ALONE" > "$TMP/ui4" 2>&1 || R=1
cat "$TMP"/ui[1-4]
[ $R = 0 ] && echo "GATE: PASS, image $TAG can be pushed" || { echo "GATE: FAIL, do not deploy"; exit 1; }
