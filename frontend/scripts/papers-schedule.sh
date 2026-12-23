#!/usr/bin/env bash
# Every morning agents sum up the new papers of the tabs arXiv and Top 10 (papers-digest.py --live).
#   bash frontend/scripts/papers-schedule.sh           install, or update after papers-digest.py changed
#   bash frontend/scripts/papers-schedule.sh remove    stop it; the app keeps the last summaries
# 9:00, because arXiv publishes its day at about 8:00 here. Was the computer off: it runs once it is on again.
# See the last run: journalctl --user -u cozyroom-papers -n 30
set -euo pipefail
D="$HOME/.local/share/cozyroom-news"; U="$HOME/.config/systemd/user"
if [ "${1:-}" = remove ]; then
  systemctl --user disable --now cozyroom-papers.timer; rm -f "$U"/cozyroom-papers.{service,timer}; systemctl --user daemon-reload; echo removed; exit
fi
mkdir -p "$D" "$U"
# a copy: the schedule must not depend on which branch is checked out
tr -d '\r' < "$(dirname "$0")/papers-digest.py" > "$D/papers-digest.py"
cat > "$U/cozyroom-papers.service" <<S
[Unit]
Description=Cozyroom: agents sum up the new papers
[Service]
Type=oneshot
Environment=PATH=$HOME/.local/bin:$HOME/.npm-global/bin:/usr/local/bin:/usr/bin:/bin
WorkingDirectory=$D
ExecStart=/usr/bin/python3 $D/papers-digest.py --live
TimeoutStartSec=45min
Nice=10
S
cat > "$U/cozyroom-papers.timer" <<S
[Unit]
Description=Cozyroom: new papers, every morning
[Timer]
OnCalendar=*-*-* 09:00
Persistent=true
RandomizedDelaySec=5min
[Install]
WantedBy=timers.target
S
systemctl --user daemon-reload
systemctl --user enable --now cozyroom-papers.timer
systemctl --user list-timers cozyroom-papers.timer --no-pager | head -2
