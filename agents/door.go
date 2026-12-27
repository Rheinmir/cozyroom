package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"net/http/httputil"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"
)

type door struct {
	hub  *url.URL
	home string            // the name the machine of the house has in AGs
	dirs map[string]string // where a shell of a block without a container stands
	c    *http.Client
	seal seal
	bad  *guard
	now  func() time.Time
	slow time.Duration
}

func newDoor(hub *url.URL, home string, now func() time.Time) *door {
	return &door{hub: hub, home: home, now: now, seal: newSeal(), bad: newGuard(), slow: 700 * time.Millisecond,
		c: &http.Client{Timeout: 40 * time.Second, Transport: &http.Transport{DialContext: (&net.Dialer{Timeout: 4 * time.Second}).DialContext, MaxIdleConnsPerHost: 8, IdleConnTimeout: time.Minute},
			CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}}
}

// What a session may be asked. Everything else AGs can do (files, git, settings, keys, sharing) stays in AGs.
var calls = map[string]bool{"chat.read": true, "runner.state": true, "runner.send": true, "runner.answer": true, "runner.interrupt": true, "runner.to_term": true}

var (
	reID    = regexp.MustCompile(`^[A-Za-z0-9_-]{1,64}$`)
	reAgent = regexp.MustCompile(`^(claude|codex|agy|shell)$`)
)

func say(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}
func no(w http.ResponseWriter, code int, why string) { say(w, code, map[string]string{"error": why}) }

// hubSays is what the hub answered, already read.
type hubSays struct {
	code int
	body []byte
	head http.Header
}

var errDown = errors.New("down")

func (d *door) ask(ctx context.Context, p pass, method, path string, body any) (hubSays, error) {
	if d.hub == nil {
		return hubSays{}, errDown
	}
	var in io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			return hubSays{}, err
		}
		in = bytes.NewReader(b)
	}
	r, err := http.NewRequestWithContext(ctx, method, d.hub.JoinPath(path).String(), in)
	if err != nil {
		return hubSays{}, err
	}
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("X-Agentdock", "1")
	if p.Hub != "" {
		r.AddCookie(&http.Cookie{Name: "ad_session", Value: p.Hub})
	}
	a, err := d.c.Do(r)
	if err != nil {
		return hubSays{}, errDown
	}
	defer a.Body.Close()
	b, err := io.ReadAll(io.LimitReader(a.Body, 32<<20))
	if err != nil {
		return hubSays{}, errDown
	}
	return hubSays{a.StatusCode, b, a.Header}, nil
}

func (d *door) tell(w http.ResponseWriter, a hubSays, err error) {
	if err != nil {
		no(w, http.StatusBadGateway, "down")
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(a.code)
	w.Write(a.body)
}

func (d *door) passOf(r *http.Request) (pass, bool) {
	c, err := r.Cookie(cookieName)
	if err != nil {
		return pass{}, false
	}
	return d.seal.open(c.Value, d.now())
}

func (d *door) give(w http.ResponseWriter, r *http.Request, v string, age int) {
	http.SetCookie(w, &http.Cookie{Name: cookieName, Value: v, Path: "/api/", MaxAge: age, HttpOnly: true, SameSite: http.SameSiteStrictMode,
		Secure: r.Header.Get("CF-Connecting-IP") != ""}) // the way in from outside is always https; at home it may be plain
}

func (d *door) login(w http.ResponseWriter, r *http.Request) {
	key := placeOf(r)
	if left := d.bad.wait(key, d.now()); left > 0 {
		w.Header().Set("Retry-After", strconv.Itoa(int(left.Seconds())+1))
		no(w, http.StatusTooManyRequests, "slow")
		return
	}
	var in struct{ Password string }
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4<<10)).Decode(&in) != nil || in.Password == "" {
		no(w, 400, "password")
		return
	}
	a, err := d.ask(r.Context(), pass{}, "POST", "/api/login", map[string]string{"password": in.Password})
	if err != nil || a.code >= 500 {
		no(w, http.StatusBadGateway, "down")
		return
	}
	for _, c := range (&http.Response{Header: a.head}).Cookies() {
		if a.code == 200 && c.Name == "ad_session" && c.Value != "" {
			d.bad.right(key)
			p := pass{Hub: c.Value, Until: d.now().Add(stays).UnixMilli()}
			d.give(w, r, d.seal.shut(p), int(stays.Seconds()))
			say(w, 200, map[string]any{"up": true, "in": true, "until": p.Until})
			return
		}
	}
	d.bad.wrong(key, d.now())
	time.Sleep(d.slow)
	no(w, 401, "wrong")
}

