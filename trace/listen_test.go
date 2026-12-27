package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"
)

func TestListen(t *testing.T) {
	k, c := house(t)
	s := newServer(k, newWatch(k.dir, "http://127.0.0.1:1", k, func() ([]Part, int64) { return nil, 1 }, c.now), func() ([]Part, int64) { return nil, 1 }, "pw")
	h := s.routes()
	post := func(key, body string) int {
		r := httptest.NewRequest("POST", "/api/trace/listen", strings.NewReader(body))
		r.Header.Set("X-Trace-Key", key)
		r.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0)")
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w.Code
	}
	get := func(path, pw string) (int, string) {
		r := httptest.NewRequest("GET", path, nil)
		r.Header.Set("X-Owner-Password", pw)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w.Code, w.Body.String()
	}
	const one = "00000000000000aa"
	first := `{"id":"` + one + `","dev":"abcd1234","ago":10000,"rows":[[1,0.5,12,4,0,40],[2,1.5,11,4,0,-1]],"notes":[{"s":0.4,"do":"song","on":"0123456789abcdef","say":"Bài\u0000 hát"},{"s":2,"do":"cut","on":"net","n":800},{"s":2,"do":"typed","say":"private"},{"s":2,"do":"wait","say":"private","on":"private"}]}`
	if post("", first) != 401 || post("wrong", first) != 401 {
		t.Fatal("a stranger may write")
	}
	if got := post(s.dotKey(), first); got != 204 {
		t.Fatal("the letter of the owner:", got)
	}
	c.t = c.t.Add(20 * time.Second)
	if got := post(s.dotKey(), `{"id":"`+one+`","ago":29000,"rows":[[3,2.5,0,2,0,0]],"notes":[{"s":25,"do":"cut","on":"busy","n":200}]}`); got != 204 {
		t.Fatal(got)
	}
	for _, bad := range []string{`{"id":"../../etc/passwd"}`, `{"id":"` + one + `","ago":1,"rows":[[999,0,0,0,0,0]]}`, `{`, `{"id":"` + one + `","ago":-1}`} {
		if got := post(s.dotKey(), bad); got != 400 {
			t.Errorf("%s: %d", bad, got)
		}
	}
	if code, _ := get("/api/trace/listen", "nope"); code != 401 {
		t.Error("a stranger may read:", code)
	}
	want := fmt.Sprintf(`[{"id":"%s","t":%d,"secs":3,"cuts":2,"lost":1000,"songs":1,"kind":"Windows","dev":"abcd1234"}]`, one, c.t.UnixMilli()-30000)
	if _, b := get("/api/trace/listen", "pw"); strings.TrimSpace(b) != want {
		t.Errorf("list\n got %s\nwant %s", b, want)
	}
	code, b := get("/api/trace/listen/"+one, "pw")
	if code != 200 || strings.Contains(b, "private") || !strings.Contains(b, `"say":"Bài hát"`) || !strings.Contains(b, `[1,0.5,12,4,0,40],[2,1.5,11,4,0,-1],[3,2.5,0,2,0,0]`) {
		t.Error(code, b)
	}
	if again := openListen(k.dir).List(); len(again) != 1 || again[0].Cuts != 2 || again[0].T != c.t.UnixMilli()-30000 {
		t.Errorf("after a restart: %+v", again)
	}
	for i := 0; i < maxHeard+3; i++ {
		c.t = c.t.Add(time.Minute)
		s.listen.Add(letterIn{ID: fmt.Sprintf("%016x", 1000+i), Rows: [][6]float64{{0}}}, "", c.t)
	}
	if n := len(s.listen.List()); n != maxHeard {
		t.Error("kept", n)
	}
	if _, err := os.Stat(s.listen.path(one)); err == nil {
		t.Error("the oldest is still there")
	}
	if code, _ := get("/api/trace/listen/"+one, "pw"); code != http.StatusNotFound {
		t.Error("the oldest can still be read:", code)
	}
}
