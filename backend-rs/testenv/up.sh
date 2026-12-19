#!/usr/bin/env bash
# Isolated test env: two Postgres 16 copies restored from a read-only pg_dump of
# production, the current Go backend (golden) and the Rust backend, all on an
# internal Docker network with no Internet access (so background enrichers in
# the Go image cannot write to its DB copy). Never points anything at prod.
#   up.sh go      -> pg copies + Go golden
#   up.sh rs      -> (re)start the Rust container from the local image cozy-rs:dev
#   up.sh all     -> both
#   up.sh reset   -> restore both DB copies from the dump and restart the apps
set -euo pipefail
cd "$(dirname "$0")"
NET=cozy-testenv
GO_IMAGE=${GO_IMAGE:-cozyroom-backend:trfix-test}   # same digest as production :k8s (Go)
RS_IMAGE=${RS_IMAGE:-cozy-rs:dev}
DUMP=data/cozyroom.dump
# Production /data (PV k8s-data), mounted READ-ONLY: without the image files the Go
# backend clears artists.image_path on startup, which production never does.
DATA_DIR=${DATA_DIR:-/mnt/c/Users/olive/orca/k8s-data}
what=${1:-all}

docker network inspect $NET >/dev/null 2>&1 || docker network create --internal $NET >/dev/null

if [[ ! -s $DUMP ]]; then
  mkdir -p data
  echo "[testenv] pg_dump (read-only) from production postgres-0 ..."
  kubectl -n cozyroom-k8s exec postgres-0 -- pg_dump -U cozyroom -d cozyroom -Fc > $DUMP
fi

pg_up() {  # name
  local n=$1
  if ! docker ps --format '{{.Names}}' | grep -qx "$n"; then
    docker rm -f "$n" >/dev/null 2>&1 || true
    docker run -d --name "$n" --network $NET -e POSTGRES_USER=cozyroom -e POSTGRES_PASSWORD=cozyroom -e POSTGRES_DB=cozyroom postgres:16-alpine >/dev/null
    until docker exec "$n" pg_isready -U cozyroom -d cozyroom >/dev/null 2>&1; do sleep 1; done
    sleep 2
    docker exec -i "$n" pg_restore -U cozyroom -d cozyroom --no-owner --no-privileges < $DUMP 2>/dev/null || true
    echo "[testenv] $n restored: $(docker exec "$n" psql -U cozyroom -d cozyroom -Atc 'select count(*) from tracks') tracks"
  fi
}

app_up() {  # name image dbhost
  local n=$1 img=$2 db=$3
  case "$db" in cozy-pg-go|cozy-pg-rs) ;; *) echo "refusing: DB host $db is not a local test copy" >&2; exit 2;; esac
  docker rm -f "$n" >/dev/null 2>&1 || true
  docker run -d --name "$n" --network $NET \
    -e DATABASE_URL="postgres://cozyroom:cozyroom@$db:5432/cozyroom?sslmode=disable&default_query_exec_mode=simple_protocol" \
    -e MUSIC_PATH=/music -e COZYROOM_OWNER_PASSWORD=testenv-owner-pw \
    -v "$DATA_DIR/artist-images:/data/artist-images:ro" -v "$DATA_DIR/covers:/data/covers:ro" \
    "$img" >/dev/null
  for i in $(seq 1 60); do
    docker run --rm --network $NET python:3.12-alpine python -c "import urllib.request,sys;urllib.request.urlopen('http://$n:8080/api/stats',timeout=2)" >/dev/null 2>&1 && { echo "[testenv] $n ready"; return; }
    sleep 1
  done
  echo "[testenv] $n not ready" >&2; docker logs --tail 30 "$n" >&2; exit 1
}

reset() {  # name: drop + restore the copy from the dump (undo writes made by test cases)
  docker exec "$1" psql -U cozyroom -d postgres -qc 'DROP DATABASE IF EXISTS cozyroom WITH (FORCE)' -c 'CREATE DATABASE cozyroom OWNER cozyroom' >/dev/null
  docker exec -i "$1" pg_restore -U cozyroom -d cozyroom --no-owner --no-privileges < $DUMP 2>/dev/null || true
  echo "[testenv] $1 reset"
}

case $what in
  reset) for n in cozy-pg-go cozy-pg-rs; do docker ps --format '{{.Names}}' | grep -qx $n && reset $n; done
         for n in cozy-go cozy-rs; do docker ps --format '{{.Names}}' | grep -qx $n || continue
           docker restart $n >/dev/null
           until docker run --rm --network $NET python:3.12-alpine python -c "import urllib.request;urllib.request.urlopen('http://$n:8080/api/stats',timeout=2)" >/dev/null 2>&1; do sleep 1; done
           echo "[testenv] $n ready"; done ;;
  go)  pg_up cozy-pg-go; app_up cozy-go "$GO_IMAGE" cozy-pg-go ;;
  rs)  pg_up cozy-pg-rs; app_up cozy-rs "$RS_IMAGE" cozy-pg-rs ;;
  all) pg_up cozy-pg-go; pg_up cozy-pg-rs; app_up cozy-go "$GO_IMAGE" cozy-pg-go; app_up cozy-rs "$RS_IMAGE" cozy-pg-rs ;;
esac
