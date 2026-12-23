package enricher

import (
	"log"
	"time"
)

// TrendingWaits are the pauses between tries of one GitHub read: up to about two hours, so a short network
// outage at the hour of the poll no longer costs the whole day (23/12/2026: one DNS error, no list that day).
var TrendingWaits = []time.Duration{time.Minute, 5 * time.Minute, 15 * time.Minute, 30 * time.Minute, time.Hour}

// FetchWithRetry calls fetch until it brings repos, pausing for the next wait after each failure.
// An empty answer counts as a failure: GitHub's trending page is never empty.
func FetchWithRetry(fetch func() ([]TrendingRepo, error), waits []time.Duration, sleep func(time.Duration)) ([]TrendingRepo, error) {
	for try := 0; ; try++ {
		repos, err := fetch()
		if err == nil && len(repos) > 0 {
			return repos, nil
		}
		if try >= len(waits) {
			return repos, err
		}
		log.Printf("trending: fetch: %d repos, %v; next try in %s", len(repos), err, waits[try])
		sleep(waits[try])
	}
}
