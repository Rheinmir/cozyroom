package main

import (
	"bufio"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"log"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

const (
	keepDays  = 14
	maxAll    = 2 << 30   // bytes of all days together
	maxDay    = 256 << 20 // one day may not push out the others: beyond it only what broke is written
	maxMemory = 150_000   // marks of the last day held ready
	settle    = 20 * time.Second
)

// Issue is one kind of failure, however often it happened.
type Issue struct {
	ID    string         `json:"id"`
	At    string         `json:"at"`
	Do    string         `json:"do"`
	Code  int            `json:"code,omitempty"`
	Why   string         `json:"why,omitempty"`
	State string         `json:"state"` // open, fixed, skip
	First int64          `json:"first"`
	Last  int64          `json:"last"`
	N     int            `json:"n"`     // since it was opened
	Again bool           `json:"again"` // it came back after it was called fixed
	Runs  []string       `json:"runs"`  // the newest three, to look at
	Days  map[string]int `json:"days"`  // per day
	Hours map[string]int `json:"-"`
}

// Hour is what happened in one hour of a day.
type Hour struct {
	N   int `json:"n"`
	Bad int `json:"bad"`
	Bot int `json:"bot"`
}

// Day is what stays for a year.
type Day struct {
	N     int               `json:"n"`
	Bad   int               `json:"bad"`
	Hours [24]Hour          `json:"hours"`
	At    map[string][2]int `json:"at"`             // place -> seen, broken
	Wait  []int64           `json:"wait,omitempty"` // ms until a song sounded, at most 500 of them
}

type Keep struct {
	mu     sync.Mutex
	dir    string
	zone   *time.Location
	now    func() time.Time
	last   []Mark           // the last day, in order of arrival
	runs   map[string][]int // id -> places in last (shifted by off)
	off    int
	wait   map[string]int64 // id -> when it may be judged, ms
	issues map[string]*Issue
	days   map[string]*Day
	out    *bufio.Writer
	file   *os.File
	day    string
	size   int64
	full   bool                 // the disk said no
	many   map[string]*[2]int64 // a thing that is not there, asked again and again: hour, how often
	dirty  bool
}

func writeFile(p string, b []byte) error {
	t := p + ".new"
	if err := os.WriteFile(t, b, 0o600); err != nil {
		return err
	}
	return os.Rename(t, p)
}

func openKeep(dir string, zone *time.Location, now func() time.Time) (*Keep, error) {
	k := &Keep{dir: dir, zone: zone, now: now, runs: map[string][]int{}, wait: map[string]int64{}, issues: map[string]*Issue{}, days: map[string]*Day{}, many: map[string]*[2]int64{}}
	if err := os.MkdirAll(filepath.Join(dir, "marks"), 0o700); err != nil {
		return nil, err
	}
	for f, v := range map[string]any{"issues.json": &k.issues, "days.json": &k.days} {
		if b, err := os.ReadFile(filepath.Join(dir, f)); err == nil {
			if err := json.Unmarshal(b, v); err != nil {
				log.Printf("%s cannot be read, put aside: %v", f, err)
				os.Rename(filepath.Join(dir, f), filepath.Join(dir, f+".bad"))
			}
		}
	}
	// what the last day holds, ready again
	edge := now().Add(-24 * time.Hour)
	for _, d := range []string{k.dayOf(edge), k.dayOf(now())} {
		k.each(d, func(m Mark) {
			if m.T >= edge.UnixMilli() {
				k.hold(m)
			}
		})
	}
	return k, nil
}

func (k *Keep) dayOf(t time.Time) string { return t.In(k.zone).Format("2006-01-02") }
func (k *Keep) path(day string) string   { return filepath.Join(k.dir, "marks", day+".jsonl") }

func (k *Keep) each(day string, f func(Mark)) {
	h, err := os.Open(k.path(day))
	if err != nil {
		return
	}
	defer h.Close()
	in := bufio.NewScanner(h)
	in.Buffer(nil, 1<<20)
	for in.Scan() {
		var m Mark
		if json.Unmarshal(in.Bytes(), &m) == nil && m.At != "" { // a line cut in half by a power cut is let go
			f(m)
		}
	}
}

func (k *Keep) hold(m Mark) {
	if m.ID != "" {
		k.runs[m.ID] = append(k.runs[m.ID], k.off+len(k.last))
	}
	k.last = append(k.last, m)
}

// forget lets go of what is older than a day.
func (k *Keep) forget() {
	edge := k.now().Add(-24 * time.Hour).UnixMilli()
	n := 0
	for n < len(k.last) && (k.last[n].T < edge || len(k.last)-n > maxMemory) {
		n++
	}
	if n == 0 {
		return
	}
	k.off += n
	for _, m := range k.last[:n] {
		if at := k.runs[m.ID]; len(at) > 0 {
			i := 0
			for i < len(at) && at[i] < k.off {
				i++
			}
			if i == len(at) {
				delete(k.runs, m.ID)
			} else {
				k.runs[m.ID] = at[i:]
			}
		}
	}
	k.last = append([]Mark(nil), k.last[n:]...)
}

// Add takes a mark in: into the file of its day, into the last day, into the sums.
func (k *Keep) Add(m Mark) {
	k.mu.Lock()
	defer k.mu.Unlock()
	now := k.now()
	if d := now.UnixMilli() - m.T; d < -60_000 || d > int64((backTo+2*time.Hour)/time.Millisecond) {
		return
	}
	if m.Code == 404 && m.At == "door" && !m.Bad {
		k.missing(&m)
	}
	k.write(m)
	k.hold(m)
	k.sum(m)
	if m.Bad && !m.Bot {
		if m.ID == "" {
			k.blame(m, "")
		} else if _, ok := k.wait[m.ID]; !ok {
			k.wait[m.ID] = now.Add(settle).UnixMilli()
		}
	}
	k.dirty = true
}

// missing: one 404 is nothing, the same road 200 times in an hour is something that never stops asking.
func (k *Keep) missing(m *Mark) {
	h := m.T / 3_600_000
	c := k.many[m.Do]
	if c == nil || c[0] != h {
		c = &[2]int64{h, 0}
		k.many[m.Do] = c
	}
	if c[1]++; c[1] >= 200 {
		m.Bad, m.Why = true, "asked over and over"
	}
	if len(k.many) > 2000 {
		k.many = map[string]*[2]int64{}
	}
}

func (k *Keep) write(m Mark) {
	d := k.dayOf(time.UnixMilli(m.T))
	if d != k.day {
		k.close()
		f, err := os.OpenFile(k.path(d), os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600)
		if err != nil {
			k.full = true
			log.Printf("the file of the day: %v", err)
			return
		}
		st, _ := f.Stat()
		k.file, k.out, k.day, k.size = f, bufio.NewWriter(f), d, st.Size()
	}
	if k.size > maxDay && !m.Bad {
		return
	}
	b, _ := json.Marshal(m)
	n, err := k.out.Write(append(b, '\n'))
	k.size += int64(n)
	if err != nil {
		k.full = true
		k.close()
	}
}

func (k *Keep) close() {
	if k.file != nil {
		if err := k.out.Flush(); err != nil {
			k.full = true
		}
		k.file.Close()
	}
	k.file, k.out, k.day = nil, nil, ""
}

// counts says which marks are "a use of the house": every request at the door, and what only a browser or a job can tell.
func counts(m Mark) bool { return m.At == "door" || m.At == "me" && m.Do != "play" || m.At == "job" }

func (k *Keep) sum(m Mark) {
	t := time.UnixMilli(m.T).In(k.zone)
	d := k.days[k.dayOf(t)]
	if d == nil {
		d = &Day{At: map[string][2]int{}}
		k.days[k.dayOf(t)] = d
	}
	h := &d.Hours[t.Hour()]
	if m.Bot {
		if counts(m) {
			h.Bot++
		}
		return
	}
	if counts(m) {
		h.N++
		d.N++
	}
	if m.At == "me" && m.Do == "play" && !m.Bad && len(d.Wait) < 500 {
		d.Wait = append(d.Wait, m.Ms)
	}
	c := d.At[m.At]
	c[0]++
	d.At[m.At] = c
}

// blame puts a failure into the list: the deepest place that failed is the one to look at.
func (k *Keep) blame(m Mark, id string) {
	do := m.Do
	if m.On != "" && (m.At == "store" || m.At == "out" || m.Do == "nothing" || m.Do == "crash" || m.Do == "image") {
		do = m.On
		if m.At == "me" {
			do = m.Do + " " + m.On
		}
	}
	h := sha256.Sum256([]byte(m.At + "|" + do + "|" + kindOf(m)))
	key := hex.EncodeToString(h[:6])
	x := k.issues[key]
	if x == nil {
		x = &Issue{ID: key, At: m.At, Do: do, State: "open", First: m.T, Days: map[string]int{}}
		k.issues[key] = x
	}
	if x.State == "fixed" && m.T > x.Last {
		x.State, x.Again, x.First, x.N = "open", true, m.T, 0
	}
	x.N++
	if m.T >= x.Last {
		x.Last, x.Code, x.Why = m.T, m.Code, m.Why
	}
	t := time.UnixMilli(m.T).In(k.zone)
	x.Days[k.dayOf(t)]++
	if id != "" {
		x.Runs = append([]string{id}, x.Runs...)
		if len(x.Runs) > 3 {
			x.Runs = x.Runs[:3]
		}
	}
	if d := k.days[k.dayOf(t)]; d != nil {
		d.Bad++
		d.Hours[t.Hour()].Bad++
		c := d.At[m.At]
		c[1]++
		d.At[m.At] = c
	}
}

// kindOf: the same trouble in other words is one trouble.
func kindOf(m Mark) string {
	w := strings.ToLower(m.Why)
	for _, x := range []string{"slow", "too many", "asked over and over", "not signed in", "timeout", "deadline", "refused", "no such file", "does not exist", "no such host", "canceled", "eof", "reset", "quota"} {
		if strings.Contains(w, x) {
			return x
		}
	}
	if m.Do == "crash" && len(w) > 40 {
		return w[:40]
	}
	return ""
}

// Settle judges the taps whose marks had time to arrive.
func (k *Keep) Settle() {
	k.mu.Lock()
	defer k.mu.Unlock()
	now := k.now().UnixMilli()
	for id, at := range k.wait {
		if at > now {
			continue
		}
		delete(k.wait, id)
		worst := map[string]Mark{} // the request -> its deepest failure
		bot := false
		for _, i := range k.runs[id] {
			m := k.last[i-k.off]
			bot = bot || m.Bot
			if !m.Bad {
				continue
			}
			req := m.Do
			if m.On != "" && strings.HasPrefix(m.On, "/") == false && strings.Contains(m.On, " /") {
				req = m.On
			}
			if m.Do == "play" || strings.HasSuffix(m.Do, " /stream/{id}") {
				req = "song"
			}
			if w, ok := worst[req]; !ok || deep[m.At] > deep[w.At] || deep[m.At] == deep[w.At] && m.T >= w.T {
				worst[req] = m
			}
		}
		if bot {
			continue
		}
		for _, m := range worst {
			k.blame(m, id)
		}
	}
	k.forget()
}

// Tidy writes what is held in memory, drops old days and keeps the whole under its cap. Every few seconds.
func (k *Keep) Tidy() {
	k.mu.Lock()
	defer k.mu.Unlock()
	if !k.dirty {
		return
	}
	k.dirty = false
	k.full = false
	if k.out != nil {
		if err := k.out.Flush(); err != nil {
			k.full = true
			k.close()
		}
	}
	now := k.now()
	year := k.dayOf(now.AddDate(-1, 0, 0))
	for d := range k.days {
		if d < year {
			delete(k.days, d)
		}
	}
	old := k.dayOf(now.AddDate(0, 0, -keepDays))
	for id, x := range k.issues {
		for d := range x.Days {
			if d < old {
				delete(x.Days, d)
			}
		}
		// a week without it closes it; after the days of its marks nothing is left to show
		if x.State == "open" && now.UnixMilli()-x.Last > 7*86_400_000 {
			x.State = "fixed"
		}
		if x.State != "skip" && now.UnixMilli()-x.Last > (keepDays+30)*86_400_000 {
			delete(k.issues, id)
		}
	}
	for f, v := range map[string]any{"issues.json": k.issues, "days.json": k.days} {
		b, _ := json.Marshal(v)
		if err := writeFile(filepath.Join(k.dir, f), b); err != nil {
			k.full = true
			log.Printf("%s: %v", f, err)
		}
	}
	l, _ := filepath.Glob(filepath.Join(k.dir, "marks", "20??-??-??.jsonl"))
	sort.Strings(l)
	var all int64
	for _, p := range l {
		if st, err := os.Stat(p); err == nil {
			all += st.Size()
		}
	}
	for _, p := range l {
		st, err := os.Stat(p)
		if d := strings.TrimSuffix(filepath.Base(p), ".jsonl"); err == nil && d != k.day && (d < old || all > maxAll) {
			if os.Remove(p) == nil {
				all -= st.Size()
			}
		}
	}
}

// Run gives the marks of one tap, in order.
func (k *Keep) Run(id string, day string) []Mark {
	k.mu.Lock()
	var l []Mark
	for _, i := range k.runs[id] {
		l = append(l, k.last[i-k.off])
	}
	if k.out != nil {
		k.out.Flush()
	}
	k.mu.Unlock()
	if len(l) == 0 && day != "" {
		k.each(day, func(m Mark) {
			if m.ID == id && len(l) < 500 {
				l = append(l, m)
			}
		})
	}
	sort.SliceStable(l, func(a, b int) bool { return l[a].T < l[b].T || l[a].T == l[b].T && deep[l[a].At] < deep[l[b].At] })
	return l
}

func (k *Keep) Mark(id, state string) bool {
	k.mu.Lock()
	defer k.mu.Unlock()
	x := k.issues[id]
	if x == nil || state != "open" && state != "fixed" && state != "skip" {
		return false
	}
	x.State = state
	if state != "open" {
		x.Again = false
	}
	k.dirty = true
	return true
}
