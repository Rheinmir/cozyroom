package main

import (
	"bufio"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

// Some things break without a sound: a paper that is not written, a part that stands still, and this service itself.
// The watcher asks every now and then, and what did not happen in time is a failure too.

type jobPlan struct {
	Job string `json:"job"`
	By  string `json:"by"` // "10:15": without a good end by then, it is late
}

type watchPlan struct {
	Jobs  []jobPlan `json:"jobs"`
	Pages []struct {
		Name string `json:"name"`
		URL  string `json:"url"`
	} `json:"pages"`
}

// Job is how a daily job stands. Its lines come from frontend/scripts/job-mark.sh, run by systemd before and after the job.
type Job struct {
	Job  string `json:"job"`
	T    int64  `json:"t"`             // began
	End  int64  `json:"end,omitempty"` // ended
	OK   bool   `json:"ok"`
	Why  string `json:"why,omitempty"`
	Good int64  `json:"good"` // the last good end
	By   string `json:"by,omitempty"`
	Late bool   `json:"late"`
}

type Watch struct {
	dir   string
	app   string
	keep  *Keep
	parts func() ([]Part, int64)
	c     *http.Client
	now   func() time.Time

	mu       sync.Mutex
	plan     watchPlan
	jobs     map[string]*Job
	told     map[string]string // what was told already, so that one trouble is one mark
	pings    map[string]bool
	born     int64
	seen     int64 // the last ping that came back through the logs
	restarts map[string]int
	down     map[string]int // page -> tries without an answer
}

func newWatch(dir, app string, k *Keep, parts func() ([]Part, int64), now func() time.Time) *Watch {
	return &Watch{dir: dir, app: app, keep: k, parts: parts, now: now, born: now().UnixMilli(),
		c:    &http.Client{Timeout: 20 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }},
		jobs: map[string]*Job{}, told: map[string]string{}, pings: map[string]bool{}, restarts: map[string]int{}, down: map[string]int{}}
}

func (w *Watch) load() {
	p := watchPlan{Jobs: []jobPlan{{"trending", "08:00"}, {"paper", "10:15"}}}
	if b, err := os.ReadFile(filepath.Join(w.dir, "watch.json")); err == nil {
		json.Unmarshal(b, &p)
	}
	jobs := map[string]*Job{}
	if f, err := os.Open(filepath.Join(w.dir, "jobs.jsonl")); err == nil {
		in := bufio.NewScanner(f)
		for in.Scan() {
			var j Job
			if json.Unmarshal(in.Bytes(), &j) != nil || j.Job == "" {
				continue
			}
			if o := jobs[j.Job]; o != nil {
				j.Good = o.Good
				if j.End != 0 && o.End == 0 {
					j.T = o.T
				}
			}
			if j.End != 0 && j.OK {
				j.Good = j.End
			}
			j.Why = clean(j.Why)
			jobs[j.Job] = &j
		}
		f.Close()
	}
	for _, x := range p.Jobs {
		if jobs[x.Job] == nil {
			jobs[x.Job] = &Job{Job: x.Job}
		}
		jobs[x.Job].By = x.By
	}
	w.mu.Lock()
	w.plan, w.jobs = p, jobs
	w.mu.Unlock()
}

// once tells a trouble when it is new; "" says that it is over.
func (w *Watch) once(key, state string, m Mark) {
	w.mu.Lock()
	new := state != "" && w.told[key] != state
	if state == "" {
		delete(w.told, key)
	} else {
		w.told[key] = state
	}
	w.mu.Unlock()
	if new {
		w.keep.Add(m)
	}
}

func (w *Watch) lateJobs() {
	now := w.now().In(w.keep.zone)
	w.mu.Lock()
	var l []Job
	for _, j := range w.jobs {
		j.Late = false
		if h, err := time.ParseInLocation("15:04", j.By, w.keep.zone); err == nil {
			y, m, d := now.Date()
			by, start := time.Date(y, m, d, h.Hour(), h.Minute(), 0, 0, w.keep.zone), time.Date(y, m, d, 0, 0, 0, 0, w.keep.zone)
			// a job that never told anything is not known here yet
			j.Late = now.After(by) && j.T != 0 && j.Good < start.UnixMilli()
		}
		l = append(l, *j)
	}
	w.mu.Unlock()
	day := now.Format("2006-01-02")
	for _, j := range l {
		m := Mark{T: now.UnixMilli(), At: "job", Do: "job " + j.Job, Bad: true}
		switch {
		case j.End != 0 && !j.OK:
			m.T, m.Ms, m.Why = j.End, j.End-j.T, j.Why
			w.once("job "+j.Job, time.UnixMilli(j.End).String(), m)
		case j.End == 0 && j.T != 0 && now.UnixMilli()-j.T > 100*60_000:
			m.Why = "it began and did not end"
			w.once("job "+j.Job, "stuck "+time.UnixMilli(j.T).String(), m)
		case j.Late:
			m.Why = "late"
			w.once("job "+j.Job, "late "+day, m)
		}
	}
}

