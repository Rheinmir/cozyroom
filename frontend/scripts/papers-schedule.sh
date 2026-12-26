#!/usr/bin/env bash
# Every morning agents write the front page of Cozyroom Nhật Báo (news-digest.py), choose the look of the day from it
# (day-look.py), write its reports (reports-digest.py) and sum up the new papers of the tabs
# arXiv and Top 10 (papers-digest.py --live).
#   bash frontend/scripts/papers-schedule.sh           install, or update after one of the scripts changed
#   bash frontend/scripts/papers-schedule.sh remove    stop it; the app keeps the last summaries
# 9:00, and 13:00 again: arXiv lists its new papers at any time between 8:00 and noon here, and a morning without network
# gets its paper after all. What is done already is not done twice. Was the computer off: it runs once it is on again.
# See the last run: journalctl --user -u cozyroom-papers -n 30
set -euo pipefail
D="$HOME/.local/share/cozyroom-news"; U="$HOME/.config/systemd/user"
if [ "${1:-}" = remove ]; then
  systemctl --user disable --now cozyroom-papers.timer cozyroom-trending.timer; rm -f "$U"/cozyroom-{papers,trending}.{service,timer}; systemctl --user daemon-reload; echo removed; exit
fi
mkdir -p "$D/issues" "$U"   # issues/ is mounted into the app (k8s/frontend.yaml): it must exist and be ours
# a copy: the schedule must not depend on which branch is checked out
for f in papers-digest.py news-digest.py reports-digest.py day-look.py bao_agents.py trending-day.sh job-mark.sh; do tr -d '\r' < "$(dirname "$0")/$f" > "$D/$f"; done
cat > "$U/cozyroom-papers.service" <<S
[Unit]
Description=Cozyroom: the paper of the day and the new research papers
[Service]
Type=oneshot
Environment=PATH=$HOME/.local/bin:$HOME/.npm-global/bin:/usr/local/bin:/usr/bin:/bin
WorkingDirectory=$D
ExecStartPre=-/bin/bash $D/job-mark.sh paper begin
ExecStart=-/usr/bin/python3 -u $D/news-digest.py
ExecStart=-/usr/bin/python3 -u $D/day-look.py
ExecStart=-/usr/bin/python3 -u $D/reports-digest.py
ExecStart=/usr/bin/python3 -u $D/papers-digest.py --live
ExecStopPost=-/bin/bash $D/job-mark.sh paper end $D/issues/{day}.json
TimeoutStartSec=70min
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
# The GitHub list of the day: the server reads GitHub at 2:00 and 14:00 here and files it under the UTC day, so a morning
# showed yesterday's date. 7:10 is the new UTC day; the later turns do nothing unless the first one failed.
cat > "$U/cozyroom-trending.service" <<S
[Unit]
Description=Cozyroom: today's GitHub list
[Service]
Type=oneshot
ExecStartPre=-/bin/bash $D/job-mark.sh trending begin
ExecStart=/bin/bash $D/trending-day.sh
ExecStopPost=-/bin/bash $D/job-mark.sh trending end
TimeoutStartSec=15min
S
cat > "$U/cozyroom-trending.timer" <<S
[Unit]
Description=Cozyroom: today's GitHub list, every morning
[Timer]
OnCalendar=*-*-* 07,09,12:10
Persistent=true
[Install]
WantedBy=timers.target
S
systemctl --user daemon-reload
systemctl --user enable --now cozyroom-papers.timer cozyroom-trending.timer
systemctl --user list-timers cozyroom-papers.timer --no-pager | head -2
