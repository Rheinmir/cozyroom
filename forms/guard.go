package main

import (
	"crypto/sha256"
	"crypto/subtle"
	"net"
	"net/http"
	"sync"
	"time"
)

// Same lock as the music backend (backend/internal/api/ownerpw.go): Secret cozyroom-owner, header X-Owner-Password.
// No password in the environment = every owner request is refused.

// limiter counts what a client did in a window, and what everyone did together.
type limiter struct {
	mu       sync.Mutex
	each     int
	all      int
	window   time.Duration
	by       map[string][]time.Time
	together []time.Time
}

func newLimiter(each, all int, window time.Duration) *limiter {
	return &limiter{each: each, all: all, window: window, by: map[string][]time.Time{}}
}

func (l *limiter) recent(ts []time.Time, now time.Time) []time.Time {
	i := 0
	for i < len(ts) && now.Sub(ts[i]) >= l.window {
		i++
	}
	return ts[i:]
}

func (l *limiter) look(key string, now time.Time) (mine, all int) {
	l.together = l.recent(l.together, now)
	if v := l.recent(l.by[key], now); len(v) > 0 {
		l.by[key] = v
	} else {
		delete(l.by, key)
	}
	if len(l.by) > 1000 {
		for k, v := range l.by {
			if len(l.recent(v, now)) == 0 {
				delete(l.by, k)
			}
		}
	}
	return len(l.by[key]), len(l.together)
}

func (l *limiter) note(key string, now time.Time) {
	l.by[key] = append(l.by[key], now)
	l.together = append(l.together, now)
}

// take: false when this client, or everyone together, used up the window.
func (l *limiter) take(key string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := time.Now()
	if mine, all := l.look(key, now); mine >= l.each || all >= l.all {
		return false
	}
	l.note(key, now)
	return true
}

func clientKey(r *http.Request) string {
	for _, h := range []string{"CF-Connecting-IP", "X-Real-IP"} {
		if v := r.Header.Get(h); v != "" {
			return v
		}
	}
	if h, _, err := net.SplitHostPort(r.RemoteAddr); err == nil {
		return h
	}
	return r.RemoteAddr
}

type lock struct {
	password string
	delay    time.Duration
	wrong    *limiter
}

func (o *lock) right(pw string) bool {
	if o.password == "" {
		return false
	}
	a, b := sha256.Sum256([]byte(pw)), sha256.Sum256([]byte(o.password))
	return subtle.ConstantTimeCompare(a[:], b[:]) == 1
}

// ask answers 204 (come in), 401 or 429. A wrong password waits, and ten of them a minute shut the client out;
// the cap on everyone only stops clients that already failed, so strangers cannot lock the owner out.
func (o *lock) ask(r *http.Request) int {
	pw := r.Header.Get("X-Owner-Password")
	if pw == "" {
		return http.StatusUnauthorized
	}
	key := clientKey(r)
	o.wrong.mu.Lock()
	mine, all := o.wrong.look(key, time.Now())
	o.wrong.mu.Unlock()
	if mine >= o.wrong.each || (mine > 0 && all >= o.wrong.all) {
		return http.StatusTooManyRequests
	}
	if o.right(pw) {
		return http.StatusNoContent
	}
	o.wrong.mu.Lock()
	o.wrong.note(key, time.Now())
	o.wrong.mu.Unlock()
	time.Sleep(o.delay)
	return http.StatusUnauthorized
}
