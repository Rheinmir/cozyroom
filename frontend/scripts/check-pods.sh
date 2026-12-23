#!/usr/bin/env bash
# Right after a rollout: ask EVERY frontend pod for the bundle, not just the one the service picks.
# (Dec 2026: one pod of three took 22-26 s, so a third of page loads hung while the site "worked".)
# Read-only. FE-P11: each file <= 3 s. FE-P12: gzip on. Also: all pods run the same build, and none
# was killed for running out of memory (23 Dec 2026: 22-25 restarts per pod while the site still "worked").
#   bash frontend/scripts/check-pods.sh        exit 1 = roll back, see .claude/skills/deploy-k8s-frontend
set -uo pipefail
NS="${NS:-cozyroom-k8s}" MAX="${MAX:-3}"
one() { # ip node
  local js css f out
  js=$(curl -sS -m 10 "http://$1/" | grep -oE '/assets/index-[^"]+\.(js|css)' | sort -u) || true
  [ -n "$js" ] || { echo "FAIL $2 ($1): index.html did not load"; return; }
  for f in $js; do
    out=$(curl -s -m 60 -o /dev/null -D - -H 'Accept-Encoding: gzip' -w 'T=%{time_total} C=%{http_code} S=%{size_download}' "http://$1$f" | tr -d '\r')
    awk -v m="$MAX" -v who="$2 ($1) $f" '
      tolower($0) ~ /^content-encoding: *gzip/ { gz = 1 }
      /T=.* C=/ { split($0, a, /[ =]/); t = a[2]; c = a[4]; s = a[6] }
      END { why = (c != 200 ? " HTTP " c : "") (t > m ? " slow, allowed " m " s" : "") (gz ? "" : " not compressed")
            printf "%s %s: %.2f s, %d KB%s\n", (why ? "FAIL" : "ok  "), who, t, s / 1024, (why ? " <-" why : "") }' <<< "$out"
  done
}
PODS=$(kubectl get pods -n "$NS" -l app=frontend --field-selector=status.phase=Running -o jsonpath='{range .items[*]}{.status.podIP} {.spec.nodeName}{"\n"}{end}') || exit 2
[ -n "$PODS" ] || { echo "no running frontend pod found"; exit 2; }
OUT=$(while read -r ip node; do one "$ip" "$node" & done <<< "$PODS"; wait)
sort <<< "$OUT"
[ "$(grep -oE 'index-[^ :]+\.js' <<< "$OUT" | sort -u | wc -l)" = 1 ] || { echo "FAIL pods run different builds"; exit 1; }
OOM=$(kubectl get pods -n "$NS" -l app=frontend -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.status.containerStatuses[0].restartCount}{" "}{.status.containerStatuses[0].lastState.terminated.reason}{"\n"}{end}' | awk '$3 == "OOMKilled" { print "FAIL " $1 " ran out of memory, restarts: " $2 }')
[ -z "$OOM" ] || { echo "$OOM"; exit 1; }
! grep -q '^FAIL' <<< "$OUT"
