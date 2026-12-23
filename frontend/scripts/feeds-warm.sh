#!/bin/sh
# Runs inside the frontend image, started by nginx's own entrypoint. arXiv can take 20 seconds to answer, so nobody
# should be the first to ask: every 20 minutes this opens the first page of each topic and DAIR.AI's list through
# nginx, which goes out only for an answer older than 45 minutes. One question at a time, 15 seconds apart (arXiv asks
# for at least 3). The topics are read from nginx.conf, there is no second list.
warm() {
  topics=$(sed -n '/^map \$feed_topic/,/^}/s/^ \{1,\}\([a-z]\{1,\}\) .*/\1/p' /etc/nginx/conf.d/default.conf)
  sleep 5
  while :; do
    for path in arxiv/code/0 "dair/$(date +%Y)" $(for t in $topics; do echo "arxiv/$t/0"; done); do
      wget -q -T 60 -O /dev/null "http://127.0.0.1/feeds/$path" 2> /dev/null
      sleep 15
    done
    sleep 1200
  done
}
warm &
