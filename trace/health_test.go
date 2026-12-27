package main

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type toy struct {
	ps    []Part
	logs  map[string][]string
	asked []string
	err   error
}

func (t *toy) parts(context.Context) ([]Part, error) { return t.ps, t.err }
func (t *toy) memory(context.Context) (map[string]int64, error) {
	return map[string]int64{"backend-1": 60 << 20, "frontend-1": 1 << 20, "frontend-2": 1 << 20, "frontend-3": 1 << 20}, nil
}
func (t *toy) tail(_ context.Context, pod, box string, before bool) ([]string, error) {
	k := pod + "/" + box
	if before {
		k += " before"
	}
	t.asked = append(t.asked, k)
	return t.logs[k], nil
}

func TestExamine(t *testing.T) {
	k, c := house(t)
	w := newWatch(k.dir, "", k, func() ([]Part, int64) { return nil, 0 }, c.now)
	s := newServer(k, w, func() ([]Part, int64) { return nil, 0 }, "right")
	s.owner.delay = 0
	at := c.t.UnixMilli()
	y := &toy{logs: map[string][]string{}, ps: []Part{{App: "backend", Name: "backend-1", Ready: true, Since: at - 5000, Restarts: 1, box: []string{"backend"}}}}
	s.house = y
	h := s.routes()
	ask := func(block, pw string) (int, Health) {
		r := httptest.NewRequest("GET", "/api/trace/health/"+block, nil)
		r.Header.Set("X-Owner-Password", pw)
		a := httptest.NewRecorder()
		h.ServeHTTP(a, r)
		var x Health
		json.Unmarshal(a.Body.Bytes(), &x)
		return a.Code, x
	}
	if c, _ := ask("music", ""); c != 401 {
		t.Fatalf("a stranger is answered: %d", c)
	}
	if c, _ := ask("music", "wrong"); c != 401 || len(y.asked) > 0 {
		t.Fatalf("a wrong password looks: %d %v", c, y.asked)
	}
	for _, b := range []string{"user", "out", "..%2fnow", "backend"} {
		if c, _ := ask(b, "right"); c != 404 {
			t.Errorf("%s: %d", b, c)
		}
	}
	y.logs["backend-1/backend"] = []string{
		`2026-12-27T19:51:28.359589316+07:00 searching for "my secret song" now`,
		`2026-12-27T19:51:29.359589316+07:00 TRACE {"id":"1cb9d0514750c21baf369144d0e700bf","t":1798375888354,"do":"GET /api/playlists","ms":5,"code":200,"steps":[]}`}
	s.keep.Add(Mark{T: at - 1000, At: "music", Do: "GET /api/ebooks", Bad: true, Code: 500})
	s.keep.Add(Mark{T: at - 2*3_600_000, At: "music", Do: "GET /api/ebooks", Bad: true, Code: 500})
	s.keep.Add(Mark{T: at - 1000, At: "store", Do: "database", Bad: true})
	_, x := ask("music", "right")
	if !x.OK || x.Ready != 1 || x.Want != 1 || x.Mem != 60<<20 || x.Restarts != 1 || x.Bad != 1 || x.Since != at-5000 || len(x.Lines) != 1 || x.Lines[0].Text != "GET /api/playlists, 200, 5 ms" || x.Lines[0].T == 0 {
		t.Errorf("%+v", x)
	}
	// a block with a copy missing, and one that keeps falling: the log of the life before tells why
	y.ps = []Part{{App: "frontend", Name: "frontend-1", Ready: true, box: []string{"frontend"}}, {App: "frontend", Name: "frontend-2", Ready: true, box: []string{"frontend"}},
		{App: "frontend", Name: "frontend-3", Restarts: 4, Why: "CrashLoopBackOff", box: []string{"help", "frontend"}}}
	y.logs["frontend-3/frontend before"] = []string{`2026-12-27T19:51:29+07:00 2026/12/27 12:51:29 [emerg] 1#1: cannot load certificate key=abcdef from 10.0.0.9:443`}
	if _, x = ask("web", "right"); x.OK || x.Why != "few" || x.Ready != 2 || x.Want != 3 || len(x.Lines) != 1 || strings.Contains(x.Lines[0].Text, "abcdef") || strings.Contains(x.Lines[0].Text, "10.0") || !strings.HasPrefix(x.Lines[0].Text, "[emerg]") {
		t.Errorf("%+v", x)
	}
	if _, x = ask("store", "right"); x.OK || x.Why != "down" || x.What != "postgres" {
		t.Errorf("%+v", x)
	}
	// what runs by the clock is not down between two runs
	y.ps = []Part{{App: "postgres-failover", Name: "postgres-failover-1", Ready: true}, {App: "kube-state-metrics", Name: "kube-state-metrics-1", Ready: true}, {App: "stream-health-monitor", Name: "stream-health-monitor-29-x", job: true}}
	if _, x = ask("watch", "right"); !x.OK || x.Ready != 3 {
		t.Errorf("%+v", x)
	}
	y.err = errors.New("gone")
	if _, x = ask("web", "right"); x.OK || x.Why != "unread" {
		t.Errorf("%+v", x)
	}
	if _, x = ask("news", "right"); x.OK || x.Why != "unread" {
		t.Errorf("no job is known, and it is called well: %+v", x)
	}
	w.jobs["news"] = &Job{Job: "news", OK: true, T: at - 9000, End: at - 8000, Good: at - 8000}
	w.plan.Jobs = []jobPlan{{Job: "news", By: "10:15"}}
	if _, x = ask("news", "right"); !x.OK || x.Since != at-8000 {
		t.Errorf("%+v", x)
	}
	w.jobs["news"].OK = false
	if _, x = ask("news", "right"); x.OK || x.Why != "failed" || x.What != "news" {
		t.Errorf("%+v", x)
	}
}

