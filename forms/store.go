package main

import (
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

// Store: root/data/<form id>/{form.json, answers/<id>.json, files/<id>, files/<id>.json, images/<id>}.
// A file is never changed in place, only written beside and renamed over. That makes a daily copy of hard links
// (root/backup/<day>) a true picture of that day and costs almost no space.
type Store struct {
	root string
	mu   sync.RWMutex
	code map[string]string // public code -> form id
	used int64             // bytes of attached files
}

var errGone = errors.New("gone")
var errRev = errors.New("rev")
var errFull = errors.New("full")

const (
	maxAnswers = 5000
	maxForms   = 500
	keepCopies = 14
)

var maxBytes int64 = 2 << 30 // all attached files together

func newID(n int) string {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		panic(err)
	}
	return base64.RawURLEncoding.EncodeToString(b)
}

func openStore(root string) (*Store, error) {
	s := &Store{root: root, code: map[string]string{}}
	if err := os.MkdirAll(s.data(), 0o700); err != nil {
		return nil, err
	}
	return s, s.load()
}

func (s *Store) data(p ...string) string {
	return filepath.Join(append([]string{s.root, "data"}, p...)...)
}

func (s *Store) load() error {
	dirs, err := os.ReadDir(s.data())
	if err != nil {
		return err
	}
	code, used := map[string]string{}, int64(0)
	for _, d := range dirs {
		var f Form
		if !d.IsDir() || readJSON(s.data(d.Name(), "form.json"), &f) != nil {
			continue
		}
		code[f.Code] = f.ID
		files, _ := os.ReadDir(s.data(d.Name(), "files"))
		for _, e := range files {
			if i, err := e.Info(); err == nil && !strings.HasSuffix(e.Name(), ".json") {
				used += i.Size()
			}
		}
	}
	s.code, s.used = code, used
	return nil
}

func readJSON(p string, v any) error {
	b, err := os.ReadFile(p)
	if err != nil {
		return err
	}
	return json.Unmarshal(b, v)
}

// put writes beside the target and renames: a stop in the middle leaves the old file whole.
func put(p string, r io.Reader) (n int64, err error) {
	if err = os.MkdirAll(filepath.Dir(p), 0o700); err != nil {
		return 0, err
	}
	t, err := os.CreateTemp(filepath.Dir(p), ".new-*")
	if err != nil {
		return 0, err
	}
	defer os.Remove(t.Name())
	if n, err = io.Copy(t, r); err == nil {
		err = t.Sync()
	}
	if e := t.Close(); err == nil {
		err = e
	}
	if err == nil {
		err = os.Rename(t.Name(), p)
	}
	return n, err
}

func putJSON(p string, v any) error {
	b, err := json.Marshal(v)
	if err != nil {
		return err
	}
	_, err = put(p, strings.NewReader(string(b)))
	return err
}

func (s *Store) form(id string) (*Form, error) {
	var f Form
	if !idRe.MatchString(id) || readJSON(s.data(id, "form.json"), &f) != nil {
		return nil, errGone
	}
	return &f, nil
}

func (s *Store) Form(id string) (*Form, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.form(id)
}

func (s *Store) ByCode(code string) (*Form, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	id, ok := s.code[code]
	if !ok {
		return nil, errGone
	}
	return s.form(id)
}

func (s *Store) count(id string) int {
	l, _ := os.ReadDir(s.data(id, "answers"))
	n := 0
	for _, e := range l {
		if strings.HasSuffix(e.Name(), ".json") && e.Name()[0] != '.' {
			n++
		}
	}
	return n
}

type Row struct {
	Form
	Count int `json:"answers"`
}

func (s *Store) List() []Row {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := []Row{}
	for _, id := range s.code {
		if f, err := s.form(id); err == nil {
			out = append(out, Row{*f, s.count(id)})
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Updated.After(out[j].Updated) })
	return out
}

func (s *Store) Create(f *Form) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.code) >= maxForms {
		return errFull
	}
	f.ID, f.Code, f.Rev, f.Created = newID(9), newID(16), 1, time.Now().UTC()
	f.Updated = f.Created
	if err := putJSON(s.data(f.ID, "form.json"), f); err != nil {
		return err
	}
	s.code[f.Code] = f.ID
	return nil
}

// Save keeps id, code and creation day from the stored form. A page that edits an older version gets errRev.
func (s *Store) Save(id string, f *Form) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	old, err := s.form(id)
	if err != nil {
		return err
	}
	if f.Rev != old.Rev {
		return errRev
	}
	f.ID, f.Code, f.Created, f.Rev, f.Updated = old.ID, old.Code, old.Created, old.Rev+1, time.Now().UTC()
	return putJSON(s.data(id, "form.json"), f)
}

func (s *Store) Delete(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	f, err := s.form(id)
	if err != nil {
		return err
	}
	if err := os.RemoveAll(s.data(id)); err != nil {
		return err
	}
	delete(s.code, f.Code)
	return s.load()
}

