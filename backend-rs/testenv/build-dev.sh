#!/usr/bin/env bash
# Build the Rust backend and wrap it into image cozy-rs:dev, then restart cozy-rs.
#   build-dev.sh          musl binary on top of the Go runtime image (ffmpeg etc.)
#   build-dev.sh --glibc  glibc binary on debian:bookworm-slim (perf runs, no ffmpeg)
set -euo pipefail
cd "$(dirname "$0")/.."
export CARGO_TARGET_DIR=${CARGO_TARGET_DIR:-$HOME/.cache/cozyroom-rs-target}
if [[ ${1:-} == --glibc ]]; then
  target=""; bin="$CARGO_TARGET_DIR/release/cozyroom-backend"
  dockerfile='FROM debian:bookworm-slim\nCOPY cozyroom-backend /app/server\nWORKDIR /app\nCMD ["./server"]\n'
else
  # ring's C code: the system gcc is good enough for the musl target
  export CC_x86_64_unknown_linux_musl=gcc AR_x86_64_unknown_linux_musl=ar
  target="--target x86_64-unknown-linux-musl"; bin="$CARGO_TARGET_DIR/x86_64-unknown-linux-musl/release/cozyroom-backend"
  dockerfile=""
fi
if ! out=$(cargo build --release $target 2>&1); then
  echo "$out" | grep -E "^(error|warning)" -A8 | head -80; echo "[build-dev] cargo build FAILED" >&2; exit 1
fi
echo "$out" | grep -E "^warning" -A4 | head -20 || true
ctx=$(mktemp -d); cp "$bin" "$ctx/"
if [[ -n $dockerfile ]]; then printf "$dockerfile" > "$ctx/Dockerfile"; else cp testenv/dev.Dockerfile "$ctx/Dockerfile"; fi
docker build -q -t cozy-rs:dev "$ctx" >/dev/null && rm -rf "$ctx"
bash testenv/up.sh rs
