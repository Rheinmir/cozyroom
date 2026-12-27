package main

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"strings"
	"sync"
	"time"
)

const (
	cookieName = "cozy_agents"
	stays      = 12 * time.Hour
	wrongMax   = 5
	wrongAll   = 60 // of everyone together: many places guessing at once shut the door for new logins, not for who is in
	wrongFor   = 10 * time.Minute
)

// seal turns the login the hub gave into a cookie only this process can open. Nothing is written down: after a
// restart everybody logs in again.
type seal struct{ box cipher.AEAD }

func newSeal() seal {
	k := make([]byte, 32)
	if _, err := rand.Read(k); err != nil {
		panic(err)
	}
	b, _ := aes.NewCipher(k)
	g, _ := cipher.NewGCM(b)
	return seal{g}
}

type pass struct {
	Hub   string `json:"h"` // the hub's own cookie
	Until int64  `json:"u"` // ms
}

func (s seal) shut(p pass) string {
	b, _ := json.Marshal(p)
	n := make([]byte, s.box.NonceSize())
	if _, err := rand.Read(n); err != nil {
		panic(err)
	}
	return base64.RawURLEncoding.EncodeToString(s.box.Seal(n, n, b, nil))
}

func (s seal) open(v string, now time.Time) (p pass, ok bool) {
	b, err := base64.RawURLEncoding.DecodeString(v)
	if err != nil || len(b) < s.box.NonceSize() {
		return p, false
	}
	n := s.box.NonceSize()
	b, err = s.box.Open(nil, b[:n], b[n:], nil)
	if err != nil || json.Unmarshal(b, &p) != nil || now.UnixMilli() >= p.Until {
		return pass{}, false
	}
	return p, true
}

// guard counts wrong passwords: five from one place within ten minutes shut that place out for ten minutes.
type guard struct {
	mu   sync.Mutex
	by   map[string][]time.Time
	shut map[string]time.Time
}

func newGuard() *guard { return &guard{by: map[string][]time.Time{}, shut: map[string]time.Time{}} }

func fresh(l []time.Time, now time.Time) []time.Time {
	for len(l) > 0 && now.Sub(l[0]) >= wrongFor {
		l = l[1:]
	}
	return l
}

func (g *guard) wait(key string, now time.Time) time.Duration {
	g.mu.Lock()
	defer g.mu.Unlock()
	d := g.shut[key].Sub(now)
	if e := g.shut[""].Sub(now); e > d {
		d = e
	}
	return max(d, 0)
}

func (g *guard) wrong(key string, now time.Time) {
	g.mu.Lock()
	defer g.mu.Unlock()
	for k, l := range g.by {
		if l = fresh(l, now); len(l) == 0 {
			delete(g.by, k)
		} else {
			g.by[k] = l
		}
	}
	for k, t := range g.shut {
		if !now.Before(t) {
			delete(g.shut, k)
		}
	}
	for _, x := range []struct {
		k string
		n int
	}{{key, wrongMax}, {"", wrongAll}} {
		if g.by[x.k] = append(g.by[x.k], now); len(g.by[x.k]) >= x.n {
			g.shut[x.k] = now.Add(wrongFor)
			delete(g.by, x.k)
		}
	}
}

func (g *guard) right(key string) { g.mu.Lock(); delete(g.by, key); g.mu.Unlock() }

// placeOf is the client; of a long address only the part one household shares, or each new one would be a new place.
func placeOf(r *http.Request) string {
	v := r.Header.Get("CF-Connecting-IP")
	if v == "" {
		v = r.Header.Get("X-Real-IP")
	}
	if v == "" {
		v, _, _ = net.SplitHostPort(r.RemoteAddr)
	}
	if a, err := netip.ParseAddr(v); err == nil && a.Is6() && !a.Is4In6() {
		if p, err := a.Prefix(64); err == nil {
			return p.String()
		}
	}
	return v
}

// ours: the request comes from a page of cozyroom itself. A browser always says where a live line or a POST comes from.
func ours(r *http.Request, live bool) bool {
	if s := r.Header.Get("Sec-Fetch-Site"); s != "" && s != "same-origin" {
		return false
	}
	o := r.Header.Get("Origin")
	if o == "" {
		return !live && r.Header.Get("X-Cozyroom") == "1"
	}
	u, err := url.Parse(o)
	return err == nil && u.Host != "" && strings.EqualFold(u.Host, r.Host) && (live || r.Header.Get("X-Cozyroom") == "1")
}
