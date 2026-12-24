// Package main: the forms service of cozyroom. It keeps forms, answers and files in one folder of the home
// machine and prints a form with Chromium. It never touches the music backend or its database.
package main

import (
	"encoding/json"
	"math"
	"net/mail"
	"net/url"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"
)

// Item is one question or one layout block. The editor's three views and the answer page read the same list.
type Item struct {
	ID      string   `json:"id"`
	Type    string   `json:"type"`
	Title   string   `json:"title"`
	Help    string   `json:"help,omitempty"`
	Need    bool     `json:"need,omitempty"`
	Opts    []string `json:"opts,omitempty"`
	Other   bool     `json:"other,omitempty"`
	Rows    []string `json:"rows,omitempty"`
	Cols    []string `json:"cols,omitempty"`
	Kinds   []string `json:"kinds,omitempty"` // table: text | number | date, one per column
	Max     int      `json:"max,omitempty"`   // scale: top step; table: rows shown at first
	Lo      string   `json:"lo,omitempty"`
	Hi      string   `json:"hi,omitempty"`
	Min     *float64 `json:"min,omitempty"`  // number: smallest; text: fewest characters; many: fewest choices
	MaxV    *float64 `json:"maxv,omitempty"` // number: largest; text: most characters; many: most choices
	Image   string   `json:"image,omitempty"`
	ImageOf string   `json:"alt,omitempty"`
}

type Form struct {
	ID      string    `json:"id"`
	Code    string    `json:"code"`
	Title   string    `json:"title"`
	Desc    string    `json:"desc"`
	Look    string    `json:"look"`
	Lang    string    `json:"lang"`
	Way     string    `json:"way"` // how it is answered: paper (one sheet), parts, steps (one question at a time)
	Open    bool      `json:"open"`
	Until   string    `json:"until,omitempty"` // last day it takes answers, YYYY-MM-DD, house time
	Items   []Item    `json:"items"`
	Rev     int       `json:"rev"`
	Created time.Time `json:"created"`
	Updated time.Time `json:"updated"`
}

type Answer struct {
	ID   string                     `json:"id"`
	At   time.Time                  `json:"at"`
	Vals map[string]json.RawMessage `json:"vals"`
}

// FileRef is what an answer holds for a file or a signature.
type FileRef struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Size int64  `json:"size"`
}

var layout = map[string]bool{"section": true, "text": true, "image": true, "break": true}
var asks = map[string]bool{"short": true, "long": true, "email": true, "phone": true, "number": true, "link": true, "one": true, "many": true, "drop": true, "yesno": true, "grid1": true, "gridn": true, "scale": true, "stars": true, "date": true, "time": true, "datetime": true, "file": true, "sign": true, "table": true}

const (
	maxItems, maxOpts, maxText, maxLong = 200, 100, 500, 10000
	maxCells                            = 2000
)

var (
	idRe    = regexp.MustCompile(`^[A-Za-z0-9_-]{1,40}$`)
	lookRe  = regexp.MustCompile(`^[a-z0-9-]{1,40}$`)
	phoneRe = regexp.MustCompile(`^\+?[0-9][0-9 .()-]{6,18}$`)
)

func long(s string, n int) bool { return utf8.RuneCountInString(s) > n || strings.ContainsRune(s, 0) }

// checkForm says what is wrong with a form sent by the editor; "" when it can be saved. A half-written form is fine.
func checkForm(f *Form) string {
	if long(f.Title, maxText) || long(f.Desc, maxLong) || !lookRe.MatchString(f.Look) || (f.Lang != "vi" && f.Lang != "en") || (f.Way != "paper" && f.Way != "parts" && f.Way != "steps") {
		return "head"
	}
	if f.Until != "" {
		if _, err := time.Parse("2006-01-02", f.Until); err != nil {
			return "until"
		}
	}
	if len(f.Items) > maxItems {
		return "items"
	}
	seen := map[string]bool{}
	for _, x := range f.Items {
		if !idRe.MatchString(x.ID) || seen[x.ID] || (!asks[x.Type] && !layout[x.Type]) {
			return "item " + x.ID
		}
		seen[x.ID] = true
		if long(x.Title, maxLong) || long(x.Help, maxLong) || long(x.Lo, maxText) || long(x.Hi, maxText) || long(x.ImageOf, maxText) || (x.Image != "" && !idRe.MatchString(x.Image)) {
			return "text " + x.ID
		}
		for _, l := range [][]string{x.Opts, x.Rows, x.Cols, x.Kinds} {
			if len(l) > maxOpts {
				return "list " + x.ID
			}
			for _, s := range l {
				if long(s, maxText) {
					return "list " + x.ID
				}
			}
		}
		if x.Max < 0 || x.Max > 100 {
			return "max " + x.ID
		}
	}
	return ""
}

