package main

import (
	"encoding/json"
	"fmt"
	"regexp"
	"strings"
	"time"
)

// Mark is one thing that happened in one place of the house. The marks of one tap carry the same ID.
type Mark struct {
	T    int64  `json:"t"` // when it began, ms
	ID   string `json:"id,omitempty"`
	At   string `json:"at"`           // where: me, door, music, store, out, job
	Do   string `json:"do"`           // what: "GET /api/ebooks", "play", "page /books", "database"
	On   string `json:"on,omitempty"` // the request a step belongs to, or the song
	Ms   int64  `json:"ms,omitempty"`
	Code int    `json:"code,omitempty"`
	Bad  bool   `json:"bad,omitempty"`
	Why  string `json:"why,omitempty"`
	Dev  string `json:"dev,omitempty"`
	Kind string `json:"kind,omitempty"`
	Bot  bool   `json:"bot,omitempty"` // a machine checking, not a person
}

var places = []string{"me", "door", "music", "store", "out", "job"}

// deep: the place furthest down the road is the one that failed first.
var deep = map[string]int{"me": 1, "door": 2, "music": 3, "store": 4, "out": 4, "job": 4}

var (
	reID     = regexp.MustCompile(`^[0-9a-f]{32}$`)
	reDev    = regexp.MustCompile(`^[0-9a-f]{8}$`)
	reParent = regexp.MustCompile(`^00-([0-9a-f]{32})-`)
	// a path keeps its words and loses what names a thing: numbers, ids, codes, names
	reWord  = regexp.MustCompile(`^[a-z][a-z_-]{0,30}(\.[a-z0-9]{2,12})?$`)
	reHex   = regexp.MustCompile(`^[0-9a-f]{8,}$`)
	reVoice = regexp.MustCompile(`"[^"]{0,400}"|“[^”]*”|'[^']{12,400}'`)
	reURL   = regexp.MustCompile(`(https?://[^\s/?"'<>]+)[^\s"'<>]*`)
	reAddr  = regexp.MustCompile(`\b\d{1,3}(\.\d{1,3}){3}(:\d+)?(->)?|\[[0-9a-f:]{3,}\](:\d+)?`)
	reMail  = regexp.MustCompile(`[\w.+-]+@[\w-]+\.[\w.-]+`)
	reKey   = regexp.MustCompile(`(?i)\b(password|passwd|key|token|secret|user|database|authorization|bearer)(\s*[=:]\s*|\s+)\S+`)
	reLong  = regexp.MustCompile(`\b[\w-]*\d[\w-]{14,}\b`)
	rePort  = regexp.MustCompile(`:\d{4,5}\b`)
)

// clean leaves the reason and takes out what is private: words people wrote, addresses, keys, ids.
func clean(s string) string {
	s = strings.Join(strings.Fields(s), " ")
	if len(s) > 2000 {
		s = s[:2000]
	}
	s = reURL.ReplaceAllString(s, "$1")
	s = reMail.ReplaceAllString(s, "…")
	s = reVoice.ReplaceAllString(s, "…")
	s = reKey.ReplaceAllString(s, "$1 …")
	s = reAddr.ReplaceAllString(s, "…")
	s = rePort.ReplaceAllString(s, "")
	s = reLong.ReplaceAllString(s, "…")
	if r := []rune(s); len(r) > 160 {
		s = string(r[:160]) + "…"
	}
	return strings.ToValidUTF8(s, "")
}

// the short public addresses and the ones the backend knows are one road
var alias = [][2]string{{"/api/v1/", "/api/"}, {"/media/audio/", "/stream/"}, {"/media/video/", "/stream-video/"}, {"/media/hls/", "/hls/"},
	{"/media/youtube/", "/api/youtube/stream/"}, {"/media/", "/api/"}}

// words that stand after "/x/" and are a part of the app, not somebody's data
var dataAfter = map[string]bool{"f": true, "mine": true, "print": true, "answers": true, "stream": true, "stream-video": true, "hls": true}

