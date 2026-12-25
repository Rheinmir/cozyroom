package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"html"
	"io"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"os"
	"regexp"
	"strings"
	"syscall"
	"time"
	"unicode/utf8"
)

// Links: the cards the owner adds to a corner of Trang chủ. Everyone sees them, the owner password changes them.
// root/data/links/{list.json, pics/<id>}; the store reads only folders with a form.json, so this one is not taken for a form,
// and the daily copy holds it like the rest.
type Link struct {
	ID    string `json:"id"`
	Place string `json:"place"`
	Name  string `json:"name"`
	URL   string `json:"url"`
	Pic   string `json:"pic,omitempty"`  // a new id for every new picture, so browsers may keep the old one for good
	Fit   string `json:"fit,omitempty"`  // icon: whole, in the middle · cover: fills the card
	Tone  string `json:"tone,omitempty"` // the colour behind an icon
}

const (
	maxLinks = 60
	maxPic   = 600 << 10 // the page makes a picture small before it sends it
	maxPage  = 1 << 20
	maxIcon  = 2 << 20
)

var (
	places = map[string]bool{"nook": true, "window": true, "desk": true, "cabinet": true}
	toneRe = regexp.MustCompile(`^#[0-9a-f]{6}$`)
)

// webURL: a plain web address. No name and password in it: the list is public.
func webURL(s string) (*url.URL, bool) {
	u, err := url.Parse(s)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Hostname() == "" || u.User != nil || len(s) > 2000 {
		return nil, false
	}
	return u, true
}

func checkLink(l *Link) string {
	l.Name, l.URL = strings.Join(strings.Fields(l.Name), " "), strings.TrimSpace(l.URL)
	if n := utf8.RuneCountInString(l.Name); n == 0 || n > 40 {
		return "name"
	}
	if _, ok := webURL(l.URL); !ok {
		return "url"
	}
	if !places[l.Place] {
		return "place"
	}
	if l.Fit != "cover" {
		l.Fit = "icon"
	}
	if !toneRe.MatchString(l.Tone) {
		l.Tone = ""
	}
	return ""
}

func (s *Store) links() ([]Link, error) {
	l := []Link{}
	if err := readJSON(s.data("links", "list.json"), &l); err != nil && !errors.Is(err, os.ErrNotExist) {
		return nil, err // a list that cannot be read is never written over
	}
	return l, nil
}

func (s *Store) Links() ([]Link, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.links()
}

// SaveLink adds l (no id) or changes the one with its id. pic nil keeps the picture, empty takes it away.
func (s *Store) SaveLink(l *Link, pic []byte) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	all, err := s.links()
	if err != nil {
		return err
	}
	at := -1
	for i := range all {
		if all[i].ID == l.ID {
			at = i
		}
	}
	old := ""
	if l.ID == "" {
		if len(all) >= maxLinks {
			return errFull
		}
		l.ID, l.Pic = newID(9), ""
	} else if at < 0 {
		return errGone
	} else {
		old = all[at].Pic
		if l.Pic = old; pic == nil {
			l.Fit, l.Tone = all[at].Fit, all[at].Tone
		}
	}
	if pic != nil {
		if l.Pic = ""; len(pic) > 0 {
			l.Pic = newID(12)
			if _, err := put(s.data("links", "pics", l.Pic), bytes.NewReader(pic)); err != nil {
				return err
			}
		}
	}
	if at < 0 {
		all = append(all, *l)
	} else {
		all[at] = *l
	}
	if err := putJSON(s.data("links", "list.json"), all); err != nil {
		return err
	}
	if old != "" && old != l.Pic {
		os.Remove(s.data("links", "pics", old))
	}
	return nil
}

func (s *Store) DropLink(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	all, err := s.links()
	if err != nil {
		return err
	}
	for i, l := range all {
		if l.ID == id {
			if err := putJSON(s.data("links", "list.json"), append(all[:i:i], all[i+1:]...)); err != nil {
				return err
			}
			if l.Pic != "" {
				os.Remove(s.data("links", "pics", l.Pic))
			}
			return nil
		}
	}
	return errGone
}

// ── what a web page says about itself ──

// home: addresses inside the house or the cluster. The service must not be a way in for whoever knows the password.
var home = func() (l []netip.Prefix) {
	for _, p := range []string{"0.0.0.0/8", "100.64.0.0/10", "192.0.0.0/24", "198.18.0.0/15", "240.0.0.0/4", "64:ff9b::/96", "64:ff9b:1::/48", "2002::/16"} {
		l = append(l, netip.MustParsePrefix(p))
	}
	return
}()

func outside(a netip.Addr) bool {
	a = a.Unmap()
	if !a.IsGlobalUnicast() || a.IsPrivate() {
		return false
	}
	for _, p := range home {
		if p.Contains(a) {
			return false
		}
	}
	return true
}

var errInside = errors.New("not a public address")

