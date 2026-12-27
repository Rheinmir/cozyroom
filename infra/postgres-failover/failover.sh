#!/bin/sh
# Moves the site to the spare database when the primary is silent for DOWN_AFTER seconds.
# Order: stop the primary for good, only then promote the spare, only then turn the Service "postgres" to it.
# So never two databases take writes. The way back is failback.sh, by hand.
# It does nothing when: the spare was not in step just before the silence (also after a restart of the house:
# this script then knows nothing yet), the API does not answer, or somebody scaled the primary to 0 (maintenance).
set -u
DOWN_AFTER=${DOWN_AFTER:-180}
P=$POSTGRES_SERVICE_HOST
S=$POSTGRES_STANDBY_SERVICE_HOST
SA=/var/run/secrets/kubernetes.io/serviceaccount
URL=https://$KUBERNETES_SERVICE_HOST:$KUBERNETES_SERVICE_PORT
NS=$(cat $SA/namespace)
SVC=/api/v1/namespaces/$NS/services/postgres
STS=/apis/apps/v1/namespaces/$NS/statefulsets/postgres/scale
POD=/api/v1/namespaces/$NS/pods/postgres-0
MARK=cozyroom/failover

say() {
  echo "$(date -u +%FT%TZ) [postgres-failover] $1"
  [ -n "${TELEGRAM_BOT_TOKEN:-}" ] && [ -n "${TELEGRAM_CHAT_ID:-}" ] || return 0
  curl -s -m 10 -o /dev/null "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/sendMessage" \
    --data-urlencode "chat_id=$TELEGRAM_CHAT_ID" --data-urlencode "text=Cozyroom: $1" || true
}
# api METHOD PATH [merge patch]: the answer goes to /tmp/answer, the status code to stdout
api() {
  printf 'Authorization: Bearer %s\n' "$(cat $SA/token)" | curl -s -m 10 --cacert $SA/ca.crt -H @- \
    -X "$1" ${3:+-H 'Content-Type: application/merge-patch+json' --data "$3"} -o /tmp/answer -w '%{http_code}' "$URL$2"
}
q() { PGCONNECT_TIMEOUT=4 timeout 70 psql -h "$1" -U cozyroom -d cozyroom -XAtc "$2" 2>/dev/null; }
scale() { [ "$(api PATCH "$STS" "{\"spec\":{\"replicas\":$1}}")" = 200 ]; }
mark() { [ "$(api PATCH "$SVC" "{\"metadata\":{\"annotations\":{\"$MARK\":$1}}}")" = 200 ]; }

# Every step can be done again, so a restart in the middle goes on from the mark on the Service.
failover() {
  spare=$(q "$S" 'select pg_is_in_recovery()')
  if [ -z "$mark" ] && [ "$spare" != t ]; then
    say "the primary database is silent and the spare is not there to take over; nothing changed"
    in_step=0
    return
  fi
  if [ "$spare" = t ]; then
    mark "\"$(date -u +%FT%TZ)\"" && scale 0 || { say "cannot reach the API, nothing changed"; return; }
    n=0
    until [ "$(api GET "$POD")" = 404 ]; do
      n=$((n + 1))
      if [ $n -gt 45 ]; then
        scale 1 && mark null
        down= in_step=0   # not again before the spare was in step once more
        say "the primary does not stop, so the spare must not take over; the primary is started again"
        return
      fi
      sleep 2
    done
    q "$S" 'select pg_promote(true, 60)' >/dev/null
  fi
  # Asked again and not remembered: a promotion may end after its answer was lost.
  if [ "$(q "$S" 'select pg_is_in_recovery()')" != f ]; then
    say "the primary is stopped, the spare is not promoted yet; trying again"
    return
  fi
  if [ "$(api PATCH "$SVC" '{"spec":{"selector":{"app":"postgres-standby"}}}')" = 200 ]; then
    say "the primary database was silent, the site now uses the spare. Way back: infra/postgres-failover/failback.sh"
  else
    say "the spare is promoted, but the Service could not be turned to it; trying again"
  fi
}

down= in_step=0 told=
while :; do
  now=$(date +%s)
  if [ "$(api GET "$SVC")" != 200 ]; then
    echo "$(date -u +%FT%TZ) the API does not answer"; sleep 10; continue
  fi
  to=$(jq -r .spec.selector.app /tmp/answer) mark=$(jq -r ".metadata.annotations[\"$MARK\"] // empty" /tmp/answer)
  if [ "$to" = postgres-standby ]; then
    touch /tmp/on-spare; down= in_step=0   # not ready on purpose: the page "Theo dấu" then shows it
  elif [ -n "$mark" ]; then
    failover
  elif pg_isready -q -t 5 -h "$P" -U cozyroom; then
    [ -n "$down" ] && say "the primary answers again after $((now - down)) s"
    rm -f /tmp/on-spare; down= told=
    n=$(q "$P" "select count(*) from pg_stat_replication where state = 'streaming' and pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn) < 1048576")
    [ "${n:-0}" -ge 1 ] && in_step=$now
  else
    [ -z "$down" ] && down=$now && echo "$(date -u +%FT%TZ) the primary is silent"
    why=
    [ $in_step -ge $((down - 60)) ] || why="the spare was not in step with it"
    if [ "$(api GET "$STS")" != 200 ] || [ "$(jq -r '.spec.replicas // 0' /tmp/answer)" -lt 1 ]; then
      why="the primary was stopped by hand"
      in_step=0   # started again it needs time; the spare counts only after they were in step once more
    fi
    if [ $((now - down)) -lt "$DOWN_AFTER" ]; then
      :
    elif [ -z "$why" ]; then
      failover
    elif [ "$told" != "$why" ]; then
      say "the primary database is silent, the spare does not take over: $why"; told=$why
    fi
  fi
  touch /tmp/alive
  sleep 10
done
