#!/usr/bin/env bash
docker rm -f cozy-go cozy-rs cozy-pg-go cozy-pg-rs >/dev/null 2>&1 || true
docker network rm cozy-testenv >/dev/null 2>&1 || true
echo "[testenv] down"
