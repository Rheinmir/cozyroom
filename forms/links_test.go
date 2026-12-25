package main

import (
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"net/url"
	"os"
	"strings"
	"testing"
	"time"
)

const dot = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="

func (a *app) list() (l []Link) {
	w := a.do("GET", "/api/forms/links", nil)
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &l) != nil {
		a.t.Fatalf("list: %d %s", w.Code, w.Body)
	}
	return
}

func TestLinks(t *testing.T) {
	a := start(t)
	if w := a.do("GET", "/api/forms/links", nil); strings.TrimSpace(w.Body.String()) != "[]" {
		t.Fatalf("an empty list is %q", w.Body)
	}
	card := map[string]any{"place": "desk", "name": "  AGs ", "url": "https://example.com/", "image": dot, "tone": "#16315e", "fit": "x"}
	if w := a.do("POST", "/api/forms/links", card); w.Code != 401 || len(a.list()) != 0 {
		t.Fatalf("a stranger added a card: %d", w.Code)
	}
	if w := a.own("POST", "/api/forms/links", card); w.Code != 200 {
		t.Fatalf("add: %d %s", w.Code, w.Body)
	}
	one := a.list()[0]
	if one.Name != "AGs" || one.Fit != "icon" || one.Tone != "#16315e" || one.Pic == "" || one.ID == "" {
		t.Fatalf("stored %+v", one)
	}
	if w := a.do("GET", "/api/forms/links/pics/"+one.Pic, nil); w.Code != 200 || w.Header().Get("Content-Type") != "image/png" {
		t.Fatalf("picture: %d %v", w.Code, w.Header())
	}
	// changing the words keeps the picture and its colour; a new picture gets a new address and the old one goes
	at := "/api/forms/links/" + one.ID
	if w := a.own("PUT", at, map[string]any{"place": "desk", "name": "Trợ lý", "url": "http://example.com/a?b=1"}); w.Code != 200 {
		t.Fatalf("change: %d %s", w.Code, w.Body)
	}
	if two := a.list()[0]; two.Pic != one.Pic || two.Tone != one.Tone || two.Name != "Trợ lý" || two.ID != one.ID {
		t.Fatalf("changed to %+v", two)
	}
	card["image"] = dot
	a.own("PUT", at, card)
	if two := a.list()[0]; two.Pic == one.Pic || a.do("GET", "/api/forms/links/pics/"+one.Pic, nil).Code != 404 {
		t.Fatal("the old picture is still there")
	}
	card["image"] = ""
	a.own("PUT", at, card)
	if two := a.list()[0]; two.Pic != "" {
		t.Fatal("the picture did not go")
	}
	// it is in the copy of the day, and is no form
	if err := a.s.Backup(time.Now()); err != nil {
		t.Fatal(err)
	}
	if w := a.do("DELETE", at, nil); w.Code != 401 {
		t.Fatalf("a stranger removed it: %d", w.Code)
	}
	if w := a.own("DELETE", at, nil); w.Code != 204 || len(a.list()) != 0 || a.own("DELETE", at, nil).Code != 404 {
		t.Fatalf("remove: %d", w.Code)
	}
	if err := a.s.Restore(time.Now().In(house).Format("2006-01-02"), time.Now()); err != nil || len(a.list()) != 1 || len(a.s.List()) != 0 {
		t.Fatalf("restore: %v, %d cards, %d forms", err, len(a.list()), len(a.s.List()))
	}
	// a list that cannot be read is told, not written over
	os.WriteFile(a.s.data("links", "list.json"), []byte("{"), 0o600)
	if w := a.own("POST", "/api/forms/links", card); w.Code != 500 {
		t.Fatalf("wrote over a broken list: %d", w.Code)
	}
}

