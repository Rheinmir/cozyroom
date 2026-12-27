package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"log"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"
	"unicode"
)

// What one device heard while its owner had the watch switched on (frontend/src/trace/listen.ts): a file for each time of
// listening, one line for each letter. Only devices on which the owner opened the tab can write here.

const (
	maxHeard    = 40      // times of listening that are kept; the oldest goes first
	maxHeardOne = 2 << 20 // bytes of one
)

type letterIn struct {
	ID    string       `json:"id"`
	Dev   string       `json:"dev"`
	Look  string       `json:"look,omitempty"`
	Ago   int64        `json:"ago"` // ms since the watch began, by the clock of the device
	Rows  [][6]float64 `json:"rows"`
	Notes []note       `json:"notes"`
}

type note struct {
	S   float64 `json:"s"`
	Do  string  `json:"do"`
	On  string  `json:"on,omitempty"`
	N   float64 `json:"n,omitempty"`
	Say string  `json:"say,omitempty"`
}

// Heard is one time of listening in a line.
type Heard struct {
	ID    string `json:"id"`
	T     int64  `json:"t"`
	Secs  int    `json:"secs"` // seconds a song was on
	Cuts  int    `json:"cuts"`
	Lost  int64  `json:"lost"` // ms without sound, all cuts together
	Songs int    `json:"songs"`
	Kind  string `json:"kind,omitempty"`
	Dev   string `json:"dev,omitempty"`
	size  int64
}

type Listen struct {
	mu  sync.Mutex
	dir string
	all map[string]*Heard
}

var (
	reHeard = regexp.MustCompile(`^[0-9a-f]{16}$`)
	reSong  = regexp.MustCompile(`^([0-9a-f]{8,16}|yt)$`)
	reLook  = regexp.MustCompile(`^[\w-]{0,40}$`)
	noteDo  = map[string]bool{"song": true, "press": true, "sound": true, "wait": true, "stall": true, "pause": true, "end": true, "seek": true, "load": true, "ahead": true, "error": true, "cut": true, "away": true, "back": true}
	cutOn   = map[string]bool{"net": true, "busy": true, "song": true, "other": true, "start": true}
)

type heardLine struct {
	T int64  `json:"t"` // when the watch began
	K string `json:"kind,omitempty"`
	letterIn
}

func openListen(dir string) *Listen {
	l := &Listen{dir: filepath.Join(dir, "listen"), all: map[string]*Heard{}}
	if err := os.MkdirAll(l.dir, 0o700); err != nil {
		log.Printf("listen: %v", err)
	}
	names, _ := filepath.Glob(filepath.Join(l.dir, "*.jsonl"))
	for _, p := range names {
		id := strings.TrimSuffix(filepath.Base(p), ".jsonl")
		if reHeard.MatchString(id) {
			l.each(id, func(x heardLine, size int) { l.count(x, int64(size)) })
		}
	}
	return l
}

func (l *Listen) path(id string) string { return filepath.Join(l.dir, id+".jsonl") }

func (l *Listen) each(id string, f func(heardLine, int)) {
	b, err := os.ReadFile(l.path(id))
	if err != nil {
		return
	}
	in := bufio.NewScanner(bytes.NewReader(b))
	in.Buffer(nil, 1<<20)
	for in.Scan() {
		var x heardLine
		if json.Unmarshal(in.Bytes(), &x) == nil && x.ID == id {
			f(x, len(in.Bytes())+1)
		}
	}
}

func (l *Listen) count(x heardLine, size int64) {
	h := l.all[x.ID]
	if h == nil {
		h = &Heard{ID: x.ID, T: x.T, Kind: x.K, Dev: x.Dev}
		l.all[x.ID] = h
	}
	h.size += size
	h.Secs += len(x.Rows)
	for _, n := range x.Notes {
		switch n.Do {
		case "cut":
			h.Cuts++
			h.Lost += int64(n.N)
		case "song":
			h.Songs++
		}
	}
}

// fit lets through only what a player can say.
func (x *letterIn) fit() bool {
	if !reHeard.MatchString(x.ID) || x.Ago < 0 || x.Ago > 6*3_600_000 || len(x.Rows) > 200 || len(x.Notes) > 100 || !reLook.MatchString(x.Look) {
		return false
	}
	if !reDev.MatchString(x.Dev) {
		x.Dev = ""
	}
	top := float64(x.Ago)/1000 + 5
	for _, r := range x.Rows {
		if r[0] < 0 || r[0] > top || r[5] < -1 || r[5] > 100 {
			return false
		}
	}
	keep := x.Notes[:0]
	for _, n := range x.Notes {
		if !noteDo[n.Do] || n.S < 0 || n.S > top || n.N < 0 || n.N > 3_600_000 {
			continue
		}
		if n.Do == "song" && !reSong.MatchString(n.On) || n.Do == "cut" && !cutOn[n.On] {
			continue
		}
		if n.Do != "song" {
			n.Say = ""
			if n.Do != "cut" {
				n.On = ""
			}
		}
		n.Say = strings.Map(func(r rune) rune {
			if unicode.IsControl(r) {
				return -1
			}
			return r
		}, n.Say)
		if r := []rune(n.Say); len(r) > 80 {
			n.Say = string(r[:80])
		}
		keep = append(keep, n)
	}
	x.Notes = keep
	return true
}

func (l *Listen) Add(x letterIn, kind string, now time.Time) bool {
	if !x.fit() {
		return false
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	line := heardLine{T: now.UnixMilli() - x.Ago, K: kind, letterIn: x}
	h := l.all[x.ID]
	if h != nil {
		line.T = h.T // the first letter says when it began; the way of the later ones may take longer
		if h.size > maxHeardOne {
			return true
		}
	}
	b, _ := json.Marshal(line)
	f, err := os.OpenFile(l.path(x.ID), os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600)
	if err != nil {
		log.Printf("listen: %v", err)
		return false
	}
	_, err = f.Write(append(b, '\n'))
	f.Close()
	if err != nil {
		log.Printf("listen: %v", err)
		return false
	}
	l.count(line, int64(len(b)+1))
	l.tidy(now)
	return true
}

func (l *Listen) tidy(now time.Time) {
	old := now.AddDate(0, 0, -keepDays).UnixMilli()
	for i, h := range l.list() {
		if i >= maxHeard || h.T < old {
			os.Remove(l.path(h.ID))
			delete(l.all, h.ID)
		}
	}
}

func (l *Listen) list() []Heard {
	out := []Heard{}
	for _, h := range l.all {
		out = append(out, *h)
	}
	sort.Slice(out, func(a, b int) bool { return out[a].T > out[b].T || out[a].T == out[b].T && out[a].ID < out[b].ID })
	return out
}

func (l *Listen) List() []Heard {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.list()
}

// One gives the whole of one time of listening, its letters put together.
func (l *Listen) One(id string) (map[string]any, bool) {
	l.mu.Lock()
	defer l.mu.Unlock()
	h := l.all[id]
	if h == nil {
		return nil, false
	}
	rows, notes, look := [][6]float64{}, []note{}, ""
	l.each(id, func(x heardLine, _ int) {
		rows = append(rows, x.Rows...)
		notes = append(notes, x.Notes...)
		look = x.Look
	})
	sort.SliceStable(rows, func(a, b int) bool { return rows[a][0] < rows[b][0] })
	sort.SliceStable(notes, func(a, b int) bool { return notes[a].S < notes[b].S })
	return map[string]any{"heard": *h, "look": look, "rows": rows, "notes": notes}, true
}
