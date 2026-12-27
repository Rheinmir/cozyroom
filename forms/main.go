package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"syscall"
	"time"
)

type server struct {
	store                     *Store
	owner                     *lock
	print                     *printer
	read, send, upload, paper *limiter
	look                      *http.Client
}

func newServer(s *Store, password string, p *printer) *server {
	return &server{store: s, print: p,
		owner:  &lock{password: password, delay: 500 * time.Millisecond, wrong: newLimiter(10, 60, time.Minute)},
		read:   newLimiter(120, 3000, time.Minute),
		send:   newLimiter(30, 1000, 10*time.Minute), // a family or an office can share one address
		upload: newLimiter(40, 200, 10*time.Minute),
		paper:  newLimiter(6, 30, time.Minute),
		look:   newLooker(outside),
	}
}

// The id a request has had since the page (nginx.conf): the trace service (trace/) finds the reason of a failure by it.
const traceHeader = "X-Trace"

var reParent = regexp.MustCompile(`^00-([0-9a-f]{32})-`)

func traced(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if p := reParent.FindStringSubmatch(r.Header.Get("traceparent")); p != nil {
			w.Header().Set(traceHeader, "trace="+p[1]+" ")
		}
		h.ServeHTTP(w, r)
	})
}

func say(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}

func no(w http.ResponseWriter, code int, why string) { say(w, code, map[string]string{"error": why}) }

func fail(w http.ResponseWriter, err error) {
	var big *http.MaxBytesError
	switch {
	case errors.Is(err, errGone):
		no(w, 404, "gone")
	case errors.Is(err, errRev):
		no(w, 409, "rev")
	case errors.Is(err, errFull), errors.Is(err, syscall.ENOSPC):
		no(w, 507, "full")
	case errors.Is(err, errBusy):
		no(w, 503, "busy")
	case errors.As(err, &big):
		no(w, 413, "big")
	default:
		log.Printf("error: %s%v", w.Header().Get(traceHeader), err)
		no(w, 500, "error")
	}
}

func body(w http.ResponseWriter, r *http.Request, v any) bool {
	err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 2<<20)).Decode(v)
	var big *http.MaxBytesError
	if errors.As(err, &big) {
		no(w, 413, "big")
	} else if err != nil {
		no(w, 400, "json")
	}
	return err == nil
}

// open is what a visitor may know about a form: not its id, not how many answered.
type openForm struct {
	Code  string `json:"code"`
	Title string `json:"title"`
	Desc  string `json:"desc"`
	Look  string `json:"look"`
	Lang  string `json:"lang"`
	Way   string `json:"way"`
	Rev   int    `json:"rev"`
	Items []Item `json:"items"`
}

