package main

import (
	"bufio"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"
)

// One block of the diagrams, examined when the owner presses it. Looking is all this can do: it asks the cluster, reads
// a little of the log and answers in one word why. What to look at stands here; nothing typed by anybody gets in.

// what runs for a block and how many of each; the same as `runs` in frontend/src/diagrams/model.ts (fe-static.mjs compares)
var blocks = map[string]map[string]int{
	"tunnel": {"cloudflared": 2},
	"web":    {"frontend": 3},
	"music":  {"backend": 1},
	"gate":   {"db-adapter": 2},
	"store":  {"postgres": 1},
	"fetch":  {"cloak-proxy": 1},
	"watch":  {"postgres-failover": 1, "stream-health-monitor": 1, "kube-state-metrics": 1},
	"forms":  {"forms": 1},
	"trace":  {"trace": 1},
	"agents": {"agents": 1},
	"spare":  {"postgres-standby": 1},
	"news":   nil, // daily jobs of the machine itself
	"disk":   nil, // a song is read from it
}

// looker is what can be asked about the cluster
type looker interface {
	parts(ctx context.Context) ([]Part, error)
	memory(ctx context.Context) (map[string]int64, error) // bytes by pod
	tail(ctx context.Context, pod, box string, before bool) ([]string, error)
}

type said struct {
	T    int64  `json:"t,omitempty"`
	Text string `json:"text"`
}

// Health is the answer: OK or not, Why in one word (the page has the sentence), and what it was judged by.
type Health struct {
	OK       bool   `json:"ok"`
	Why      string `json:"why,omitempty"` // down, few, again, late, failed, unread
	What     string `json:"what,omitempty"`
	Now      int64  `json:"now"`
	Want     int    `json:"want,omitempty"`
	Ready    int    `json:"ready"`
	Since    int64  `json:"since,omitempty"` // the newest start, ms
	Restarts int    `json:"restarts"`
	Mem      int64  `json:"mem,omitempty"`
	Bad      int    `json:"bad"` // times something broke here within the hour
	Lines    []said `json:"lines"`
}

func (k *cluster) memory(ctx context.Context) (map[string]int64, error) {
	a, err := k.at(ctx, "/apis/metrics.k8s.io/v1beta1/namespaces/"+k.ns+"/pods")
	if err != nil {
		return nil, err
	}
	defer a.Body.Close()
	var l struct {
		Items []struct {
			Metadata   struct{ Name string }
			Containers []struct{ Usage struct{ Memory string } }
		}
	}
	if err := json.NewDecoder(io.LimitReader(a.Body, 4<<20)).Decode(&l); err != nil {
		return nil, err
	}
	out := map[string]int64{}
	for _, x := range l.Items {
		for _, c := range x.Containers {
			out[x.Metadata.Name] += bytesOf(c.Usage.Memory)
		}
	}
	return out, nil
}

func bytesOf(s string) int64 {
	for u, n := range map[string]int64{"Ki": 1 << 10, "Mi": 1 << 20, "Gi": 1 << 30} {
		if v, ok := strings.CutSuffix(s, u); ok {
			x, _ := strconv.ParseInt(v, 10, 64)
			return x * n
		}
	}
	x, _ := strconv.ParseInt(s, 10, 64)
	return x
}

func (k *cluster) tail(ctx context.Context, pod, box string, before bool) ([]string, error) {
	q := url.Values{"container": {box}, "tailLines": {"40"}, "timestamps": {"true"}, "limitBytes": {"200000"}}
	if before {
		q.Set("previous", "true")
	}
	a, err := k.get(ctx, "/pods/"+pod+"/log?"+q.Encode())
	if err != nil {
		return nil, err
	}
	defer a.Body.Close()
	var out []string
	r := bufio.NewScanner(a.Body)
	r.Buffer(nil, 256<<10)
	for r.Scan() {
		out = append(out, r.Text())
	}
	return out, nil
}

var (
	reClock = regexp.MustCompile(`^(\[?\d{4}[-/]\d\d[-/]\d\d[T ][\d:.,]+Z?\]?( (UTC|\[\d+\]))*|[IWEF]\d{4} [\d:.]+) *`)
	// these carry what was stored or asked for, not how the part is
	reData = regexp.MustCompile(`\b(STATEMENT|DETAIL|CONTEXT|QUERY|HINT|PARAMETERS):`)
)

// tell makes a line of a log fit to be shown: when, and what, without anybody's words, addresses or keys.
func tell(app, s string) (said, bool) {
	stamp, rest, _ := strings.Cut(s, " ")
	at, err := time.Parse(time.RFC3339Nano, stamp)
	if err != nil {
		rest, at = s, time.Time{}
	}
	x := said{}
	if !at.IsZero() {
		x.T = at.UnixMilli()
	}
	of := func(m Mark) (said, bool) {
		x.Text = fmt.Sprintf("%s, %d, %d ms", m.Do, m.Code, m.Ms)
		return x, true
	}
	switch app {
	case "frontend":
		if m, ok := fromDoor([]byte(rest)); ok {
			return of(m)
		}
		if strings.HasPrefix(rest, "{") {
			return x, false
		}
	case "backend":
		if i := strings.Index(rest, "TRACE {"); i >= 0 {
			if l := fromMusic([]byte(rest[i+6:])); len(l) > 0 {
				return of(l[0])
			}
			return x, false
		}
		// its other lines may hold what was searched or asked
		if !strings.Contains(rest, "[PANIC]") {
			return x, false
		}
	}
	if reData.MatchString(rest) {
		return x, false
	}
	x.Text = clean(reClock.ReplaceAllString(rest, ""))
	return x, len(x.Text) > 2
}

