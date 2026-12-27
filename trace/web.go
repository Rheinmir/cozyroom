package main

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"time"
)

type server struct {
	keep   *Keep
	listen *Listen
	watch  *Watch
	parts  func() ([]Part, int64)
	house  looker // nil without a cluster
	owner  *lock
	tell   *limiter
	peek   *limiter
	seenAt int64 // the owner looked at the list, ms
}

func newServer(k *Keep, w *Watch, parts func() ([]Part, int64), password string) *server {
	s := &server{keep: k, listen: openListen(k.dir), watch: w, parts: parts,
		owner: &lock{password: password, delay: 500 * time.Millisecond, wrong: newLimiter(10, 60, time.Minute)},
		tell:  newLimiter(60, 1500, time.Minute), peek: newLimiter(60, 1500, time.Minute)}
	if b, err := os.ReadFile(filepath.Join(k.dir, "seen.json")); err == nil {
		json.Unmarshal(b, &s.seenAt)
	}
	return s
}

func say(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}

func no(w http.ResponseWriter, code int, why string) { say(w, code, map[string]string{"error": why}) }

// dotKey opens one thing only: how many new troubles there are. It may stay in the browser, the password may not.
func (s *server) dotKey() string {
	h := hmac.New(sha256.New, []byte(s.owner.password))
	h.Write([]byte("trace dot"))
	return hex.EncodeToString(h.Sum(nil)[:16])
}

// known: the owner opened the tab on this device once.
func (s *server) known(r *http.Request) bool {
	return s.owner.password != "" && hmac.Equal([]byte(r.Header.Get("X-Trace-Key")), []byte(s.dotKey()))
}

type place struct {
	At   string `json:"at"`
	Now  string `json:"now"` // ok, was (broken today, quiet now), bad
	N    int    `json:"n"`
	Bad  int    `json:"bad"`
	Last int64  `json:"last,omitempty"`
}

type view struct {
	Now    int64    `json:"now"`
	Day    string   `json:"day"`   // "" = the last 24 hours
	Have   []string `json:"have"`  // days that can be opened
	Sight  string   `json:"sight"` // ok, starting, lost
	Since  int64    `json:"since"`
	Full   bool     `json:"full"`
	Places []place  `json:"places"`
	Hours  []hourAt `json:"hours"`
	Issues []*Issue `json:"issues"`
	Shut   []*Issue `json:"shut"` // fixed or let be
	Jobs   []Job    `json:"jobs"`
	Parts  []Part   `json:"parts"`
	Wait   int64    `json:"wait"` // ms until a song sounds, the middle one
	Songs  int      `json:"songs"`
	Key    string   `json:"key"`
	Newest []run    `json:"newest"`
}

type hourAt struct {
	T int64 `json:"t"`
	Hour
}

// run is one tap in a line: what it was, how long, whether it broke.
type run struct {
	ID   string `json:"id"`
	T    int64  `json:"t"`
	Do   string `json:"do"`
	On   string `json:"on,omitempty"`
	Ms   int64  `json:"ms"`
	Bad  bool   `json:"bad"`
	Kind string `json:"kind,omitempty"`
}

const loud = 60 * 60_000 // a trouble of the last hour is a trouble now