func has(l []string, s string) bool {
	for _, v := range l {
		if v == s {
			return true
		}
	}
	return false
}

// checkAnswers re-checks everything the page already checked: a page can be bypassed. It returns the cleaned answers and,
// per question, one word saying what is wrong (the page turns the word into a sentence).
func checkAnswers(f *Form, in map[string]json.RawMessage, file func(id string) (FileRef, bool)) (map[string]json.RawMessage, map[string]string) {
	out, bad := map[string]json.RawMessage{}, map[string]string{}
	for i := range f.Items {
		x := &f.Items[i]
		if layout[x.Type] {
			continue
		}
		v, why := checkOne(x, in[x.ID], in[x.ID+".other"], file)
		if why != "" {
			bad[x.ID] = why
			continue
		}
		for k, val := range v {
			b, _ := json.Marshal(val)
			out[k] = b
		}
	}
	return out, bad
}

func checkOne(x *Item, raw, rawOther json.RawMessage, file func(string) (FileRef, bool)) (map[string]any, string) {
	empty := func() (map[string]any, string) {
		if x.Need {
			return nil, "need"
		}
		return nil, ""
	}
	set := func(v any) (map[string]any, string) { return map[string]any{x.ID: v}, "" }
	size := func(n float64) string {
		if x.Min != nil && n < *x.Min {
			return "low"
		}
		if x.MaxV != nil && n > *x.MaxV {
			return "high"
		}
		return ""
	}
	if len(raw) == 0 || string(raw) == "null" {
		if x.Type != "one" && x.Type != "many" {
			return empty()
		}
		raw = json.RawMessage("[]")
	}
	switch x.Type {
	case "short", "long", "email", "phone", "link", "drop", "yesno", "date", "time", "datetime":
		var s string
		if json.Unmarshal(raw, &s) != nil {
			return nil, "form"
		}
		if s = strings.TrimSpace(s); s == "" {
			return empty()
		}
		if most := map[bool]int{true: maxLong, false: maxText}[x.Type == "long"]; long(s, most) {
			return nil, "high"
		}
		ok := true
		switch x.Type {
		case "short", "long":
			if why := size(float64(utf8.RuneCountInString(s))); why != "" {
				return nil, why
			}
		case "email":
			a, err := mail.ParseAddress(s)
			ok = err == nil && a.Address == s && strings.Contains(s[strings.LastIndex(s, "@"):], ".")
		case "phone":
			ok = phoneRe.MatchString(s)
		case "link":
			u, err := url.Parse(s)
			ok = err == nil && (u.Scheme == "http" || u.Scheme == "https") && strings.Contains(u.Host, ".")
		case "drop":
			ok = has(x.Opts, s)
		case "yesno":
			ok = s == "yes" || s == "no"
		case "date":
			_, err := time.Parse("2006-01-02", s)
			ok = err == nil
		case "time":
			_, err := time.Parse("15:04", s)
			ok = err == nil
		case "datetime":
			_, err := time.Parse("2006-01-02T15:04", s)
			ok = err == nil
		}
		if !ok {
			return nil, "form"
		}
		return set(s)
	case "number", "scale", "stars":
		var n float64
		if json.Unmarshal(raw, &n) != nil || math.IsInf(n, 0) || math.IsNaN(n) {
			return nil, "form"
		}
		if x.Type == "number" {
			if why := size(n); why != "" {
				return nil, why
			}
			return set(n)
		}
		top := 5
		if x.Type == "scale" {
			top = x.Max
		}
		if n != math.Trunc(n) || n < 1 || int(n) > top {
			return nil, "form"
		}
		return set(n)
	case "one", "many":
		var l []string
		var other string
		if json.Unmarshal(raw, &l) != nil || (len(rawOther) > 0 && json.Unmarshal(rawOther, &other) != nil) {
			return nil, "form"
		}
		if other = strings.TrimSpace(other); (other != "" && !x.Other) || long(other, maxText) {
			return nil, "form"
		}
		seen := map[string]bool{}
		for _, s := range l {
			if !has(x.Opts, s) || seen[s] {
				return nil, "form"
			}
			seen[s] = true
		}
		n := len(l)
		if other != "" {
			n++
		}
		if n == 0 {
			return empty()
		}
		if x.Type == "one" && n > 1 {
			return nil, "form"
		}
		if x.Type == "many" {
			if why := size(float64(n)); why != "" {
				return nil, map[string]string{"low": "few", "high": "many"}[why]
			}
		}
		v := map[string]any{x.ID: l}
		if other != "" {
			v[x.ID+".other"] = other
		}
		return v, ""
	case "grid1":
		var l []string
		if json.Unmarshal(raw, &l) != nil || len(l) > len(x.Rows) {
			return nil, "form"
		}
		n := 0
		for _, s := range l {
			if s != "" {
				if !has(x.Cols, s) {
					return nil, "form"
				}
				n++
			}
		}
		if n == 0 {
			return empty()
		}
		if x.Need && n < len(x.Rows) {
			return nil, "rows"
		}
		return set(l)
	case "gridn":
		var l [][]string
		if json.Unmarshal(raw, &l) != nil || len(l) > len(x.Rows) {
			return nil, "form"
		}
		n := 0
		for i := range l {
			if len(l[i]) > len(x.Cols) {
				return nil, "form"
			}
			for _, s := range l[i] {
				if !has(x.Cols, s) {
					return nil, "form"
				}
			}
			if len(l[i]) > 0 {
				n++
			}
		}
		if n == 0 {
			return empty()
		}
		if x.Need && n < len(x.Rows) {
			return nil, "rows"
		}
		return set(l)
	case "table":
		var l [][]string
		if json.Unmarshal(raw, &l) != nil || len(l)*len(x.Cols) > maxCells {
			return nil, "form"
		}
		keep := [][]string{}
		for _, row := range l {
			if len(row) > len(x.Cols) {
				return nil, "form"
			}
			full := false
			for c, s := range row {
				s = strings.TrimSpace(s)
				row[c] = s
				if long(s, maxText) {
					return nil, "high"
				}
				if s == "" {
					continue
				}
				full = true
				kind := ""
				if c < len(x.Kinds) {
					kind = x.Kinds[c]
				}
				if kind == "date" {
					if _, err := time.Parse("2006-01-02", s); err != nil {
						return nil, "cell"
					}
				}
				if kind == "number" {
					if json.Unmarshal([]byte(s), new(float64)) != nil {
						return nil, "cell"
					}
				}
			}
			if full {
				keep = append(keep, row)
			}
		}
		if len(keep) == 0 {
			return empty()
		}
		return set(keep)
	case "file", "sign":
		var l []FileRef
		if json.Unmarshal(raw, &l) != nil || len(l) > 5 || (x.Type == "sign" && len(l) > 1) {
			return nil, "form"
		}
		for i := range l {
			ref, ok := file(l[i].ID) // name and size come from the store, not from the sender
			if !ok {
				return nil, "file"
			}
			l[i] = ref
		}
		if len(l) == 0 {
			return empty()
		}
		return set(l)
	}
	return nil, "form"
}

// taking says whether a form accepts answers now: "" yes, else "closed" or "over".
func (f *Form) taking(now time.Time) string {
	if !f.Open {
		return "closed"
	}
	if f.Until != "" && now.In(house).Format("2006-01-02") > f.Until {
		return "over"
	}
	return ""
}

var house = time.FixedZone("ICT", 7*3600)
