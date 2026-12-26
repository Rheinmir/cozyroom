#!/usr/bin/env bash
# Leaves a mark when a daily job begins and when it ends, for the tab Theo dấu (trace/watch.go reads the file).
# systemd runs it around the job, which stays as it is:
#   ExecStartPre=-/bin/bash …/job-mark.sh paper begin
#   ExecStopPost=-/bin/bash …/job-mark.sh paper end …/issues/{day}.json
# The last word is what the job has to leave behind: without it the job did not do its work, whatever it says itself. ($SERVICE_RESULT and $EXIT_STATUS come from systemd)
# The "-" in front: a mark that cannot be written never stops a job.
set -u
D="${COZYROOM_TRACE_DIR:-$HOME/.local/share/cozyroom-trace}"
[ -d "$D" ] || exit 0
T="$(date +%s%3N)"
[ "${2:-}" = end ] && [ "${SERVICE_RESULT:-success}" = success ] && [ -n "${3:-}" ] && [ ! -s "${3//\{day\}/$(date +%F)}" ] && { SERVICE_RESULT="nothing of today was written"; EXIT_STATUS=; }
case "${2:-}" in
  begin) printf '{"job":"%s","t":%s}\n' "$1" "$T" ;;
  end) if [ "${SERVICE_RESULT:-success}" = success ]; then printf '{"job":"%s","t":%s,"end":%s,"ok":true}\n' "$1" "$T" "$T"
       else printf '{"job":"%s","t":%s,"end":%s,"ok":false,"why":"%s %s"}\n' "$1" "$T" "$T" "$SERVICE_RESULT" "${EXIT_STATUS:-}"; fi ;;
  *) echo "job-mark.sh <job> begin|end" >&2; exit 2 ;;
esac >> "$D/jobs.jsonl"
# a year of lines is enough
[ "$(wc -l < "$D/jobs.jsonl")" -le 4000 ] || { tail -n 2000 "$D/jobs.jsonl" > "$D/jobs.new" && cat "$D/jobs.new" > "$D/jobs.jsonl"; rm -f "$D/jobs.new"; }