// The address is checked at the moment of connecting, so a name that points inside, or a redirect to one, is refused too.
func newLooker(ok func(netip.Addr) bool) *http.Client {
	d := &net.Dialer{Timeout: 4 * time.Second, Control: func(_, addr string, _ syscall.RawConn) error {
		if a, err := netip.ParseAddrPort(addr); err != nil || !ok(a.Addr()) {
			return errInside
		}
		return nil
	}}
	return &http.Client{Timeout: 8 * time.Second, Transport: &http.Transport{DialContext: d.DialContext, MaxResponseHeaderBytes: 64 << 10, DisableKeepAlives: true, ForceAttemptHTTP2: true},
		CheckRedirect: func(r *http.Request, via []*http.Request) error {
			if _, ok := webURL(r.URL.String()); !ok || len(via) > 5 {
				return errors.New("redirect")
			}
			return nil
		}}
}

func fetch(ctx context.Context, c *http.Client, u string, max int64) (b []byte, at *url.URL, err error) {
	q, err := http.NewRequestWithContext(ctx, "GET", u, nil)
	if err != nil {
		return nil, nil, err
	}
	q.Header.Set("User-Agent", "Mozilla/5.0 (compatible; link-card)")
	q.Header.Set("Accept", "*/*")
	r, err := c.Do(q)
	if err != nil {
		return nil, nil, err
	}
	defer r.Body.Close()
	if r.StatusCode != 200 {
		return nil, r.Request.URL, errors.New(r.Status)
	}
	b, err = io.ReadAll(io.LimitReader(r.Body, max+1))
	if err == nil && int64(len(b)) > max {
		err = errFull
	}
	return b, r.Request.URL, err
}

var (
	tagRe   = regexp.MustCompile(`(?is)<(link|meta)\b((?:"[^"]*"|'[^']*'|[^>"'])*)>`)
	attrRe  = regexp.MustCompile(`(?s)([a-zA-Z:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))`)
	titleRe = regexp.MustCompile(`(?is)<title[^>]*>(.*?)</title>`)
	sizeRe  = regexp.MustCompile(`(?i)(\d+)x\d+`)
)

type icon struct {
	href  string
	worth int
}

// worth: how good a picture is for a card. Around 200 px is best; an SVG has every size but may be a one-colour mask.
func worth(sizes, kind, href string, base int) int {
	n := base
	for _, m := range sizeRe.FindAllStringSubmatch(sizes, -1) {
		v := 0
		for _, c := range m[1] {
			v = min(v*10+int(c-'0'), 9999)
		}
		n = max(n, v)
	}
	if strings.Contains(kind, "svg") || strings.HasSuffix(strings.ToLower(strings.SplitN(href, "?", 2)[0]), ".svg") {
		n = max(n, 150)
	}
	if n > 512 {
		n = 140
	}
	return n
}

// readPage finds the name of a page and the addresses of its pictures, the best one first.
func readPage(b []byte, at *url.URL) (name string, icons []icon, manifest string) {
	s := strings.ToValidUTF8(string(b), "")
	meta := map[string]string{}
	for _, m := range tagRe.FindAllStringSubmatch(s, -1) {
		a := map[string]string{}
		for _, x := range attrRe.FindAllStringSubmatch(m[2], -1) {
			a[strings.ToLower(x[1])] = html.UnescapeString(x[2] + x[3] + x[4])
		}
		if strings.EqualFold(m[1], "meta") {
			meta[strings.ToLower(a["property"]+a["name"])] = a["content"]
			continue
		}
		rel := " " + strings.ToLower(a["rel"]) + " "
		switch {
		case a["href"] == "" || strings.Contains(rel, "mask-icon"):
		case strings.Contains(rel, " apple-touch-icon"):
			icons = append(icons, icon{a["href"], worth(a["sizes"], a["type"], a["href"], 180)})
		case strings.Contains(rel, " icon "):
			icons = append(icons, icon{a["href"], worth(a["sizes"], a["type"], a["href"], 32)})
		case strings.Contains(rel, " manifest "):
			manifest = a["href"]
		}
	}
	title := ""
	if m := titleRe.FindStringSubmatch(s); m != nil {
		title = html.UnescapeString(m[1])
	}
	for _, v := range []string{meta["application-name"], meta["apple-mobile-web-app-title"], meta["og:site_name"], title, strings.TrimPrefix(at.Hostname(), "www.")} {
		if name = strings.Join(strings.Fields(v), " "); name != "" {
			break
		}
	}
	if r := []rune(name); len(r) > 40 {
		name = strings.TrimSpace(string(r[:40]))
	}
	return
}

// pictureKind: what a browser may be asked to draw. An SVG is only ever drawn, never opened as a page.
func pictureKind(b []byte) string {
	if t := http.DetectContentType(b); strings.HasPrefix(t, "image/") {
		return t
	}
	if len(b) > 12 && string(b[4:8]) == "ftyp" && strings.HasPrefix(string(b[8:12]), "avi") {
		return "image/avif"
	}
	if h := bytes.ToLower(b[:min(len(b), 2000)]); bytes.Contains(h, []byte("<svg")) && !bytes.Contains(h, []byte("<html")) {
		return "image/svg+xml"
	}
	return ""
}

