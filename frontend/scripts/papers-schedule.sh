#!/usr/bin/env bash
# Every morning agents write the front page of Cozyroom Nhật Báo (news-digest.py) and sum up the new papers of the tabs
# arXiv and Top 10 (papers-digest.py --live).
#   bash frontend/scripts/papers-schedule.sh           install, or update after one of the scripts changed
#   bash frontend/scripts/papers-schedule.sh remove    stop it; the app keeps the last summaries
# 9:00, and 13:00 again: arXiv lists its new papers at any time between 8:00 and noon here, and a morning without network
# gets its paper after all. What is done already is not done twice. Was the computer off: it runs once it is on again.
# See the last run: journalctl --user -u cozyroom-papers -n 30
set -euo pipefail
D="$HOME/.local/share/cozyroom-news"; U="$HOME/.config/systemd/user"
if [ "${1:-}" = remove ]; then
  systemctl --user disable --now cozyroom-papers.timer; rm -f "$U"/cozyroom-papers.{service,timer}; systemctl --user daemon-reload; echo removed; exit
fi
mkdir -p "$D/issues" "$U"   # issues/ is mounted into the app (k8s/frontend.yaml): it must exist and be ours
# a copy: the schedule must not depend on which branch is checked out
for f in papers-digest.py news-digest.py bao_agents.py; do tr -d '\r' < "$(dirname "$0")/$f" > "$D/$f"; done
cat > "$U/cozyroom-papers.service" <<S
[Unit]
Description=Cozyroom: the paper of the day and the new research papers
[Service]
Type=oneshot
Environment=PATH=$HOME/.local/bin:$HOME/.npm-global/bin:/usr/local/bin:/usr/bin:/bin
WorkingDirectory=$D
ExecStart=-/usr/bin/python3 -u $D/news-digest.py
ExecStart=/usr/bin/python3 -u $D/papers-digest.py --live
TimeoutStartSec=45min
Nice=10
S
cat > "$U/cozyroom-papers.timer" <<S
[Unit]
Description=Cozyroom: the paper, every morning
[Timer]
OnCalendar=*-*-* 09,13:00
Persistent=true
RandomizedDelaySec=5min
[Install]
WantedBy=timers.target
S
systemctl --user daemon-reload
systemctl --user enable --now cozyroom-papers.timer
systemctl --user list-timers cozyroom-papers.timer --no-pager | head -2
