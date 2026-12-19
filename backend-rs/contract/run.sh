#!/usr/bin/env bash
# run.sh record|compare go|rs <group> [--only a,b]  -> runs harness.py inside the testenv network
set -euo pipefail
cd "$(dirname "$0")"
cmd=$1; shift
if [[ $cmd == diff ]]; then  # run.sh diff <group> [--only ...]
  exec docker run --rm --network cozy-testenv -v "$PWD":/c -w /c python:3.12-alpine python harness.py diff http://cozy-go:8080 "$@" --rs http://cozy-rs:8080
fi
tgt=$1; shift
exec docker run --rm --network cozy-testenv -v "$PWD":/c -w /c python:3.12-alpine python harness.py "$cmd" "http://cozy-$tgt:8080" "$@"