func (s *server) examine(ctx context.Context, block string) Health {
	h := Health{Now: s.keep.now().UnixMilli(), OK: true, Lines: []said{}}
	bad := func(why, what string) {
		if h.OK {
			h.OK, h.Why, h.What = false, why, what
		}
	}
	switch block {
	case "news":
		for _, j := range s.watch.Jobs() {
			x := said{T: j.End, Text: j.Job}
			switch {
			case j.T == 0:
				bad("unread", j.Job) // it never told anything
			case j.End != 0 && !j.OK:
				bad("failed", j.Job)
				x.Text += ": " + clean(j.Why)
			case j.Late:
				bad("late", j.Job)
			}
			h.Since = max(h.Since, j.Good)
			h.Lines = append(h.Lines, x)
		}
		if len(h.Lines) == 0 {
			bad("unread", "")
		}
		return h
	case "disk":
		if err := s.readSong(ctx); err != nil {
			log.Printf("disk: %v", err)
			bad("unread", "")
		}
		return h
	}
	want := blocks[block]
	if s.house == nil {
		bad("unread", "")
		return h
	}
	ps, err := s.house.parts(ctx)
	if err != nil {
		log.Printf("health %s: %v", block, err)
		bad("unread", "")
		return h
	}
	mem, err := s.house.memory(ctx)
	if err != nil {
		log.Printf("memory: %v", err) // the rest is worth telling without it
	}
	apps := make([]string, 0, len(want))
	for a := range want {
		apps = append(apps, a)
	}
	sort.Strings(apps)
	var sick, well *Part
	for _, app := range apps {
		n, seen := 0, false
		for i := range ps {
			p := &ps[i]
			if p.job && strings.HasPrefix(p.Name, app+"-") {
				seen = true // comes and goes by the clock; between two runs nothing of it stands
				continue
			}
			if p.job || p.App != app {
				continue
			}
			h.Since, h.Mem = max(h.Since, p.Since), h.Mem+mem[p.Name]
			h.Restarts += p.Restarts
			if p.Ready {
				n++
				if well == nil || p.Since > well.Since {
					well = p
				}
			} else if sick == nil {
				sick = p
			}
		}
		if seen {
			n = want[app]
		}
		h.Want, h.Ready = h.Want+want[app], h.Ready+min(n, want[app])
		if n == 0 {
			bad("down", app)
		} else if n < want[app] {
			bad("few", app)
		}
	}
	h.Bad = s.broke(apps, h.Now-3_600_000)
	p, before := well, false
	if sick != nil {
		p, before = sick, sick.Restarts > 0
	}
	if p == nil || len(p.box) == 0 {
		return h
	}
	box := p.box[0]
	for _, b := range p.box {
		if b == p.App {
			box = b
		}
	}
	l, err := s.house.tail(ctx, p.Name, box, before)
	if err != nil && before {
		l, err = s.house.tail(ctx, p.Name, box, false)
	}
	if err != nil {
		log.Printf("tail %s: %v", p.App, err)
	}
	for i := len(l) - 1; i >= 0 && len(h.Lines) < 5; i-- {
		if x, ok := tell(p.App, l[i]); ok {
			h.Lines = append(h.Lines, x)
		}
	}
	return h
}

// broke: how often something went wrong in the place of these parts since then
func (s *server) broke(apps []string, since int64) int {
	places, own := map[string]bool{}, map[string]bool{}
	for _, a := range apps {
		own["part "+a] = true
		switch a {
		case "frontend":
			places["door"] = true
		case "backend":
			places["music"] = true
		case "postgres":
			places["store"] = true
		}
	}
	n := 0
	s.keep.mu.Lock()
	defer s.keep.mu.Unlock()
	for _, m := range s.keep.last {
		if m.Bad && m.T >= since && (own[m.Do] || places[m.At] && !strings.HasPrefix(m.Do, "part ") && !strings.HasPrefix(m.Do, "forms")) {
			n++
		}
	}
	return n
}

// readSong reads the first bytes of one song the way a player does: the disk answers or it does not.
func (s *server) readSong(ctx context.Context) error {
	ask := func(path, span string) (*http.Response, error) {
		r, err := http.NewRequestWithContext(ctx, "GET", s.watch.app+path, nil)
		if err != nil {
			return nil, err
		}
		r.Header.Set("X-Machine", "trace")
		r.Header.Set("User-Agent", "cozyroom-trace")
		if span != "" {
			r.Header.Set("Range", span)
		}
		a, err := s.watch.c.Do(r)
		if err == nil && a.StatusCode >= 300 {
			a.Body.Close()
			return nil, fmt.Errorf("%s answers %d", road(path), a.StatusCode)
		}
		return a, err
	}
	a, err := ask("/api/tracks?limit=1", "")
	if err != nil {
		return err
	}
	var l []struct{ ID string }
	err = json.NewDecoder(io.LimitReader(a.Body, 8<<20)).Decode(&l)
	a.Body.Close()
	if err != nil || len(l) == 0 {
		return fmt.Errorf("no song to try: %v", err)
	}
	a, err = ask("/stream/"+url.PathEscape(l[0].ID), "bytes=0-1023")
	if err != nil {
		return err
	}
	defer a.Body.Close()
	if n, err := io.Copy(io.Discard, io.LimitReader(a.Body, 1024)); n == 0 {
		return fmt.Errorf("an empty song: %v", err)
	}
	return nil
}
