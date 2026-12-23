package enricher

import (
	"errors"
	"testing"
	"time"
)

func TestFetchWithRetry(t *testing.T) {
	waits := []time.Duration{time.Minute, 5 * time.Minute}
	down, one := errors.New("lookup github.com: server misbehaving"), []TrendingRepo{{}}
	for _, c := range []struct {
		name   string
		tries  [][]TrendingRepo // nil = the network is down
		repos  int
		slept  time.Duration
		failed bool
	}{
		{"works at once", [][]TrendingRepo{one}, 1, 0, false},
		{"down for a moment", [][]TrendingRepo{nil, one}, 1, time.Minute, false},
		{"empty page, then the list", [][]TrendingRepo{{}, nil, one}, 1, 6 * time.Minute, false},
		{"down all the time", [][]TrendingRepo{nil, nil, nil}, 0, 6 * time.Minute, true},
	} {
		n, slept := 0, time.Duration(0)
		got, err := FetchWithRetry(func() ([]TrendingRepo, error) {
			r := c.tries[n]
			n++
			if r == nil {
				return nil, down
			}
			return r, nil
		}, waits, func(d time.Duration) { slept += d })
		if len(got) != c.repos || slept != c.slept || (err != nil) != c.failed || n != len(c.tries) {
			t.Errorf("%s: %d repos, slept %s, err %v, %d tries", c.name, len(got), slept, err, n)
		}
	}
}
