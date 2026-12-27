package main

import (
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os/exec"
	"strings"
	"testing"
	"time"
)

type tower struct {
	*httptest.Server
	got []string
	d   *door
	at  time.Time
	jar string
}

// a stand-in hub: password "dung", one machine at home, and it writes down what reached it
func newTower(t *testing.T) *tower {
	x := &tower{at: time.Date(2026, 12, 27, 20, 0, 0, 0, time.UTC)}
	hub := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		x.got = append(x.got, r.Method+" "+r.URL.Path+" "+string(b))
		if r.Header.Get("X-Agentdock") != "1" && !strings.HasPrefix(r.URL.Path, "/ws/") {
			w.WriteHeader(400)
			return
		}
		c, _ := r.Cookie("ad_session")
		in := c != nil && c.Value == "hub-key"
		switch {
		case r.URL.Path == "/api/state":
			say(w, 200, map[string]any{"logged_in": in, "version": "1"})
		case r.URL.Path == "/api/login":
			if !strings.Contains(string(b), `"dung"`) {
				no(w, 401, "sai")
				return
			}
			http.SetCookie(w, &http.Cookie{Name: "ad_session", Value: "hub-key", Path: "/", HttpOnly: true})
			say(w, 200, map[string]bool{"ok": true})
		case !in:
			no(w, 401, "chưa đăng nhập")
		case strings.HasPrefix(r.URL.Path, "/ws/"):
			if r.Header.Get("Origin") != "http://"+r.Host {
				no(w, 403, "origin")
				return
			}
			c, rw, _ := w.(http.Hijacker).Hijack()
			rw.WriteString("HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSet-Cookie: ad_session=new\r\n\r\nhello " + r.URL.String())
			rw.Flush()
			io.Copy(c, rw) // until the other side goes
			c.Close()
		case r.URL.Path == "/api/machines":
			say(w, 200, []map[string]any{{"id": "aa11", "name": "Nha", "online": true}, {"id": "bb22", "name": "khac", "online": true}})
		case r.Method == "GET" && strings.HasSuffix(r.URL.Path, "/sessions"):
			say(w, 200, []any{})
		case strings.HasSuffix(r.URL.Path, "/sessions"):
			say(w, 200, map[string]any{"id": "s9", "agent": "shell", "alive": true})
		case strings.HasSuffix(r.URL.Path, "/conversations"):
			say(w, 200, []map[string]string{{"id": "c1", "title": "một", "cwd": "/x"}, {"id": "c2", "title": "hai"}})
		case strings.HasSuffix(r.URL.Path, "/call/meta.get"):
			say(w, 200, map[string]any{"titles": map[string]string{"c2": "tên riêng"}, "settings": map[string]string{"key": "kín"}})
		default:
			say(w, 200, map[string]bool{"ok": true})
		}
	}))
	t.Cleanup(hub.Close)
	u, _ := url.Parse(hub.URL)
	x.d = newDoor(u, "nha", func() time.Time { return x.at })
	x.d.slow, x.d.dirs = 0, map[string]string{"": "/home", "news": "/news", "disk": "/music"}
	x.Server = httptest.NewServer(x.d.routes())
	t.Cleanup(x.Close)
	return x
}

func (x *tower) ask(method, path, body string, head ...string) (int, string, http.Header) {
	r, _ := http.NewRequest(method, x.URL+"/api/agents"+path, strings.NewReader(body))
	r.Header.Set("X-Cozyroom", "1")
	if x.jar != "" {
		r.AddCookie(&http.Cookie{Name: cookieName, Value: x.jar})
	}
	for i := 0; i < len(head); i += 2 {
		r.Header.Set(head[i], head[i+1])
	}
	a, err := http.DefaultClient.Do(r)
	if err != nil {
		return 0, err.Error(), nil
	}
	defer a.Body.Close()
	b, _ := io.ReadAll(a.Body)
	for _, c := range a.Cookies() {
		if c.Name == cookieName {
			x.jar = c.Value
		}
	}
	return a.StatusCode, string(b), a.Header
}