func (s *server) routes() http.Handler {
	m := http.NewServeMux()
	m.HandleFunc("GET /api/forms/health", func(w http.ResponseWriter, r *http.Request) { say(w, 200, map[string]bool{"ok": true}) })

	mine := func(pattern string, h func(http.ResponseWriter, *http.Request)) {
		m.HandleFunc(pattern, func(w http.ResponseWriter, r *http.Request) {
			switch s.owner.ask(r) {
			case http.StatusNoContent:
				h(w, r)
			case http.StatusTooManyRequests:
				w.Header().Set("Retry-After", "60")
				no(w, 429, "slow")
			default:
				no(w, 401, "owner")
			}
		})
	}
	visitor := func(pattern string, l *limiter, h func(http.ResponseWriter, *http.Request)) {
		m.HandleFunc(pattern, func(w http.ResponseWriter, r *http.Request) {
			if !l.take(clientKey(r)) {
				w.Header().Set("Retry-After", "60")
				no(w, 429, "slow")
				return
			}
			h(w, r)
		})
	}

	mine("GET /api/forms/mine", func(w http.ResponseWriter, r *http.Request) { say(w, 200, s.store.List()) })
	mine("POST /api/forms/mine", func(w http.ResponseWriter, r *http.Request) {
		var f Form
		if !body(w, r, &f) {
			return
		}
		if f.Items == nil {
			f.Items = []Item{}
		}
		if why := checkForm(&f); why != "" {
			no(w, 422, why)
		} else if err := s.store.Create(&f); err != nil {
			fail(w, err)
		} else {
			say(w, 201, f)
		}
	})
	mine("GET /api/forms/mine/{id}", func(w http.ResponseWriter, r *http.Request) {
		if f, err := s.store.Form(r.PathValue("id")); err != nil {
			fail(w, err)
		} else {
			say(w, 200, f)
		}
	})
	mine("PUT /api/forms/mine/{id}", func(w http.ResponseWriter, r *http.Request) {
		var f Form
		if !body(w, r, &f) {
			return
		}
		if f.Items == nil {
			f.Items = []Item{}
		}
		if why := checkForm(&f); why != "" {
			no(w, 422, why)
		} else if err := s.store.Save(r.PathValue("id"), &f); err != nil {
			fail(w, err)
		} else {
			say(w, 200, f)
		}
	})
	mine("DELETE /api/forms/mine/{id}", func(w http.ResponseWriter, r *http.Request) {
		if err := s.store.Delete(r.PathValue("id")); err != nil {
			fail(w, err)
			return
		}
		w.WriteHeader(204)
	})
	mine("POST /api/forms/mine/{id}/images", func(w http.ResponseWriter, r *http.Request) {
		id := r.PathValue("id")
		if _, err := s.store.Form(id); err != nil {
			fail(w, err)
			return
		}
		b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxFile))
		if err != nil {
			fail(w, err)
			return
		}
		if t := http.DetectContentType(b); t != "image/jpeg" && t != "image/png" && t != "image/webp" && t != "image/gif" {
			no(w, 415, "kind")
			return
		}
		img := newID(12)
		if _, err := put(s.store.data(id, "images", img), bytes.NewReader(b)); err != nil {
			fail(w, err)
			return
		}
		say(w, 201, map[string]string{"id": img})
	})
	mine("GET /api/forms/mine/{id}/answers", func(w http.ResponseWriter, r *http.Request) {
		if l, err := s.store.Answers(r.PathValue("id")); err != nil {
			fail(w, err)
		} else {
			say(w, 200, l)
		}
	})
	mine("DELETE /api/forms/mine/{id}/answers/{answer}", func(w http.ResponseWriter, r *http.Request) {
		if err := s.store.DropAnswer(r.PathValue("id"), r.PathValue("answer")); err != nil {
			fail(w, err)
			return
		}
		w.WriteHeader(204)
	})
	mine("GET /api/forms/mine/{id}/csv", func(w http.ResponseWriter, r *http.Request) {
		f, err := s.store.Form(r.PathValue("id"))
		if err != nil {
			fail(w, err)
			return
		}
		l, err := s.store.Answers(f.ID)
		if err != nil {
			fail(w, err)
			return
		}
		attach(w, "text/csv; charset=utf-8", f.Title, ".csv")
		writeCSV(w, f, l)
	})
	mine("GET /api/forms/mine/{id}/files/{file}", func(w http.ResponseWriter, r *http.Request) {
		ref, ok := s.store.File(r.PathValue("id"), r.PathValue("file"))
		if !ok {
			no(w, 404, "gone")
			return
		}
		ext := filepath.Ext(ref.Name)
		attach(w, "application/octet-stream", strings.TrimSuffix(ref.Name, ext), ext)
		http.ServeFile(w, r, s.store.data(r.PathValue("id"), "files", ref.ID))
	})
	mine("GET /api/forms/mine/{id}/pdf", func(w http.ResponseWriter, r *http.Request) {
		f, err := s.store.Form(r.PathValue("id"))
		if err != nil {
			fail(w, err)
			return
		}
		var a *Answer
		if want := r.URL.Query().Get("answer"); want != "" {
			l, _ := s.store.Answers(f.ID)
			for i := range l {
				if l[i].ID == want {
					a = &l[i]
				}
			}
			if a == nil {
				no(w, 404, "gone")
				return
			}
		}
		s.pdf(w, r, f, a)
	})
	mine("GET /api/forms/backups", func(w http.ResponseWriter, r *http.Request) {
		l, _ := filepath.Glob(filepath.Join(s.store.root, "backup", "20??-??-??"))
		days := []string{}
		for _, p := range l {
			days = append(days, filepath.Base(p))
		}
		say(w, 200, days)
	})
	mine("POST /api/forms/backups/{day}", func(w http.ResponseWriter, r *http.Request) {
		if err := s.store.Restore(r.PathValue("day"), time.Now()); err != nil {
			log.Printf("restore: %v", err)
			no(w, 400, "restore")
			return
		}
		w.WriteHeader(204)
	})

	s.linkRoutes(mine, visitor)
	s.textRoutes(mine, visitor)

	// taking finds an open form by its link, or answers for it.
	taking := func(w http.ResponseWriter, r *http.Request) *Form {
		f, err := s.store.ByCode(r.PathValue("code"))
		if err != nil {
			fail(w, err)
			return nil
		}
		if why := f.taking(time.Now()); why != "" {
			say(w, 410, map[string]string{"error": why, "title": f.Title, "look": f.Look, "lang": f.Lang})
			return nil
		}
		return f
	}
	visitor("GET /api/forms/f/{code}", s.read, func(w http.ResponseWriter, r *http.Request) {
		if f := taking(w, r); f != nil {
			say(w, 200, openForm{f.Code, f.Title, f.Desc, f.Look, f.Lang, f.Way, f.Rev, f.Items})
		}
	})
	visitor("GET /api/forms/f/{code}/images/{image}", s.read, func(w http.ResponseWriter, r *http.Request) {
		f, err := s.store.ByCode(r.PathValue("code"))
		if err != nil || !idRe.MatchString(r.PathValue("image")) {
			no(w, 404, "gone")
			return
		}
		b, err := os.ReadFile(s.store.data(f.ID, "images", r.PathValue("image")))
		if err != nil {
			no(w, 404, "gone")
			return
		}
		picture(w, b)
	})
	visitor("POST /api/forms/f/{code}/files", s.upload, func(w http.ResponseWriter, r *http.Request) {
		f := taking(w, r)
		if f == nil {
			return
		}
		asked := false
		for _, x := range f.Items {
			asked = asked || x.Type == "file" || x.Type == "sign"
		}
		name := cleanName(r.URL.Query().Get("name"))
		if !asked || name == "" {
			no(w, 400, "file")
			return
		}
		src := http.MaxBytesReader(w, r.Body, maxFile)
		head := make([]byte, 512)
		n, err := io.ReadFull(src, head)
		if err != nil && err != io.ErrUnexpectedEOF {
			no(w, 400, "empty")
			return
		}
		if !fileOK(name, head[:n]) {
			no(w, 415, "kind")
			return
		}
		ref, err := s.store.AddFile(f.ID, name, io.MultiReader(bytes.NewReader(head[:n]), src))
		if err != nil {
			fail(w, err)
			return
		}
		say(w, 201, ref)
	})
	visitor("POST /api/forms/f/{code}", s.send, func(w http.ResponseWriter, r *http.Request) {
		f := taking(w, r)
		if f == nil {
			return
		}
		var in struct {
			Vals map[string]json.RawMessage `json:"vals"`
		}
		if !body(w, r, &in) {
			return
		}
		vals, bad := checkAnswers(f, in.Vals, func(id string) (FileRef, bool) { return s.store.File(f.ID, id) })
		if len(bad) > 0 {
			say(w, 422, map[string]any{"error": "answers", "bad": bad, "rev": f.Rev})
			return
		}
		if len(vals) == 0 {
			no(w, 422, "empty")
			return
		}
		if err := s.store.AddAnswer(f.ID, &Answer{Vals: vals}); err != nil {
			fail(w, err)
			return
		}
		say(w, 201, map[string]bool{"ok": true})
	})
	visitor("GET /api/forms/f/{code}/pdf", s.paper, func(w http.ResponseWriter, r *http.Request) {
		if f := taking(w, r); f != nil {
			s.pdf(w, r, f, nil)
		}
	})

	visitor("GET /api/forms/print/{ticket}", s.read, func(w http.ResponseWriter, r *http.Request) {
		if j := s.print.job(r.PathValue("ticket")); j != nil {
			say(w, 200, j)
		} else {
			no(w, 404, "gone")
		}
	})
	visitor("POST /api/forms/print/{ticket}", s.read, func(w http.ResponseWriter, r *http.Request) {
		s.print.finished(r.PathValue("ticket"))
		w.WriteHeader(204)
	})
	// the signature on a filled form
	visitor("GET /api/forms/print/{ticket}/files/{file}", s.read, func(w http.ResponseWriter, r *http.Request) {
		j := s.print.job(r.PathValue("ticket"))
		if j == nil || j.Answer == nil || !has(refs(j.Answer), r.PathValue("file")) {
			no(w, 404, "gone")
			return
		}
		b, err := os.ReadFile(s.store.data(j.Form.ID, "files", r.PathValue("file")))
		if err != nil {
			no(w, 404, "gone")
			return
		}
		picture(w, b)
	})

	return traced(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Cache-Control", "no-store")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Content-Security-Policy", "default-src 'none'; sandbox")
		h.Set("Referrer-Policy", "no-referrer")
		m.ServeHTTP(w, r)
	}))
}

