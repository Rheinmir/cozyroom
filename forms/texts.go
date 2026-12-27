package main

import (
	"errors"
	"net/http"
	"os"
	"strings"
	"time"
)

// Texts: a page of the house whose words the owner may write anew, in place. Everyone reads them, the owner password changes them.
// root/data/texts/<name>.json holds the newest and the ones before it; no file = the page shows its own words. The daily copy holds it like the rest.
type Text struct {
	Text string `json:"text"`
	At   string `json:"at"` // when it was written; a change must say which one it was made from
}

const (
	maxWords = 40 << 10
	oldTexts = 20
)

var textNames = map[string]bool{"diagram-rules": true}

func (s *Store) texts(name string) ([]Text, error) {
	l := []Text{}
	if err := readJSON(s.data("texts", name+".json"), &l); err != nil && !errors.Is(err, os.ErrNotExist) {
		return nil, err // what cannot be read is never written over
	}
	return l, nil
}

// Text gives the newest; empty means the words of the page itself.
func (s *Store) Text(name string) (Text, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	l, err := s.texts(name)
	if err != nil || len(l) == 0 {
		return Text{}, err
	}
	return l[0], nil
}

// SaveText puts a new one on top. Empty words lead back to those of the page; the old ones are kept all the same.
func (s *Store) SaveText(name, words, from string, now time.Time) (Text, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	l, err := s.texts(name)
	if err != nil {
		return Text{}, err
	}
	if len(l) > 0 && l[0].At != from || len(l) == 0 && from != "" {
		return Text{}, errRev
	}
	n := Text{Text: words, At: now.UTC().Format(time.RFC3339Nano)}
	l = append([]Text{n}, l...)
	return n, putJSON(s.data("texts", name+".json"), l[:min(len(l), oldTexts)])
}

func (s *server) textRoutes(mine func(string, func(http.ResponseWriter, *http.Request)), visitor func(string, *limiter, func(http.ResponseWriter, *http.Request))) {
	visitor("GET /api/forms/texts/{name}", s.read, func(w http.ResponseWriter, r *http.Request) {
		if !textNames[r.PathValue("name")] {
			no(w, 404, "gone")
		} else if t, err := s.store.Text(r.PathValue("name")); err != nil {
			fail(w, err)
		} else {
			say(w, 200, t)
		}
	})
	mine("PUT /api/forms/texts/{name}", func(w http.ResponseWriter, r *http.Request) {
		var in Text
		if !textNames[r.PathValue("name")] {
			no(w, 404, "gone")
			return
		}
		if !body(w, r, &in) {
			return
		}
		if in.Text = strings.TrimSpace(in.Text); len(in.Text) > maxWords {
			no(w, 413, "big")
		} else if t, err := s.store.SaveText(r.PathValue("name"), in.Text, in.At, time.Now()); err != nil {
			fail(w, err)
		} else {
			say(w, 200, t)
		}
	})
}