func placeOf(app string) string {
	switch {
	case app == "frontend" || app == "cloudflared":
		return "door"
	case app == "backend" || app == "forms":
		return "music"
	case strings.HasPrefix(app, "postgres") || app == "db-adapter":
		return "store"
	case app == "cloak-proxy":
		return "out"
	}
	return "job"
}

func (w *Watch) lookAtParts() {
	ps, _ := w.parts()
	now := w.now().UnixMilli()
	for _, p := range ps {
		if p.job {
			continue
		}
		m := Mark{T: now, At: placeOf(p.App), Do: "part " + p.App, Bad: true, Why: "not ready"}
		if !p.Ready && p.Unready != 0 && now-p.Unready > 3*60_000 {
			w.once("part "+p.Name, "down "+time.UnixMilli(now).In(w.keep.zone).Format("2006-01-02 15"), m)
		} else {
			w.once("part "+p.Name, "", m)
		}
		w.mu.Lock()
		was, known := w.restarts[p.Name]
		w.restarts[p.Name] = p.Restarts
		w.mu.Unlock()
		if known && p.Restarts > was {
			m.Why = "restarted by itself " + p.Why
			w.keep.Add(m)
		}
	}
}

func newTrace() string { b := make([]byte, 16); rand.Read(b); return hex.EncodeToString(b) }

// ping walks through the front door like everybody else; its line has to come back through the logs.
func (w *Watch) ping(ctx context.Context) {
	id := newTrace()
	w.mu.Lock()
	if len(w.pings) > 50 {
		w.pings = map[string]bool{}
	}
	w.pings[id] = true
	w.mu.Unlock()
	r, err := http.NewRequestWithContext(ctx, "GET", w.app+"/api/trace/ping", nil)
	if err != nil {
		return
	}
	r.Header.Set("Traceparent", "00-"+id+"-0000000000000001-01")
	r.Header.Set("X-Machine", "trace")
	r.Header.Set("User-Agent", "cozyroom-trace")
	a, err := w.c.Do(r)
	m := Mark{T: w.now().UnixMilli(), ID: id, At: "door", Do: "the front door", Bad: true}
	if err != nil {
		m.Why = clean(err.Error())
		w.once("door", "down", m)
		return
	}
	a.Body.Close()
	if a.StatusCode >= 500 {
		m.Code = a.StatusCode
		w.once("door", "down", m)
		return
	}
	w.once("door", "", m)
}

func (w *Watch) came(m Mark) {
	if m.At != "door" || !m.Bot || m.ID == "" {
		return
	}
	w.mu.Lock()
	if w.pings[m.ID] {
		delete(w.pings, m.ID)
		if m.T > w.seen {
			w.seen = m.T
		}
	}
	w.mu.Unlock()
}

// Sight says whether what is shown can be believed: "ok", "starting", or "lost" and since when.
func (w *Watch) Sight() (string, int64) {
	w.mu.Lock()
	seen, born := w.seen, w.born
	w.mu.Unlock()
	now := w.now().UnixMilli()
	_, blind := w.parts()
	switch {
	case seen == 0 && now-born < 7*60_000:
		return "starting", born
	case seen == 0:
		return "lost", born
	case now-seen > 12*60_000:
		return "lost", seen
	case blind != 0 && now-blind > 3*60_000:
		return "lost", blind
	}
	return "ok", seen
}

func (w *Watch) pages(ctx context.Context) {
	w.mu.Lock()
	l := w.plan.Pages
	w.mu.Unlock()
	for _, p := range l {
		r, err := http.NewRequestWithContext(ctx, "GET", p.URL, nil)
		if err != nil {
			continue
		}
		r.Header.Set("User-Agent", "Mozilla/5.0 (uptime check)")
		from := w.now()
		a, err := w.c.Do(r)
		m := Mark{T: from.UnixMilli(), At: "out", Do: "page " + p.Name, Bad: true, Ms: w.now().Sub(from).Milliseconds()}
		if err == nil {
			a.Body.Close()
			m.Code = a.StatusCode
		} else {
			m.Why = clean(err.Error())
		}
		w.mu.Lock()
		if err != nil || m.Code >= 500 {
			w.down[p.Name]++
		} else {
			w.down[p.Name] = 0
		}
		n := w.down[p.Name]
		w.mu.Unlock()
		if n >= 2 {
			w.once("page "+p.Name, "down", m)
		} else if n == 0 {
			w.once("page "+p.Name, "", m)
		}
	}
}

func (w *Watch) Jobs() []Job {
	w.mu.Lock()
	defer w.mu.Unlock()
	var l []Job
	for _, p := range w.plan.Jobs {
		if j := w.jobs[p.Job]; j != nil {
			l = append(l, *j)
		}
	}
	return l
}

func (w *Watch) run(ctx context.Context) {
	every := func(d time.Duration, f func()) {
		for ctx.Err() == nil {
			f()
			select {
			case <-ctx.Done():
			case <-time.After(d):
			}
		}
	}
	go every(30*time.Second, func() { w.load(); w.lateJobs(); w.lookAtParts() })
	go every(5*time.Minute, func() { w.ping(ctx); w.pages(ctx) })
}