func (x *tower) in(t *testing.T) {
	t.Helper()
	if c, b, _ := x.ask("POST", "/login", `{"password":"dung"}`); c != 200 {
		t.Fatalf("login: %d %s", c, b)
	}
	x.got = nil
}

func TestAStrangerSeesNothing(t *testing.T) {
	x := newTower(t)
	for _, p := range []string{"GET /machines", "GET /sessions", "GET /m/aa11/projects", "GET /events", "GET /term?m=aa11&s=s1", "POST /m/aa11/sessions", "POST /m/aa11/sessions/s1/kill",
		"POST /m/aa11/sessions/s1/input", "POST /m/aa11/call/chat.read", "POST /block/music"} {
		m, u, _ := strings.Cut(p, " ")
		if c, b, _ := x.ask(m, u, "{}"); c != 401 || strings.Contains(b, "aa11") {
			t.Errorf("%s: %d %s", p, c, b)
		}
	}
	if len(x.got) != 0 {
		t.Errorf("the hub was asked: %v", x.got)
	}
	if c, b, _ := x.ask("GET", "/me", ""); c != 200 || !strings.Contains(b, `"in":false`) || !strings.Contains(b, `"up":true`) {
		t.Errorf("me: %d %s", c, b)
	}
}

func TestOnlyWhatIsNamedGoesThrough(t *testing.T) {
	x := newTower(t)
	x.in(t)
	for _, p := range []string{"GET /machines", "GET /sessions", "GET /m/aa11/projects", "POST /m/aa11/sessions/s1/kill", "POST /m/aa11/sessions/s1/input", "POST /m/aa11/call/chat.read", "POST /m/aa11/call/runner.answer"} {
		m, u, _ := strings.Cut(p, " ")
		if c, b, _ := x.ask(m, u, `{"text":"a"}`); c != 200 {
			t.Errorf("%s: %d %s", p, c, b)
		}
	}
	x.got = nil
	for _, p := range []string{"POST /m/aa11/call/fs.read", "POST /m/aa11/call/fs.write", "POST /m/aa11/call/sessions.rename", "POST /m/aa11/call/meta.update", "GET /prefs", "GET /state", "POST /setup", "POST /machines/pair",
		"DELETE /machines", "GET /m/aa11/models", "GET /", "POST /m/aa11/call/..%2f..%2fprefs", "GET /m/..%2f..%2fprefs/projects", "POST /m/a%2Fb/sessions/s1/kill", "GET /m/../../prefs/projects"} {
		m, u, _ := strings.Cut(p, " ")
		if c, b, _ := x.ask(m, u, "{}"); c < 400 {
			t.Errorf("%s got through: %d %s", p, c, b)
		}
	}
	if len(x.got) != 0 {
		t.Errorf("the hub was asked: %v", x.got)
	}
	if c, b, _ := x.ask("GET", "/m/aa11/names", ""); c != 200 || b != `{"c1":"một","c2":"tên riêng"}`+"\n" {
		t.Errorf("names: %d %s", c, b)
	}
	x.got = nil
	// a session opens with what was named and nothing slipped in beside it
	if c, b, _ := x.ask("POST", "/m/aa11/sessions", `{"agent":"claude","cwd":"/nha","approve":"bypassPermissions","trusted":"yes","term":true}`); c != 200 {
		t.Errorf("open: %d %s", c, b)
	}
	if x.got[0] != `POST /api/m/aa11/sessions {"agent":"claude","cwd":"/nha"}` {
		t.Errorf("sent on: %s", x.got[0])
	}
	for _, b := range []string{`{"agent":"rm","cwd":"/"}`, `{"agent":"shell","cwd":"nha"}`, `{}`} {
		if c, _, _ := x.ask("POST", "/m/aa11/sessions", b); c < 400 {
			t.Errorf("%s got through", b)
		}
	}
}