func TestTheDiskIsRead(t *testing.T) {
	broken := false
	app := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Header.Get("X-Machine") == "":
			w.WriteHeader(400)
		case r.URL.Path == "/api/tracks":
			w.Write([]byte(`[{"id":"abc"}]`))
		case broken || r.URL.Path != "/stream/abc" || r.Header.Get("Range") == "":
			w.WriteHeader(500)
		default:
			w.WriteHeader(206)
			w.Write([]byte("ID3"))
		}
	}))
	defer app.Close()
	k, c := house(t)
	s := newServer(k, newWatch(k.dir, app.URL, k, func() ([]Part, int64) { return nil, 0 }, c.now), nil, "right")
	if x := s.examine(context.Background(), "disk"); !x.OK {
		t.Errorf("%+v", x)
	}
	broken = true
	if x := s.examine(context.Background(), "disk"); x.OK || x.Why != "unread" {
		t.Errorf("%+v", x)
	}
}

func TestLinesAreFitToBeShown(t *testing.T) {
	for in, want := range map[string]string{
		"2026-12-27T19:41:01.373153488+07:00 2026-12-27 12:41:01.372 UTC [14] DETAIL:  Key (name)=(An) exists": "",
		"2026-12-27T19:41:01.373153488+07:00 2026-12-27 12:41:01.372 UTC [14] LOG:  checkpoint starting: time": "LOG: checkpoint starting: time",
		"2026-12-27T19:57:52.12+07:00 W1227 12:57:52.123809       1 reflector.go:547] failed to list":          "1 reflector.go:547] failed to list",
		"2026-12-27T18:20:36.7+07:00 ": "",
	} {
		x, ok := tell("postgres", in)
		if ok != (want != "") || ok && x.Text != want {
			t.Errorf("%q -> %q %v", in, x.Text, ok)
		}
	}
	if bytesOf("59Mi") != 59<<20 || bytesOf("1024Ki") != 1<<20 || bytesOf("12") != 12 {
		t.Error("bytes")
	}
}
