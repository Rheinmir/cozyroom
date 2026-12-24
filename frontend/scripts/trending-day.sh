#!/usr/bin/env bash
# Presses "Làm mới" of the GitHub page once a morning when the list of the day is not there yet, and looks whether it came.
#   bash frontend/scripts/trending-day.sh [address of the app]
# Three tries, four minutes each: the server reads GitHub in about a minute, and says nothing when it could not.
set -u
B="${1:-http://localhost:30080}"; day=$(date -u +%F)
have() { curl -sf -m 20 "$B/api/trending/dates" | grep -q "^\[\"$day\""; }
for try in 1 2 3; do
  if have; then echo "list of $day is there"; exit 0; fi
  echo "try $try: asking for the list of $day"; curl -s -m 20 -X POST -o /dev/null "$B/api/trending/refresh"
  for _ in $(seq 24); do sleep "${STEP:-10}"; have && { echo "list of $day came in"; exit 0; }; done
done
echo "no list for $day"; exit 1