func (s *server) view(day string) view {
	k := s.keep
	k.mu.Lock()
	defer k.mu.Unlock()
	now := k.now()
	v := view{Now: now.UnixMilli(), Day: day, Full: k.full, Hours: []hourAt{}, Issues: []*Issue{}, Shut: []*Issue{}, Have: []string{}, Newest: []run{}, Key: s.dotKey()}
	for i := 0; i < keepDays; i++ {
		if d := k.dayOf(now.AddDate(0, 0, -i)); k.days[d] != nil {
			v.Have = append(v.Have, d)
		}
	}
	var from, to time.Time
	if day == "" {
		to = now.In(k.zone).Truncate(time.Hour).Add(time.Hour)
		from = to.Add(-24 * time.Hour)
	} else {
		from, _ = time.ParseInLocation("2006-01-02", day, k.zone)
		to = from.AddDate(0, 0, 1)
	}
	for t := from; t.Before(to); t = t.Add(time.Hour) {
		h := hourAt{T: t.UnixMilli()}
		if d := k.days[k.dayOf(t)]; d != nil {
			h.Hour = d.Hours[t.In(k.zone).Hour()]
		}
		v.Hours = append(v.Hours, h)
	}
	sum := map[string]*place{}
	for _, at := range places {
		sum[at] = &place{At: at, Now: "ok"}
	}
	in := func(d string) bool { return day == d || day == "" && (d == k.dayOf(from) || d == k.dayOf(now)) }
	for d, x := range k.days {
		if in(d) {
			for at, c := range x.At {
				if p := sum[at]; p != nil {
					p.N += c[0]
				}
			}
			if d == day || day == "" && d == k.dayOf(now) {
				w := append([]int64(nil), x.Wait...)
				sort.Slice(w, func(a, b int) bool { return w[a] < w[b] })
				if len(w) > 0 {
					v.Wait, v.Songs = w[len(w)/2], len(w)
				}
			}
		}
	}
	for _, x := range k.issues {
		n := 0
		for d, c := range x.Days {
			if in(d) {
				n += c
			}
		}
		if day == "" && x.Last < from.UnixMilli() || n == 0 {
			continue
		}
		c := *x
		c.N = n
		c.Runs = append([]string{}, x.Runs...)
		if x.State != "open" {
			v.Shut = append(v.Shut, &c)
			continue
		}
		v.Issues = append(v.Issues, &c)
		if p := sum[x.At]; p != nil {
			p.Bad += n
			p.Last = max(p.Last, x.Last)
			if day == "" && now.UnixMilli()-x.Last < loud {
				p.Now = "bad"
			} else if p.Now == "ok" {
				p.Now = "was"
			}
		}
	}
	for _, l := range [][]*Issue{v.Issues, v.Shut} {
		sort.Slice(l, func(a, b int) bool {
			if x, y := now.UnixMilli()-l[a].Last < loud, now.UnixMilli()-l[b].Last < loud; day == "" && x != y {
				return x
			}
			return l[a].N > l[b].N || l[a].N == l[b].N && l[a].ID < l[b].ID
		})
	}
	for _, at := range places {
		v.Places = append(v.Places, *sum[at])
	}
	if day == "" {
		v.Newest = k.newest(30)
	}
	return v
}

var reWrite = regexp.MustCompile(`^(POST|PUT|PATCH|DELETE) `)

// newest are the last taps of people: a page opened, a song asked for, something done.
func (k *Keep) newest(n int) []run {
	out, had := []run{}, map[string]bool{}
	for i := len(k.last) - 1; i >= 0 && len(out) < n; i-- {
		m := k.last[i]
		if m.Bot || m.ID == "" || had[m.ID] || m.At != "me" && !(m.At == "door" && reWrite.MatchString(m.Do)) {
			continue
		}
		had[m.ID] = true
		r := run{ID: m.ID, T: m.T, Do: m.Do, On: m.On, Ms: m.Ms, Kind: m.Kind}
		for _, j := range k.runs[m.ID] {
			x := k.last[j-k.off]
			r.Bad = r.Bad || x.Bad
			r.T = min(r.T, x.T)
		}
		out = append(out, r)
	}
	sort.SliceStable(out, func(a, b int) bool { return out[a].T > out[b].T })
	return out
}

var reDay = regexp.MustCompile(`^20\d\d-\d\d-\d\d$`)