func TestLinkRefused(t *testing.T) {
	a := start(t)
	ok := map[string]any{"place": "desk", "name": "x", "url": "https://example.com"}
	for _, c := range []struct {
		key  string
		val  any
		code int
	}{
		{"url", "javascript:alert(1)", 422}, {"url", "data:text/html,x", 422}, {"url", "//example.com", 422}, {"url", "https://me:secret@example.com", 422}, {"url", "", 422},
		{"name", "  ", 422}, {"name", strings.Repeat("ă", 41), 422}, {"place", "roof", 422},
		{"image", base64.StdEncoding.EncodeToString([]byte("<svg onload=x>")), 415}, {"image", base64.StdEncoding.EncodeToString(make([]byte, maxPic+1)), 413},
	} {
		in := map[string]any{c.key: c.val}
		for k, v := range ok {
			if k != c.key {
				in[k] = v
			}
		}
		if w := a.own("POST", "/api/forms/links", in); w.Code != c.code {
			t.Errorf("%s=%.40v: %d, expected %d", c.key, c.val, w.Code, c.code)
		}
	}
	for i := 0; i < maxLinks; i++ {
		a.own("POST", "/api/forms/links", ok)
	}
	if w := a.own("POST", "/api/forms/links", ok); w.Code != 507 || len(a.list()) != maxLinks {
		t.Errorf("no limit: %d, %d cards", w.Code, len(a.list()))
	}
}

func TestLookAtPage(t *testing.T) {
	pic, _ := base64.StdEncoding.DecodeString(dot)
	site := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/app/":
			w.Write([]byte(`<html><title>Long &amp; dull title</title><meta content='Kho  sách' property="og:site_name"><LINK rel="shortcut icon" href="/small.png" sizes=32x32>
				<link rel="icon" type="image/png" sizes="192x192" href="big.png"><link rel=manifest href="m.json">`))
		case "/app/m.json":
			w.Write([]byte(`{"icons":[{"src":"gone.png","sizes":"256x256"},{"src":"huge.png","sizes":"2048x2048"}]}`))
		case "/app/big.png":
			w.Write(pic)
		case "/moved":
			http.Redirect(w, r, "/app/", 302)
		case "/bare":
			w.Write([]byte(`<title>Bare</title>`))
		case "/svg":
			w.Write([]byte(`<title>S</title><link rel=icon href=/i.svg>`))
		case "/i.svg":
			w.Write([]byte(`<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"/>`))
		case "/long":
			w.Write([]byte("<title>Long</title>" + strings.Repeat("x", maxPage)))
		case "/favicon.ico":
			w.Write([]byte("<html>not a picture"))
		default:
			http.NotFound(w, r)
		}
	}))
	defer site.Close()
	open := newLooker(func(netip.Addr) bool { return true })
	for path, want := range map[string]seen{"/app/": {"Kho sách", "image/png", nil}, "/moved": {"Kho sách", "image/png", nil}, "/bare": {"Bare", "", nil}, "/long": {"Long", "", nil}, "/refused": {"127.0.0.1", "", nil}, "/svg": {"S", "image/svg+xml", nil}} {
		u, _ := url.Parse(site.URL + path)
		got, err := lookAt(t.Context(), open, u)
		if err != nil || got.Name != want.Name || got.Kind != want.Kind || (len(got.Data) > 0) != (want.Kind != "") {
			t.Errorf("%s: %q %q %d bytes, %v", path, got.Name, got.Kind, len(got.Data), err)
		}
	}
	// the real one refuses addresses inside the house: 127.0.0.1 here
	a := start(t)
	if w := a.own("POST", "/api/forms/links/look", map[string]string{"url": site.URL + "/app/"}); w.Code != 502 || strings.Contains(w.Body.String(), "127.0.0.1") {
		t.Errorf("looked inside: %d %s", w.Code, w.Body)
	}
	if w := a.do("POST", "/api/forms/links/look", map[string]string{"url": "https://example.com"}); w.Code != 401 {
		t.Errorf("a stranger can make the service fetch: %d", w.Code)
	}
	for addr, want := range map[string]bool{"104.21.20.85": true, "2606:4700:3036::6815:1455": true, "127.0.0.1": false, "10.42.0.1": false, "192.168.1.5": false, "100.88.197.64": false, "169.254.169.254": false,
		"::1": false, "fd00::1": false, "fe80::1": false, "::ffff:10.0.0.1": false, "0.0.0.0": false, "64:ff9b::a00:1": false} {
		if outside(netip.MustParseAddr(addr)) != want {
			t.Errorf("outside(%s) = %v", addr, !want)
		}
	}
}