// road is the name of a path without anything that tells whose or which.
func road(p string) string {
	if i := strings.IndexAny(p, "?#"); i >= 0 {
		p = p[:i]
	}
	for _, a := range alias {
		if strings.HasPrefix(p, a[0]) {
			p = a[1] + p[len(a[0]):]
			break
		}
	}
	seg := strings.Split(strings.Trim(p, "/"), "/")
	switch seg[0] {
	case "assets", "looks", "bao", "fonts", "icons":
		return "/" + seg[0]
	}
	if len(seg) > 6 {
		seg = append(seg[:6], "…")
	}
	for i, s := range seg {
		if i > 0 && dataAfter[seg[i-1]] && s != "health" || (!reWord.MatchString(s) || reHex.MatchString(s)) && s != "" && s != "…" && !(i == 0 && len(s) < 12 && strings.HasPrefix(s, "v")) {
			seg[i] = "{id}"
		}
	}
	return "/" + strings.Join(seg, "/")
}

func deviceOf(ua string) (kind string, bot bool) {
	l := strings.ToLower(ua)
	for _, b := range []string{"headless", "bot", "curl", "wget", "kube-probe", "python", "go-http", "spider", "crawl", "uptime", "prometheus", "node"} {
		if strings.Contains(l, b) {
			bot = true
		}
	}
	for _, k := range [][2]string{{"iphone", "iPhone"}, {"ipad", "iPad"}, {"android", "Android"}, {"windows", "Windows"}, {"macintosh", "Mac"}, {"linux", "Linux"}} {
		if strings.Contains(l, k[0]) {
			return k[1], bot
		}
	}
	return "", bot || ua == ""
}

// patient requests may take long: a talk with the AI, a file being made, a whole feed
var patient = regexp.MustCompile(`^/(api/ai/|mcp|feeds|api/trending|api/youtube|api/scrap|api/films|api/scan|api/enrich|api/comics|api/library)|/pdf$|translate$`)

const slowMs = 8000

// judge says whether an answer counts as broken, and why when the answer itself does not tell.
func judge(path string, code int, ms int64) (bool, string) {
	switch {
	case code == 499:
		return false, ""
	case code >= 500:
		return true, ""
	case code == 429:
		return true, "too many"
	case code == 401 && strings.HasPrefix(path, "/api/lastfm/"):
		return true, "not signed in"
	case ms >= slowMs && code < 400 && !patient.MatchString(path):
		return true, "slow"
	}
	return false, ""
}

// line of nginx.conf, log_format trace
type doorLine struct {
	Trace string  `json:"trace"`
	T     float64 `json:"t"` // seconds, when it ended
	M     string  `json:"m"`
	P     string  `json:"p"`
	S     int     `json:"s"`
	Ms    float64 `json:"ms"`
	H     string  `json:"h"` // seconds until the answer began; "0.004, 0.010" after a second try, "-" without a server behind
	UA    string  `json:"ua"`
	Bot   string  `json:"bot"`
}

func fromDoor(b []byte) (Mark, bool) {
	var l doorLine
	if json.Unmarshal(b, &l) != nil || l.S == 0 || l.P == "" {
		return Mark{}, false
	}
	path := road(l.P)
	ms := int64(l.Ms * 1000)
	begin := int64(l.T*1000) - ms
	var h, sum float64
	n := 0
	for _, x := range strings.FieldsFunc(l.H, func(r rune) bool { return r == ',' || r == ' ' || r == ':' }) {
		if _, err := fmt.Sscanf(x, "%f", &h); err == nil {
			sum, n = sum+h, n+1
		}
	}
	if n > 0 {
		ms = int64(sum * 1000)
	}
	kind, bot := deviceOf(l.UA)
	m := Mark{T: begin, ID: l.Trace, At: "door", Do: l.M + " " + path, Ms: ms, Code: l.S, Kind: kind, Bot: bot || l.Bot != ""}
	if !reID.MatchString(m.ID) {
		m.ID = ""
	}
	if len(l.M) > 8 {
		return Mark{}, false
	}
	m.Bad, m.Why = judge(path, l.S, ms)
	if strings.HasPrefix(path, "/api/trace") && !m.Bot && !m.Bad {
		return Mark{}, false // telling and looking is not using the house
	}
	if path == "/stream/{id}" || path == "/stream-video/{id}" {
		if s := l.P[strings.LastIndexByte(l.P, '/')+1:]; regexp.MustCompile(`^[0-9a-f]{8,16}$`).MatchString(s) {
			m.On = s
		}
	}
	return m, true
}