type seen struct {
	Name string `json:"name"`
	Kind string `json:"kind,omitempty"`
	Data []byte `json:"data,omitempty"`
}

func lookAt(ctx context.Context, c *http.Client, u *url.URL) (seen, error) {
	ctx, stop := context.WithTimeout(ctx, 15*time.Second)
	defer stop()
	b, at, err := fetch(ctx, c, u.String(), maxPage)
	if at == nil && !errors.Is(err, errInside) { // the line of the house drops a connection now and then
		b, at, err = fetch(ctx, c, u.String(), maxPage)
	}
	if at == nil {
		return seen{}, err
	}
	// a long page: its head is enough · a page that refuses (a login, a guard against robots): its favicon.ico may still answer
	name, icons, manifest := readPage(b, at)
	out := seen{Name: name}
	if m, err := at.Parse(manifest); err == nil && manifest != "" {
		var j struct {
			Icons []struct{ Src, Sizes, Type, Purpose string }
		}
		if b, from, err := fetch(ctx, c, m.String(), maxPage); err == nil && json.Unmarshal(b, &j) == nil {
			for _, x := range j.Icons {
				if h, err := from.Parse(x.Src); err == nil && (x.Purpose == "" || strings.Contains(x.Purpose, "any")) {
					icons = append(icons, icon{h.String(), worth(x.Sizes, x.Type, x.Src, 0)})
				}
			}
		}
	}
	icons = append(icons, icon{"/favicon.ico", 1})
	for tries := 0; tries < 4 && len(icons) > 0; tries++ {
		best := 0
		for i := range icons {
			if icons[i].worth > icons[best].worth {
				best = i
			}
		}
		href := icons[best].href
		icons = append(icons[:best], icons[best+1:]...)
		h, err := at.Parse(href)
		if err != nil {
			continue
		}
		if _, ok := webURL(h.String()); !ok {
			continue
		}
		if b, _, err := fetch(ctx, c, h.String(), maxIcon); err == nil {
			if k := pictureKind(b); k != "" {
				out.Kind, out.Data = k, b
				break
			}
		}
	}
	return out, nil
}

func (s *server) linkRoutes(mine func(string, func(http.ResponseWriter, *http.Request)), visitor func(string, *limiter, func(http.ResponseWriter, *http.Request))) {
	visitor("GET /api/forms/links", s.read, func(w http.ResponseWriter, r *http.Request) {
		if l, err := s.store.Links(); err != nil {
			fail(w, err)
		} else {
			say(w, 200, l)
		}
	})
	visitor("GET /api/forms/links/pics/{pic}", s.read, func(w http.ResponseWriter, r *http.Request) {
		if !idRe.MatchString(r.PathValue("pic")) {
			no(w, 404, "gone")
			return
		}
		b, err := os.ReadFile(s.store.data("links", "pics", r.PathValue("pic")))
		if err != nil {
			no(w, 404, "gone")
			return
		}
		picture(w, b)
	})
	save := func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Link
			Image *[]byte `json:"image"`
		}
		if !body(w, r, &in) {
			return
		}
		l := in.Link
		l.ID = r.PathValue("id")
		if why := checkLink(&l); why != "" {
			no(w, 422, why)
			return
		}
		var pic []byte
		if in.Image != nil {
			if pic = *in.Image; pic == nil {
				pic = []byte{}
			}
			if len(pic) > maxPic {
				no(w, 413, "big")
				return
			}
			if t := http.DetectContentType(pic); len(pic) > 0 && t != "image/png" && t != "image/jpeg" && t != "image/webp" {
				no(w, 415, "kind")
				return
			}
		}
		if err := s.store.SaveLink(&l, pic); err != nil {
			fail(w, err)
			return
		}
		say(w, 200, l)
	}
	mine("POST /api/forms/links", save)
	mine("PUT /api/forms/links/{id}", save)
	mine("DELETE /api/forms/links/{id}", func(w http.ResponseWriter, r *http.Request) {
		if err := s.store.DropLink(r.PathValue("id")); err != nil {
			fail(w, err)
			return
		}
		w.WriteHeader(204)
	})
	// the name and the picture of a page, for the owner to look at before saving
	mine("POST /api/forms/links/look", func(w http.ResponseWriter, r *http.Request) {
		var in struct{ URL string }
		if !body(w, r, &in) {
			return
		}
		u, ok := webURL(strings.TrimSpace(in.URL))
		if !ok {
			no(w, 422, "url")
			return
		}
		p, err := lookAt(r.Context(), s.look, u)
		if err != nil {
			no(w, 502, "page") // the reason can name an address inside the house
			return
		}
		say(w, 200, p)
	})
}
