package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

var vn = time.FixedZone("vn", 7*3600)

type clock struct{ t time.Time }

func (c *clock) now() time.Time { return c.t }

func house(t *testing.T) (*Keep, *clock) {
	t.Helper()
	c := &clock{time.Date(2026, 12, 26, 15, 30, 0, 0, vn)}
	k, err := openKeep(t.TempDir(), vn, c.now)
	if err != nil {
		t.Fatal(err)
	}
	return k, c
}

func id(n int) string { return fmt.Sprintf("%032x", n+1) }

func TestRoad(t *testing.T) {
	for in, want := range map[string]string{
		"/api/v1/forms/f/kQzxYbab/files":            "/api/forms/f/{id}/files",
		"/f/secretcode":                             "/f/{id}",
		"/media/audio/0123456789abcdef?q=1":         "/stream/{id}",
		"/media/covers/abcdefabcdefabcd":            "/api/covers/{id}",
		"/api/v1/search?q=my+secret":                "/api/search",
		"/api/v1/ebooks/deadbeef/pages":             "/api/ebooks/{id}/pages",
		"/api/v1/films/Some%20Name":                 "/api/films/{id}",
		"/looks/t/tron.webp":                        "/looks",
		"/":                                         "/",
		"/api/forms/health":                         "/api/forms/health",
		"/api/youtube/stream/en3sGMi6M08":           "/api/youtube/stream/{id}",
		"/api/v1/lyrics/0123456789abcdef/translate": "/api/lyrics/{id}/translate",
	} {
		if got := road(in); got != want {
			t.Errorf("road(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestCleanKeepsTheReasonAndDropsWhatIsPrivate(t *testing.T) {
	for in, gone := range map[string][]string{
		"failed to connect to `user=cozyroom database=cozyroom`: lookup db-adapter on 10.43.0.10:53: read udp 10.42.0.245:43210->10.43.0.10:53: i/o timeout": {"10.43", "10.42", "43210", "user=cozyroom"},
		`Get "https://api.example.com/v1/x?key=AIzaSyD-abc&q=secret": context deadline exceeded`:                                                             {"AIza", "q=secret", "/v1/x"},
		`fetch https://api.example.com/v1/x?key=AIzaSyD-abc&q=secret failed`:                                                                                 {"AIza", "secret"},
		"password: hunter2 is wrong for ana@example.com":                                                                                                     {"hunter2", "ana@"},
		`column "Tâm sự đêm khuya của tôi" missing`:                                                                                                          {"Tâm sự"},
		"token abcdef0123456789abcdef0123456789":                                                                                                             {"abcdef0123"},
	} {
		got := clean(in)
		for _, g := range gone {
			if strings.Contains(got, g) {
				t.Errorf("clean(%q) = %q still has %q", in, got, g)
			}
		}
		if len(got) < 8 {
			t.Errorf("clean(%q) = %q says nothing", in, got)
		}
	}
	if got := clean("lookup db-adapter: i/o timeout"); got != "lookup db-adapter: i/o timeout" {
		t.Errorf("the reason is lost: %q", got)
	}
}

func TestDoorLine(t *testing.T) {
	m, ok := fromDoor([]byte(`{"trace":"` + id(1) + `","t":1798290644.502,"m":"GET","p":"/media/audio/0123456789abcdef","s":206,"ms":180.0,"h":"0.040","ua":"Mozilla/5.0 (iPhone; CPU)","bot":""}`))
	if !ok || m.Ms != 40 || m.Kind != "iPhone" || m.On != "0123456789abcdef" || m.Bad || m.T != 1798290464502 {
		t.Fatalf("%+v", m)
	}
	m, _ = fromDoor([]byte(`{"trace":"x","t":1.0,"m":"GET","p":"/api/v1/ebooks","s":502,"ms":0.01,"h":"-","ua":"HeadlessChrome","bot":""}`))
	if !m.Bad || !m.Bot || m.ID != "" {
		t.Fatalf("%+v", m)
	}
	if _, ok := fromDoor([]byte(`{"half`)); ok {
		t.Fatal("half a line is taken")
	}
}

func TestTheDeepestFailureIsNamed(t *testing.T) {
	k, c := house(t)
	now := c.t.UnixMilli()
	k.Add(Mark{T: now, ID: id(1), At: "door", Do: "GET /api/ebooks", Code: 500, Bad: true})
	for _, m := range fromMusic([]byte(`{"id":"` + id(1) + `","t":` + fmt.Sprint(now) + `,"do":"GET /api/ebooks","ms":2000,"code":500,"why":"failed to connect","steps":[{"at":"store","do":"connect","t":` + fmt.Sprint(now+1) + `,"ms":1990,"why":"lookup db-adapter: i/o timeout"}]}`)) {
		k.Add(m)
	}
	k.Settle()
	if len(k.issues) != 0 {
		t.Fatal("judged before the marks had time to come")
	}
	c.t = c.t.Add(time.Minute)
	k.Settle()
	if len(k.issues) != 1 {
		t.Fatalf("%d issues", len(k.issues))
	}
	for _, x := range k.issues {
		if x.At != "store" || x.Do != "GET /api/ebooks" || x.N != 1 || len(x.Runs) != 1 || !strings.Contains(x.Why, "timeout") {
			t.Fatalf("%+v", x)
		}
	}
	if l := k.Run(id(1), ""); len(l) != 3 || l[0].At != "door" || l[2].At != "store" {
		t.Fatalf("%+v", l)
	}
}

func TestAStepSavedByASecondTryIsNoFailure(t *testing.T) {
	l := fromMusic([]byte(`{"id":"` + id(1) + `","t":1,"do":"GET /api/ebooks","ms":20,"code":200,"steps":[{"at":"store","do":"connect","t":1,"ms":9,"why":"timeout"}]}`))
	if len(l) != 2 || l[1].Bad || l[1].Why == "" {
		t.Fatalf("%+v", l)
	}
}

func TestMachinesDoNotCount(t *testing.T) {
	k, c := house(t)
	k.Add(Mark{T: c.t.UnixMilli(), ID: id(1), At: "door", Do: "GET /api/x", Code: 500, Bad: true, Bot: true})
	c.t = c.t.Add(time.Minute)
	k.Settle()
	d := k.days["2026-12-26"]
	if len(k.issues) != 0 || d.N != 0 || d.Hours[15].Bot != 1 {
		t.Fatalf("%v %+v", k.issues, d)
	}
}

func TestAFixedTroubleThatComesBackOpensAgain(t *testing.T) {
	k, c := house(t)
	bad := func() { k.Add(Mark{T: c.t.UnixMilli(), At: "job", Do: "job paper", Bad: true, Why: "late"}) }
	bad()
	var x *Issue
	for _, x = range k.issues {
	}
	if !k.Mark(x.ID, "fixed") || k.Mark(x.ID, "gone") || k.Mark("none", "open") {
		t.Fatal("states")
	}
	c.t = c.t.Add(time.Hour)
	bad()
	if x.State != "open" || !x.Again || x.N != 1 {
		t.Fatalf("%+v", x)
	}
	k.Mark(x.ID, "skip")
	c.t = c.t.Add(time.Hour)
	bad()
	if x.State != "skip" {
		t.Fatal("what was let be is asked about again")
	}
}

func TestAskedOverAndOver(t *testing.T) {
	k, c := house(t)
	for i := 0; i < 250; i++ {
		k.Add(Mark{T: c.t.UnixMilli(), ID: id(i), At: "door", Do: "GET /stream/{id}", Code: 404})
	}
	c.t = c.t.Add(time.Minute)
	k.Settle()
	if len(k.issues) != 1 {
		t.Fatalf("%d issues", len(k.issues))
	}
}

func TestItRemembersAfterAStopAndForgetsAfterTwoWeeks(t *testing.T) {
	k, c := house(t)
	k.Add(Mark{T: c.t.UnixMilli(), ID: id(1), At: "door", Do: "GET /api/x", Code: 200})
	k.Add(Mark{T: c.t.UnixMilli(), At: "job", Do: "job paper", Bad: true, Why: "late"})
	k.Tidy()
	f, _ := os.OpenFile(k.path("2026-12-26"), os.O_APPEND|os.O_WRONLY, 0)
	f.WriteString(`{"t":17982`) // cut off by a power cut
	f.Close()
	again, err := openKeep(k.dir, vn, c.now)
	if err != nil || len(again.last) != 2 || len(again.issues) != 1 || len(again.Run(id(1), "")) != 1 {
		t.Fatalf("%v %d %d", err, len(again.last), len(again.issues))
	}
	os.WriteFile(again.path("2026-12-01"), []byte("{}\n"), 0o600)
	c.t = c.t.AddDate(0, 0, 3)
	again.Add(Mark{T: c.t.UnixMilli(), At: "door", Do: "GET /", Code: 200})
	again.Settle()
	again.Tidy()
	if len(again.last) != 1 || len(again.runs) != 0 {
		t.Fatalf("%d marks, %d runs after three days", len(again.last), len(again.runs))
	}
	if len(again.Run(id(1), "2026-12-26")) != 1 {
		t.Fatal("a day of the last two weeks cannot be opened")
	}
	if _, err := os.Stat(again.path("2026-12-01")); err == nil {
		t.Fatal("a day older than two weeks is still here")
	}
	if again.days["2026-12-26"].N == 0 {
		t.Fatal("the sums of a day are gone with its marks")
	}
}

func TestLinesGoOnWhereTheyStopped(t *testing.T) {
	var got []string
	r := newReader(nil, filepath.Join(t.TempDir(), "place.json"), func(m Mark) { got = append(got, m.Do) })
	tell := func(b []byte, _ time.Time) []Mark { return []Mark{{Do: string(b)}} }
	from := time.Date(2026, 12, 26, 1, 0, 0, 500, time.UTC)
	r.lines(strings.NewReader("2026-12-26T01:00:00.000000500Z old\n2026-12-26T01:00:00.000000501Z new\nrubbish\n2026-12-26T01:00:01Z "+strings.Repeat("x", 200_000)+"\n2026-12-26T01:00:02Z last\n"), tell, "a/b", from)
	if len(got) != 3 || got[0] != "new" || got[2] != "last" || !r.upTo["a/b"].Equal(from.Add(2*time.Second-500)) {
		t.Fatalf("%d %.40v %v", len(got), got, r.upTo)
	}
}

func TestLateStuckAndFailedJobs(t *testing.T) {
	k, c := house(t)
	w := newWatch(k.dir, "", k, func() ([]Part, int64) { return nil, 0 }, c.now)
	at := func(h, m int) int64 { return time.Date(2026, 12, 26, h, m, 0, 0, vn).UnixMilli() }
	write := func(l ...Job) {
		var b []byte
		for _, j := range l {
			x, _ := json.Marshal(map[string]any{"job": j.Job, "t": j.T, "end": j.End, "ok": j.OK, "why": j.Why})
			b = append(append(b, x...), '\n')
		}
		os.WriteFile(filepath.Join(k.dir, "jobs.jsonl"), b, 0o600)
		w.load()
		w.lateJobs()
		w.lateJobs() // told once, not every time it is looked at
	}
	whys := func() string {
		l := []string{}
		for _, x := range k.issues {
			l = append(l, fmt.Sprint(x.Do, " ", x.Why, " ", x.N))
		}
		return strings.Join(l, "; ")
	}
	write(Job{Job: "paper", T: at(9, 0)}, Job{Job: "paper", T: at(9, 0), End: at(9, 20), OK: true}, Job{Job: "trending", T: at(7, 0)}, Job{Job: "trending", End: at(7, 1), OK: true})
	if len(k.issues) != 0 {
		t.Fatal(whys())
	}
	write(Job{Job: "paper", T: at(9, 0) - 86_400_000, End: at(9, 20) - 86_400_000, OK: true})
	if whys() != "job paper late 1" {
		t.Fatal(whys())
	}
	k.issues = map[string]*Issue{}
	write(Job{Job: "paper", T: at(9, 0), End: at(9, 5), Why: "exit-code"})
	if whys() != "job paper exit-code 1" {
		t.Fatal(whys())
	}
}

func TestLostSightIsNeverCalledGood(t *testing.T) {
	k, c := house(t)
	blind := int64(0)
	w := newWatch(k.dir, "", k, func() ([]Part, int64) { return nil, blind }, c.now)
	sight := func(want string) {
		t.Helper()
		if got, _ := w.Sight(); got != want {
			t.Fatalf("sight %q, want %q", got, want)
		}
	}
	sight("starting")
	c.t = c.t.Add(8 * time.Minute)
	sight("lost") // no line ever came back
	w.pings[id(7)] = true
	w.came(Mark{T: c.t.UnixMilli(), ID: id(7), At: "door", Bot: true})
	sight("ok")
	c.t = c.t.Add(13 * time.Minute)
	sight("lost")
	w.seen = c.t.UnixMilli()
	blind = c.t.Add(-5 * time.Minute).UnixMilli()
	sight("lost") // the cluster does not answer
}

func TestAPartThatIsDown(t *testing.T) {
	k, c := house(t)
	ps := []Part{{App: "postgres-standby", Name: "s-0", Unready: c.t.Add(-time.Hour).UnixMilli()}, {App: "backend", Name: "b-1", Ready: true}}
	w := newWatch(k.dir, "", k, func() ([]Part, int64) { return ps, 0 }, c.now)
	w.lookAtParts()
	w.lookAtParts()
	if len(k.issues) != 1 {
		t.Fatalf("%d issues", len(k.issues))
	}
	ps[1].Restarts = 1
	ps[1].Why = "OOMKilled"
	w.lookAtParts()
	if len(k.issues) != 2 {
		t.Fatal("a part that restarted by itself is not told")
	}
}

func TestReadParts(t *testing.T) {
	l, err := readParts(strings.NewReader(`{"items":[{"metadata":{"name":"backend-1","labels":{"app":"backend"}},"status":{"startTime":"2026-12-26T01:00:00Z","conditions":[{"type":"Ready","status":"False","lastTransitionTime":"2026-12-26T02:00:00Z"}],"containerStatuses":[{"name":"backend","restartCount":3,"state":{"waiting":{"reason":"CrashLoopBackOff"}}}]}},{"metadata":{"name":"job-1","ownerReferences":[{"kind":"Job"}]},"status":{}}]}`))
	if err != nil || len(l) != 2 || l[0].Ready || l[0].Restarts != 3 || l[0].Why != "CrashLoopBackOff" || l[0].Unready == 0 || !l[1].job {
		t.Fatalf("%v %+v", err, l)
	}
}

func TestWeb(t *testing.T) {
	k, c := house(t)
	w := newWatch(k.dir, "", k, func() ([]Part, int64) { return nil, 0 }, c.now)
	s := newServer(k, w, func() ([]Part, int64) { return nil, 0 }, "right")
	s.owner.delay = 0
	h := s.routes()
	do := func(method, path, body string, head ...string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, path, strings.NewReader(body))
		r.Header.Set("User-Agent", "Mozilla/5.0 (iPhone)")
		for i := 0; i < len(head); i += 2 {
			r.Header.Set(head[i], head[i+1])
		}
		a := httptest.NewRecorder()
		h.ServeHTTP(a, r)
		return a
	}
	for _, p := range []string{"/api/trace/now", "/api/trace/run/" + id(1), "/api/trace/dot"} {
		if a := do("GET", p, ""); a.Code != 401 {
			t.Fatalf("%s answers a stranger: %d", p, a.Code)
		}
	}
	if a := do("POST", "/api/trace/issues/x", `{"state":"skip"}`); a.Code != 401 {
		t.Fatal("a stranger closes a trouble")
	}
	if a := do("POST", "/api/trace", `{"dev":"0a1b2c3d","marks":[{"id":"`+id(1)+`","ago":40,"do":"play","on":"0123456789abcdef","ms":800},{"do":"typed","on":"/x"},{"do":"page","on":"/f/secretcode","ago":1},{"do":"crash","on":"/books","bad":true,"why":"x of \"my diary words\" is undefined"}]}`); a.Code != 204 {
		t.Fatal(a.Code)
	}
	if len(k.last) != 3 || k.last[1].On != "/f/{id}" || k.last[1].Dev != "" || strings.Contains(k.last[2].Why, "diary") || k.last[0].T != c.t.UnixMilli()-40 {
		t.Fatalf("%+v", k.last)
	}
	if a := do("POST", "/api/trace", `{"marks":[`+strings.Repeat(" ", 20<<10)+`]}`); a.Code != 400 {
		t.Fatal("a heap of rubbish is read")
	}
	n := 0
	for i := 0; i < 80; i++ {
		if do("POST", "/api/trace", `{}`).Code == 429 {
			n++
		}
	}
	if n == 0 {
		t.Fatal("no end to what one may send")
	}
	if a := do("GET", "/api/trace/dot", "", "X-Trace-Key", s.dotKey()); a.Body.String() != "{\"new\":1}\n" {
		t.Fatal(a.Body.String())
	}
	a := do("GET", "/api/trace/now", "", "X-Owner-Password", "right")
	var v view
	if json.Unmarshal(a.Body.Bytes(), &v) != nil || len(v.Places) != 6 || len(v.Hours) != 24 || len(v.Issues) != 1 || v.Places[0].Now != "bad" || v.Sight != "starting" || v.Wait != 800 || len(v.Newest) != 1 {
		t.Fatalf("%s", a.Body.String())
	}
	if a := do("GET", "/api/trace/dot", "", "X-Trace-Key", s.dotKey()); a.Body.String() != "{\"new\":0}\n" {
		t.Fatal("seen, but still new")
	}
	if a := do("GET", "/api/trace/now?day=../../x", "", "X-Owner-Password", "right"); a.Code != 400 {
		t.Fatal(a.Code)
	}
	if a := do("GET", "/api/trace/now?day=2026-12-26", "", "X-Owner-Password", "right"); a.Code != 200 {
		t.Fatal(a.Code)
	}
	if a := do("GET", "/api/trace/run/"+id(1), "", "X-Owner-Password", "right"); a.Code != 200 {
		t.Fatal(a.Code)
	}
	if do("GET", "/api/trace/ping", "").Code != http.StatusOK {
		t.Fatal("ping")
	}
}

func TestADayTooBigKeepsWhatBroke(t *testing.T) {
	k, c := house(t)
	k.Add(Mark{T: c.t.UnixMilli(), At: "door", Do: "GET /a", Code: 200})
	k.size = maxDay + 1
	k.Add(Mark{T: c.t.UnixMilli(), At: "door", Do: "GET /b", Code: 200})
	k.Add(Mark{T: c.t.UnixMilli(), At: "door", Do: "GET /c", Code: 500, Bad: true})
	k.Tidy()
	b, _ := os.ReadFile(k.path("2026-12-26"))
	if s := string(b); !strings.Contains(s, "/a") || strings.Contains(s, "/b") || !strings.Contains(s, "/c") {
		t.Fatal(s)
	}
}