// line of the music server: TRACE {json}, see backend/internal/trace
type runLine struct {
	ID    string `json:"id"`
	T     int64  `json:"t"`
	Do    string `json:"do"` // "GET /api/ebooks", or "job trending"
	Ms    int64  `json:"ms"`
	Code  int    `json:"code"`
	Why   string `json:"why"`
	Bot   bool   `json:"bot"`
	Steps []struct {
		At  string `json:"at"`
		Do  string `json:"do"`
		T   int64  `json:"t"`
		Ms  int64  `json:"ms"`
		Why string `json:"why"`
	} `json:"steps"`
}

func fromMusic(b []byte) []Mark {
	var l runLine
	if json.Unmarshal(b, &l) != nil || l.Do == "" {
		return nil
	}
	if !reID.MatchString(l.ID) {
		l.ID = ""
	}
	if name, ok := strings.CutPrefix(l.Do, "job "); ok {
		return []Mark{{T: l.T, ID: l.ID, At: "job", Do: "job " + clean(name), Ms: l.Ms, Bad: l.Why != "", Why: clean(l.Why)}}
	}
	verb, path, _ := strings.Cut(l.Do, " ")
	do := verb + " " + road(path)
	m := Mark{T: l.T, ID: l.ID, At: "music", Do: do, Ms: l.Ms, Code: l.Code, Why: clean(l.Why), Bot: l.Bot}
	m.Bad = l.Code >= 500
	out := []Mark{m}
	for i, s := range l.Steps {
		if i == 40 {
			break
		}
		at := s.At
		if at != "store" && at != "out" {
			at = "music"
		}
		// a step that failed only counts when the whole answer did: a second try may have saved it
		out = append(out, Mark{T: s.T, ID: l.ID, At: at, Do: clean(s.Do), On: do, Ms: s.Ms, Why: clean(s.Why), Bad: s.Why != "" && m.Bad, Bot: l.Bot})
	}
	return out
}

// what a browser may tell
var fromMeDo = regexp.MustCompile(`^(page|play|crash|image|nothing)$`)

type meIn struct {
	Dev   string `json:"dev"`
	Bot   bool   `json:"bot"`
	Marks []struct {
		Ago int64  `json:"ago"` // ms before sending: the clock of a phone may be wrong
		ID  string `json:"id"`
		Do  string `json:"do"`
		On  string `json:"on"`
		Ms  int64  `json:"ms"`
		Bad bool   `json:"bad"`
		Why string `json:"why"`
	} `json:"marks"`
}

const maxMe = 40

func fromMe(in *meIn, ua string, now time.Time) []Mark {
	kind, bot := deviceOf(ua)
	if !reDev.MatchString(in.Dev) {
		in.Dev = ""
	}
	var out []Mark
	for i, x := range in.Marks {
		if i == maxMe {
			break
		}
		if !fromMeDo.MatchString(x.Do) || x.Ago < 0 || x.Ago > 600_000 || x.Ms < 0 || x.Ms > 3_600_000 {
			continue
		}
		m := Mark{T: now.UnixMilli() - x.Ago, ID: x.ID, At: "me", Do: x.Do, Ms: x.Ms, Bad: x.Bad, Why: clean(x.Why), Dev: in.Dev, Kind: kind, Bot: bot || in.Bot}
		if !reID.MatchString(m.ID) {
			m.ID = ""
		}
		switch x.Do {
		case "play":
			if regexp.MustCompile(`^[0-9a-f]{8,16}$`).MatchString(x.On) {
				m.On = x.On
			}
			if !m.Bad && m.Ms >= slowMs {
				m.Bad, m.Why = true, "slow"
			}
		case "nothing": // asked and no answer came: "GET /api/..."
			verb, path, _ := strings.Cut(x.On, " ")
			if len(verb) > 8 || !strings.HasPrefix(path, "/") {
				continue
			}
			m.On = verb + " " + road(path)
		default:
			if strings.HasPrefix(x.On, "/") && len(x.On) < 200 {
				m.On = road(x.On)
			}
		}
		if m.On == "/f/{id}" || strings.HasPrefix(m.On, "/f/") {
			m.Dev = "" // whoever has the link of a form is a guest
		}
		out = append(out, m)
	}
	return out
}
