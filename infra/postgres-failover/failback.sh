#!/usr/bin/env bash
# The way back after a failover: the site returns from the spare database to the primary.
#   NS=cozyroom-k8s bash infra/postgres-failover/failback.sh
# The old data of the primary is kept in /var/lib/<pgdata folder>-old on its node. The site cannot use the
# database for about half a minute in step 4. It can be run again when it stopped half way.
set -euo pipefail
NS=${NS:-cozyroom-k8s}
k() { kubectl -n "$NS" "$@" </dev/null; }
sql() { k exec "$1" -c postgres -- psql -U cozyroom -d cozyroom -XAtc "$2"; }
wait_for() { # seconds, what, command...
  local n=$1 what=$2; shift 2
  until "$@"; do n=$((n - 2)); [ $n -gt 0 ] || { echo "STOP: $what"; exit 1; }; sleep 2; done
}
to=$(k get svc postgres -o 'jsonpath={.spec.selector.app}')
[ "$to" = postgres-standby ] || { echo "The site already uses the primary."; exit 0; }
[ "$(sql postgres-standby-0 'select pg_is_in_recovery()')" = f ] || { echo "STOP: the spare is not the leader"; exit 1; }

echo "1. the old primary stays off, its data is put aside"
k scale sts/postgres --replicas=0
k wait --for=delete pod/postgres-0 --timeout=90s
node=$(k get sts postgres -o 'jsonpath={.spec.template.spec.nodeSelector.kubernetes\.io/hostname}')
image=$(k get sts postgres -o 'jsonpath={.spec.template.spec.containers[0].image}')
dir=$(k get pv "$(k get pvc pgdata -o 'jsonpath={.spec.volumeName}')" -o 'jsonpath={.spec.hostPath.path}')
pass=$(k get cm postgres-init -o yaml | sed -n "s/.*ENCRYPTED PASSWORD '\([^']*\)'.*/\1/p" | head -1)
k delete pod postgres-rebuild --ignore-not-found
echo "2. a fresh copy from the spare (slow: some minutes; the site works meanwhile)"
kubectl apply -f - <<Y
apiVersion: v1
kind: Pod
metadata: {name: postgres-rebuild, namespace: $NS}
spec:
  restartPolicy: Never
  nodeSelector: {kubernetes.io/hostname: $node}
  containers:
    - name: rebuild
      image: $image
      env: [{name: PGPASSWORD, value: "$pass"}]
      command:
        - bash
        - -c
        - |
          set -e
          [ -f /data/PG_VERSION ] && tar czf /old/\$(date -u +%Y%m%d-%H%M%S).tgz -C /data .
          find /data -mindepth 1 -delete
          pg_basebackup -h "\$POSTGRES_STANDBY_SERVICE_HOST" -U replicator -D /data -R --wal-method=stream --checkpoint=fast --compress=server-zstd
          chown -R 70:70 /data
      volumeMounts: [{name: data, mountPath: /data}, {name: old, mountPath: /old}]
  volumes:
    - {name: data, persistentVolumeClaim: {claimName: pgdata}}
    - {name: old, hostPath: {path: $dir-old, type: DirectoryOrCreate}}
Y
k wait --for=jsonpath='{.status.phase}'=Succeeded pod/postgres-rebuild --timeout=3600s || { k logs postgres-rebuild --tail=20; exit 1; }
k delete pod postgres-rebuild

echo "3. the primary follows the spare"
k scale sts/postgres --replicas=1
k rollout status sts/postgres --timeout=180s
follows() { [ "$(sql postgres-standby-0 "select count(*) from pg_stat_replication where state='streaming' and pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn) = 0")" -ge 1 ]; }
wait_for 120 "the primary does not catch up; the site still uses the spare" follows

echo "4. the spare stops (it sends its last lines first), the primary leads again"
k scale sts/postgres-standby --replicas=0
k wait --for=delete pod/postgres-standby-0 --timeout=90s
if [ "$(sql postgres-0 'select pg_promote(true, 60)')" != t ]; then
  k scale sts/postgres-standby --replicas=1
  echo "STOP: the primary could not be promoted, the site goes back to the spare"; exit 1
fi
k patch svc postgres --type=merge -p '{"metadata":{"annotations":{"cozyroom/failover":null}},"spec":{"selector":{"app":"postgres"}}}'

echo "5. the spare starts again with a fresh copy"
k scale sts/postgres-standby --replicas=1
k rollout status sts/postgres-standby --timeout=1800s
echo "Done: the site uses the primary, the spare follows it."