func TestAnotherSiteCannotUseTheLogin(t *testing.T) {
	x := newTower(t)
	x.in(t)
	for _, h := range [][]string{{"Origin", "https://la.example"}, {"Sec-Fetch-Site", "cross-site"}, {"Sec-Fetch-Site", "same-site"}, {"X-Cozyroom", ""}} {
		if c, _, _ := x.ask("POST", "/m/aa11/sessions/s1/kill", "{}", h...); c != 403 {
			t.Errorf("%v: %d", h, c)
		}
	}
	for _, h := range [][]string{{}, {"Origin", "https://la.example"}} {
		if c, _, _ := x.ask("GET", "/events", "", h...); c != 403 {
			t.Errorf("events %v: %d", h, c)
		}
	}
	if len(x.got) != 0 {
		t.Errorf("the hub was asked: %v", x.got)
	}
	if c, _, _ := x.ask("POST", "/m/aa11/sessions/s1/kill", "{}", "Origin", x.URL, "Sec-Fetch-Site", "same-origin"); c != 200 {
		t.Errorf("our own page is refused: %d", c)
	}
}

func TestFiveWrongPasswordsShutThatPlaceOut(t *testing.T) {
	x := newTower(t)
	wrong := func(from string) int {
		c, _, _ := x.ask("POST", "/login", `{"password":"sai"}`, "CF-Connecting-IP", from)
		return c
	}
	for i := 0; i < 5; i++ {
		if c := wrong("9.9.9.9"); c != 401 {
			t.Fatalf("try %d: %d", i, c)
		}
	}
	x.at = x.at.Add(9*time.Minute + 50*time.Second)
	n := len(x.got)
	if c, _, h := x.ask("POST", "/login", `{"password":"dung"}`, "CF-Connecting-IP", "9.9.9.9"); c != 429 || h.Get("Retry-After") != "11" {
		t.Errorf("shut: %d %s", c, h.Get("Retry-After"))
	}
	if len(x.got) != n {
		t.Error("the hub heard a password while the place was shut out")
	}
	if c, _, _ := x.ask("POST", "/login", `{"password":"dung"}`, "CF-Connecting-IP", "8.8.8.8"); c != 200 {
		t.Errorf("another place: %d", c)
	}
	x.at = x.at.Add(11 * time.Second)
	if c, _, _ := x.ask("POST", "/login", `{"password":"dung"}`, "CF-Connecting-IP", "9.9.9.9"); c != 200 {
		t.Errorf("after ten minutes: %d", c)
	}
	// one household has many long addresses
	for i := 0; i < 5; i++ {
		wrong("2001:db8:1:2::" + string(rune('1'+i)))
	}
	if c := wrong("2001:db8:1:2:ffff::9"); c != 429 {
		t.Errorf("a new long address of the same place: %d", c)
	}
	// many places guessing together
	for i := 0; i < 60; i++ {
		wrong("7.7." + string(rune('0'+i/10)) + "." + string(rune('0'+i%10)))
	}
	if c := wrong("6.6.6.6"); c != 429 {
		t.Errorf("everyone together: %d", c)
	}
}

func TestTheLoginEndsAfterTwelveHours(t *testing.T) {
	x := newTower(t)
	x.in(t)
	if strings.Contains(x.jar, "hub-key") {
		t.Fatal("the cookie shows the key of the hub")
	}
	x.at = x.at.Add(12*time.Hour - time.Second)
	if c, _, _ := x.ask("GET", "/machines", ""); c != 200 {
		t.Errorf("just before: %d", c)
	}
	x.at = x.at.Add(time.Second)
	if c, _, _ := x.ask("GET", "/machines", ""); c != 401 {
		t.Errorf("after: %d", c)
	}
	x.in(t)
	old := x.jar
	if c, _, _ := x.ask("POST", "/logout", ""); c != 204 || x.jar != "" || x.got[0] != "POST /api/logout {}" {
		t.Errorf("logout: %d %q %v", c, x.jar, x.got)
	}
	x.jar = old[:len(old)-2] + "AA"
	if c, _, _ := x.ask("GET", "/machines", ""); c != 401 {
		t.Errorf("a changed cookie: %d", c)
	}
}