func (s *Store) Answers(id string) ([]Answer, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	if _, err := s.form(id); err != nil {
		return nil, err
	}
	l, _ := filepath.Glob(s.data(id, "answers", "*.json"))
	out := []Answer{}
	for _, p := range l {
		var a Answer
		if readJSON(p, &a) == nil {
			out = append(out, a)
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].At.After(out[j].At) })
	return out, nil
}

func (s *Store) AddAnswer(id string, a *Answer) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.count(id) >= maxAnswers {
		return errFull
	}
	a.ID, a.At = newID(9), time.Now().UTC()
	return putJSON(s.data(id, "answers", a.ID+".json"), a)
}

// refs: the ids of the files an answer holds.
func refs(a *Answer) (ids []string) {
	for _, v := range a.Vals {
		var l []FileRef
		if json.Unmarshal(v, &l) == nil {
			for _, r := range l {
				if r.ID != "" {
					ids = append(ids, r.ID)
				}
			}
		}
	}
	return
}

func (s *Store) DropAnswer(id, aid string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	var a Answer
	if !idRe.MatchString(id) || !idRe.MatchString(aid) || readJSON(s.data(id, "answers", aid+".json"), &a) != nil {
		return errGone
	}
	for _, fid := range refs(&a) {
		s.dropFile(id, fid)
	}
	return os.Remove(s.data(id, "answers", aid+".json"))
}

func (s *Store) dropFile(id, fid string) {
	p := s.data(id, "files", fid)
	if i, err := os.Stat(p); err == nil && os.Remove(p) == nil {
		s.used -= i.Size()
	}
	os.Remove(p + ".json")
}

func (s *Store) AddFile(id, name string, r io.Reader) (FileRef, error) {
	s.mu.Lock()
	full := s.used+maxFile > maxBytes
	s.mu.Unlock()
	if full {
		return FileRef{}, errFull
	}
	ref := FileRef{ID: newID(12), Name: name}
	n, err := put(s.data(id, "files", ref.ID), r) // outside the lock: a slow phone must not hold everyone up
	if err != nil {
		return ref, err
	}
	ref.Size = n
	s.mu.Lock()
	defer s.mu.Unlock()
	s.used += n
	return ref, putJSON(s.data(id, "files", ref.ID+".json"), ref)
}

func (s *Store) File(id, fid string) (FileRef, bool) {
	var r FileRef
	return r, idRe.MatchString(id) && idRe.MatchString(fid) && readJSON(s.data(id, "files", fid+".json"), &r) == nil
}

// Sweep removes files that were uploaded and never sent with an answer within six hours.
func (s *Store) Sweep(now time.Time) {
	for _, row := range s.List() {
		used := map[string]bool{}
		l, _ := s.Answers(row.ID)
		for i := range l {
			for _, id := range refs(&l[i]) {
				used[id] = true
			}
		}
		files, _ := os.ReadDir(s.data(row.ID, "files"))
		for _, e := range files {
			id := strings.TrimSuffix(e.Name(), ".json")
			if i, err := e.Info(); err == nil && !used[id] && now.Sub(i.ModTime()) > 6*time.Hour {
				s.mu.Lock()
				s.dropFile(row.ID, id)
				s.mu.Unlock()
			}
		}
	}
}

func linkTree(from, to string) error {
	return filepath.WalkDir(from, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		rel, _ := filepath.Rel(from, p)
		if d.IsDir() {
			return os.MkdirAll(filepath.Join(to, rel), 0o700)
		}
		if strings.HasPrefix(d.Name(), ".new-") {
			return nil
		}
		return os.Link(p, filepath.Join(to, rel))
	})
}

// Backup makes the copy of the day and keeps the newest 14.
func (s *Store) Backup(now time.Time) error {
	day := now.In(house).Format("2006-01-02")
	dir := filepath.Join(s.root, "backup")
	if _, err := os.Stat(filepath.Join(dir, day)); err == nil {
		return nil
	}
	s.mu.RLock()
	defer s.mu.RUnlock()
	tmp := filepath.Join(dir, ".new-"+day)
	os.RemoveAll(tmp)
	if err := linkTree(s.data(), tmp); err != nil {
		return err
	}
	if err := os.Rename(tmp, filepath.Join(dir, day)); err != nil {
		return err
	}
	l, err := filepath.Glob(filepath.Join(dir, "20??-??-??"))
	if err != nil {
		return err
	}
	sort.Strings(l)
	for len(l) > keepCopies {
		if err := os.RemoveAll(l[0]); err != nil {
			return err
		}
		l = l[1:]
	}
	return nil
}

// Restore puts the copy of a day back. What was there stays beside it as data-before-<time>.
func (s *Store) Restore(day string, now time.Time) error {
	if _, err := time.Parse("2006-01-02", day); err != nil {
		return err
	}
	src := filepath.Join(s.root, "backup", day)
	if _, err := os.Stat(src); err != nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	next := filepath.Join(s.root, ".restore")
	os.RemoveAll(next)
	if err := linkTree(src, next); err != nil {
		return err
	}
	if err := os.Rename(s.data(), filepath.Join(s.root, "data-before-"+now.UTC().Format("20060102-150405"))); err != nil {
		return err
	}
	if err := os.Rename(next, s.data()); err != nil {
		return err
	}
	return s.load()
}