func (s *server) routes() http.Handler {
	m := http.NewServeMux()
	m.HandleFunc("GET /api/trace/ping", func(w http.ResponseWriter, r *http.Request) { say(w, 200, map[string]bool{"ok": true}) })
	m.HandleFunc("POST /api/trace", func(w http.ResponseWriter, r *http.Request) {
		if !s.tell.take(clientKey(r)) {
			w.WriteHeader(429)
			return
		}
		var in meIn
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<10)).Decode(&in) != nil {
			w.WriteHeader(400)
			return
		}
		for _, x := range fromMe(&in, r.UserAgent(), s.keep.now()) {
			s.keep.Add(x)
		}
		w.WriteHeader(204)
	})
	m.HandleFunc("GET /api/trace/dot", func(w http.ResponseWriter, r *http.Request) {
		if !s.peek.take(clientKey(r)) {
			w.WriteHeader(429)
			return
		}
		if !s.known(r) {
			no(w, 401, "owner")
			return
		}
		n := 0
		s.keep.mu.Lock()
		for _, x := range s.keep.issues {
			if x.State == "open" && x.First > s.seenAt {
				n++
			}
		}
		s.keep.mu.Unlock()
		if sight, _ := s.watch.Sight(); sight == "lost" {
			n++
		}
		say(w, 200, map[string]int{"new": n})
	})
	m.HandleFunc("POST /api/trace/listen", func(w http.ResponseWriter, r *http.Request) {
		if !s.tell.take(clientKey(r)) {
			w.WriteHeader(429)
			return
		}
		if !s.known(r) {
			no(w, 401, "owner")
			return
		}
		var in letterIn
		kind, _ := deviceOf(r.UserAgent())
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<10)).Decode(&in) != nil || !s.listen.Add(in, kind, s.keep.now()) {
			w.WriteHeader(400)
			return
		}
		w.WriteHeader(204)
	})
	mine := func(pattern string, h http.HandlerFunc) {
		m.HandleFunc(pattern, func(w http.ResponseWriter, r *http.Request) {
			switch s.owner.ask(r) {
			case http.StatusNoContent:
				h(w, r)
			case http.StatusTooManyRequests:
				w.Header().Set("Retry-After", "60")
				no(w, 429, "slow")
			default:
				no(w, 401, "owner")
			}
		})
	}
	mine("GET /api/trace/now", func(w http.ResponseWriter, r *http.Request) {
		day := r.URL.Query().Get("day")
		if day != "" && !reDay.MatchString(day) {
			no(w, 400, "day")
			return
		}
		v := s.view(day)
		v.Sight, v.Since = s.watch.Sight()
		v.Jobs = s.watch.Jobs()
		ps, _ := s.parts()
		v.Parts = []Part{}
		for _, p := range ps {
			if !p.job {
				p.Why = clean(p.Why)
				v.Parts = append(v.Parts, p)
			}
		}
		if day == "" {
			s.keep.mu.Lock()
			s.seenAt = v.Now
			s.keep.mu.Unlock()
			b, _ := json.Marshal(v.Now)
			if err := writeFile(filepath.Join(s.keep.dir, "seen.json"), b); err != nil {
				log.Printf("seen: %v", err)
			}
		}
		say(w, 200, v)
	})
	mine("GET /api/trace/health/{block}", func(w http.ResponseWriter, r *http.Request) {
		block := r.PathValue("block")
		if _, ok := blocks[block]; !ok {
			no(w, 404, "no such block")
			return
		}
		ctx, stop := context.WithTimeout(r.Context(), 8*time.Second)
		defer stop()
		say(w, 200, s.examine(ctx, block))
	})
	mine("GET /api/trace/run/{id}", func(w http.ResponseWriter, r *http.Request) {
		id, day := r.PathValue("id"), r.URL.Query().Get("day")
		if !reID.MatchString(id) || day != "" && !reDay.MatchString(day) {
			no(w, 400, "id")
			return
		}
		l := s.keep.Run(id, day)
		if len(l) == 0 {
			no(w, 404, "gone")
			return
		}
		say(w, 200, l)
	})
	mine("GET /api/trace/listen", func(w http.ResponseWriter, r *http.Request) { say(w, 200, s.listen.List()) })
	mine("GET /api/trace/listen/{id}", func(w http.ResponseWriter, r *http.Request) {
		v, ok := s.listen.One(r.PathValue("id"))
		if !ok {
			no(w, 404, "gone")
			return
		}
		say(w, 200, v)
	})
	mine("POST /api/trace/issues/{id}", func(w http.ResponseWriter, r *http.Request) {
		var in struct{ State string }
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<10)).Decode(&in) != nil || !s.keep.Mark(r.PathValue("id"), in.State) {
			no(w, 400, "state")
			return
		}
		w.WriteHeader(204)
	})
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Cache-Control", "no-store")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Content-Security-Policy", "default-src 'none'; sandbox")
		h.Set("Referrer-Policy", "no-referrer")
		m.ServeHTTP(w, r)
	})
}