func (d *door) routes() http.Handler {
	m := http.NewServeMux()
	const at = "/api/agents"
	m.HandleFunc("GET "+at+"/ping", func(w http.ResponseWriter, r *http.Request) { say(w, 200, map[string]bool{"ok": true}) })
	// who is asking, and is AGs there at all: the only thing a stranger may know
	m.HandleFunc("GET "+at+"/me", func(w http.ResponseWriter, r *http.Request) {
		p, in := d.passOf(r)
		ctx, stop := context.WithTimeout(r.Context(), 6*time.Second)
		defer stop()
		a, err := d.ask(ctx, p, "GET", "/api/state", nil)
		var s struct {
			In bool `json:"logged_in"`
		}
		up := err == nil && a.code == 200 && json.Unmarshal(a.body, &s) == nil
		say(w, 200, map[string]any{"up": up, "in": in && (s.In || !up), "until": p.Until})
	})
	post := func(path string, h http.HandlerFunc) {
		m.HandleFunc("POST "+at+path, func(w http.ResponseWriter, r *http.Request) {
			if !ours(r, false) {
				no(w, 403, "elsewhere")
				return
			}
			h(w, r)
		})
	}
	post("/login", d.login)
	post("/logout", func(w http.ResponseWriter, r *http.Request) {
		if p, ok := d.passOf(r); ok {
			d.ask(r.Context(), p, "POST", "/api/logout", map[string]any{})
		}
		d.give(w, r, "", -1)
		w.WriteHeader(204)
	})

	type mine func(w http.ResponseWriter, r *http.Request, p pass)
	in := func(h mine) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			p, ok := d.passOf(r)
			if !ok {
				no(w, 401, "login")
				return
			}
			for _, k := range []string{"m", "s"} {
				if v := r.PathValue(k); v != "" && !reID.MatchString(v) {
					no(w, 400, "id")
					return
				}
			}
			h(w, r, p)
		}
	}
	get := func(path string, to func(r *http.Request) string) {
		m.HandleFunc("GET "+at+path, in(func(w http.ResponseWriter, r *http.Request, p pass) {
			a, err := d.ask(r.Context(), p, "GET", to(r), nil)
			d.tell(w, a, err)
		}))
	}
	get("/machines", func(*http.Request) string { return "/api/machines" })
	get("/sessions", func(*http.Request) string { return "/api/sessions/all" })
	get("/m/{m}/projects", func(r *http.Request) string { return "/api/m/" + r.PathValue("m") + "/projects" })
	// what each talk is called: the name its owner gave it in AGs, else how it began
	m.HandleFunc("GET "+at+"/m/{m}/names", in(func(w http.ResponseWriter, r *http.Request, p pass) {
		m := "/api/m/" + r.PathValue("m")
		a, err := d.ask(r.Context(), p, "GET", m+"/conversations", nil)
		var l []struct{ ID, Title string }
		if err != nil || a.code != 200 || json.Unmarshal(a.body, &l) != nil {
			d.tell(w, a, err)
			return
		}
		out := map[string]string{}
		for _, c := range l {
			out[c.ID] = c.Title
		}
		var own struct{ Titles map[string]string }
		if a, err := d.ask(r.Context(), p, "POST", m+"/call/meta.get", map[string]any{}); err == nil && a.code == 200 && json.Unmarshal(a.body, &own) == nil {
			for k, v := range own.Titles {
				if v != "" {
					out[k] = v
				}
			}
		}
		say(w, 200, out)
	}))

	do := func(path string, h func(r *http.Request, p pass, in map[string]any) (string, any)) {
		post(path, in(func(w http.ResponseWriter, r *http.Request, p pass) {
			var body map[string]any
			if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 256<<10)).Decode(&body); err != nil && err != io.EOF {
				no(w, 400, "body")
				return
			}
			to, out := h(r, p, body)
			if to == "" {
				no(w, 404, "not here")
				return
			}
			a, err := d.ask(r.Context(), p, "POST", to, out)
			d.tell(w, a, err)
		}))
	}
	do("/m/{m}/sessions", func(r *http.Request, p pass, in map[string]any) (string, any) {
		agent, _ := in["agent"].(string)
		cwd, _ := in["cwd"].(string)
		if !reAgent.MatchString(agent) || !strings.HasPrefix(cwd, "/") && !strings.HasPrefix(cwd, "~") {
			return "", nil
		}
		out := map[string]any{"agent": agent, "cwd": cwd}
		if in["trusted"] == true {
			out["trusted"] = true
		}
		return "/api/m/" + r.PathValue("m") + "/sessions", out
	})
	do("/m/{m}/sessions/{s}/kill", func(r *http.Request, p pass, in map[string]any) (string, any) {
		return "/api/m/" + r.PathValue("m") + "/sessions/" + r.PathValue("s") + "/kill", map[string]any{}
	})
	do("/m/{m}/sessions/{s}/input", func(r *http.Request, p pass, in map[string]any) (string, any) {
		text, _ := in["text"].(string)
		return "/api/m/" + r.PathValue("m") + "/sessions/" + r.PathValue("s") + "/input", map[string]any{"text": text, "enter": true}
	})
	do("/m/{m}/call/{name}", func(r *http.Request, p pass, in map[string]any) (string, any) {
		if !calls[r.PathValue("name")] {
			return "", nil
		}
		return "/api/m/" + r.PathValue("m") + "/call/" + r.PathValue("name"), in
	})
	post("/block/{block}", in(d.enter))

	live := func(path, to string, keys ...string) {
		m.HandleFunc("GET "+at+path, in(func(w http.ResponseWriter, r *http.Request, p pass) {
			if !ours(r, true) {
				no(w, 403, "elsewhere")
				return
			}
			if d.hub == nil {
				no(w, http.StatusBadGateway, "down")
				return
			}
			q := url.Values{}
			for _, k := range keys {
				v := r.URL.Query().Get(k)
				if !reID.MatchString(v) {
					no(w, 400, "id")
					return
				}
				q.Set(k, v)
			}
			// the line ends when the login does
			ctx, stop := context.WithTimeout(r.Context(), time.UnixMilli(p.Until).Sub(d.now()))
			defer stop()
			(&httputil.ReverseProxy{Rewrite: func(x *httputil.ProxyRequest) {
				x.Out.URL = &url.URL{Scheme: d.hub.Scheme, Host: d.hub.Host, Path: to, RawQuery: q.Encode()}
				x.Out.Host = d.hub.Host
				h := http.Header{}
				for _, k := range []string{"Connection", "Upgrade", "Sec-Websocket-Key", "Sec-Websocket-Version", "Sec-Websocket-Extensions"} {
					if v := x.Out.Header.Get(k); v != "" {
						h.Set(k, v)
					}
				}
				h.Set("Origin", d.hub.Scheme+"://"+d.hub.Host)
				h.Set("Cookie", "ad_session="+p.Hub)
				x.Out.Header = h
			}, ModifyResponse: func(a *http.Response) error { a.Header.Del("Set-Cookie"); return nil },
				ErrorHandler: func(w http.ResponseWriter, _ *http.Request, _ error) { no(w, http.StatusBadGateway, "down") }}).ServeHTTP(w, r.WithContext(ctx))
		}))
	}
	live("/events", "/ws/events")
	live("/term", "/ws/term", "m", "s")
	m.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) { no(w, 404, "not here") })
	return m
}
