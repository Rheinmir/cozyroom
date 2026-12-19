#!/usr/bin/env bash
# Build the Rust backend (musl) and wrap it into image cozy-rs:dev, then restart cozy-rs.
set -euo pipefail
cd "$(dirname "$0")/.."
export CARGO_TARGET_DIR=${CARGO_TARGET_DIR:-$HOME/.cache/cozyroom-rs-target}
if ! out=$(cargo build --release 2>&1); then
  echo "$out" | grep -E "^(error|warning)" -A8 | head -80; echo "[build-dev] cargo build FAILED" >&2; exit 1
fi
echo "$out" | grep -E "^warning" -A4 | head -20 || true
ctx=$(mktemp -d); cp "$CARGO_TARGET_DIR/release/cozyroom-backend" "$ctx/"
docker build -q -t cozy-rs:dev -f testenv/dev.Dockerfile "$ctx" >/dev/null && rm -rf "$ctx"
bash testenv/up.sh rs