func TestAGsIsOff(t *testing.T) {
	x := newTower(t)
	x.in(t)
	x.d.hub, _ = url.Parse("http://127.0.0.1:9")
	if c, b, _ := x.ask("GET", "/me", ""); c != 200 || !strings.Contains(b, `"up":false`) || !strings.Contains(b, `"in":true`) {
		t.Errorf("me: %d %s", c, b)
	}
	if c, _, _ := x.ask("GET", "/machines", ""); c != 502 {
		t.Errorf("machines: %d", c)
	}
	if c, _, _ := x.ask("POST", "/login", `{"password":"dung"}`); c != 502 {
		t.Errorf("login: %d", c)
	}
	x.d.hub = nil
	if c, _, _ := x.ask("GET", "/events", "", "Origin", x.URL); c != 502 {
		t.Errorf("events: %d", c)
	}
}

func TestAShellStandsInItsBlock(t *testing.T) {
	x := newTower(t)
	x.in(t)
	c, b, _ := x.ask("POST", "/block/music", `{"label":"Máy chủ nhạc\n; rm"}`)
	if c != 200 || !strings.Contains(b, `"machine":"aa11"`) || !strings.Contains(b, `"session":"s9"`) {
		t.Fatalf("%d %s", c, b)
	}
	all := strings.Join(x.got, "\n")
	for _, w := range []string{`{"agent":"shell","cwd":"/home"}`, "deploy/backend -- sh", "-lt 1800", "kill -HUP $$", `"title":"Máy chủ nhạc; rm"`} {
		if !strings.Contains(all, w) {
			t.Errorf("%q is missing in\n%s", w, all)
		}
	}
	if strings.Contains(all, "$PPID") {
		t.Error("$PPID is the service that holds every session")
	}
	for _, g := range x.got {
		if strings.Contains(g, "/input") && strings.Contains(g, "; rm") {
			t.Error("the label reached the command line")
		}
	}
	x.got = nil
	if c, _, _ := x.ask("POST", "/block/disk", `{}`); c != 200 || !strings.Contains(strings.Join(x.got, "\n"), `"cwd":"/music"`) {
		t.Errorf("disk: %d %v", c, x.got)
	}
	for _, k := range []string{"user", "out", "music;ls"} {
		if c, _, _ := x.ask("POST", "/block/"+url.PathEscape(k), `{}`); c != 404 {
			t.Errorf("%s: %d", k, c)
		}
	}
	x.d.home = "tắt"
	if c, _, _ := x.ask("POST", "/block/music", `{}`); c != 503 {
		t.Errorf("the machine is off: %d", c)
	}
	for k, w := range blocks {
		if out, err := exec.Command("sh", "-n", "-c", line(w)).CombinedOutput(); err != nil {
			t.Errorf("%s: %s", k, out)
		}
	}
	if b, _ := json.Marshal(line("deploy/x")); strings.Contains(string(b), "%!") {
		t.Errorf("%s", b)
	}
}

func TestALiveLineRunsAndEndsWithTheLogin(t *testing.T) {
	x := newTower(t)
	x.in(t)
	x.at = x.at.Add(stays - 300*time.Millisecond)
	c, err := net.Dial("tcp", strings.TrimPrefix(x.URL, "http://"))
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close()
	fmt.Fprintf(c, "GET /api/agents/term?m=aa11&s=s1&x=2 HTTP/1.1\r\nHost: %s\r\nOrigin: %s\r\nCookie: %s=%s\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: a\r\n\r\n",
		strings.TrimPrefix(x.URL, "http://"), x.URL, cookieName, x.jar)
	c.SetDeadline(time.Now().Add(3 * time.Second))
	from := time.Now()
	b, err := io.ReadAll(c)
	s := string(b)
	if !strings.HasPrefix(s, "HTTP/1.1 101") || !strings.HasSuffix(s, "hello /ws/term?m=aa11&s=s1") || strings.Contains(s, "ad_session") {
		t.Errorf("%q %v", s, err)
	}
	if d := time.Since(from); d < 200*time.Millisecond || d > 2*time.Second {
		t.Errorf("the line lived %v after the login should have ended it", d)
	}
}