func (s *server) pdf(w http.ResponseWriter, r *http.Request, f *Form, a *Answer) {
	mode := r.URL.Query().Get("mode")
	if mode != "color" {
		mode = "ink"
	}
	b, err := s.print.print(r.Context(), &job{Form: f, Answer: a, Mode: mode})
	if err != nil {
		fail(w, err)
		return
	}
	attach(w, "application/pdf", f.Title, ".pdf")
	w.Header().Set("Content-Length", strconv.Itoa(len(b)))
	w.Write(b)
}

func attach(w http.ResponseWriter, kind, name, ext string) {
	if name = cleanName(name); name == "" {
		name = "cozyroom"
	}
	w.Header().Set("Content-Type", kind)
	w.Header().Set("Content-Disposition", "attachment; filename*=UTF-8''"+url.PathEscape(name+ext))
}

func picture(w http.ResponseWriter, b []byte) {
	t := http.DetectContentType(b)
	if !strings.HasPrefix(t, "image/") {
		no(w, 404, "gone")
		return
	}
	w.Header().Set("Content-Type", t)
	w.Header().Set("Cache-Control", "private, max-age=86400")
	w.Write(b)
}

func env(k, d string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return d
}

func main() {
	s, err := openStore(env("FORMS_DIR", "/data"))
	if err != nil {
		log.Fatal(err)
	}
	pw := os.Getenv("COZYROOM_OWNER_PASSWORD")
	if pw == "" {
		log.Print("COZYROOM_OWNER_PASSWORD is not set: every owner request is refused")
	}
	srv := &http.Server{Addr: env("FORMS_ADDR", ":8090"),
		Handler:           newServer(s, pw, newPrinter(env("FORMS_APP", "http://frontend"), env("FORMS_CHROMIUM", "chromium"))).routes(),
		ReadHeaderTimeout: 10 * time.Second, ReadTimeout: 2 * time.Minute, WriteTimeout: 3 * time.Minute, IdleTimeout: time.Minute}
	go func() {
		for {
			if err := s.Backup(time.Now()); err != nil {
				log.Printf("backup: %v", err)
			}
			s.Sweep(time.Now())
			time.Sleep(time.Hour)
		}
	}()
	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGTERM, os.Interrupt)
	go func() { <-stop; srv.Close() }()
	log.Printf("forms on %s, %d forms", srv.Addr, len(s.code))
	if err := srv.ListenAndServe(); err != http.ErrServerClosed {
		log.Fatal(err)
	}
}
