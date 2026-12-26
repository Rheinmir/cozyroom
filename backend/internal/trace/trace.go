// Package trace writes down how each request went inside the music server: which step it waited for and why it broke.
// One line per request goes to the log ("TRACE {json}"); the trace service (trace/ in the repo) reads it from there and takes out
// what is private. Nothing here talks to anybody, waits for anybody or can fail a request.
package trace

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"regexp"
	"runtime"
	"strings"
	"sync"
	"time"
)

// Step is one thing the request waited for.
type Step struct {
	At  string `json:"at"` // store, out, music
	Do  string `json:"do"`
	T   int64  `json:"t"`
	Ms  int64  `json:"ms"`
	Why string `json:"why,omitempty"`
}

const maxSteps = 40

// Run is one request, or one job.
type Run struct {
	mu    sync.Mutex
	id    string
	begun time.Time
	do    string
	steps []Step
	more  int
	last  string // the newest reason a step gave: the answer often keeps it to itself
}

type key struct{}

// byRoutine finds the request of the goroutine that asks: most calls to the database here carry no context.
var byRoutine sync.Map

func routine() string {
	var b [40]byte
	s := b[:runtime.Stack(b[:], false)]
	s = bytes.TrimPrefix(s, []byte("goroutine "))
	if i := bytes.IndexByte(s, ' '); i > 0 {
		return string(s[:i])
	}
	return ""
}

// Of is the request this call belongs to, nil when it belongs to none.
func Of(ctx context.Context) *Run {
	if ctx != nil {
		if r, ok := ctx.Value(key{}).(*Run); ok {
			return r
		}
	}
	if r, ok := byRoutine.Load(routine()); ok {
		return r.(*Run)
	}
	return nil
}

// Add notes a step that ended just now.
func (r *Run) Add(at, do string, begun time.Time, why string) {
	if r == nil {
		return
	}
	why = short(why)
	r.mu.Lock()
	defer r.mu.Unlock()
	if why != "" {
		r.last = why
	}
	if len(r.steps) >= maxSteps {
		if why == "" {
			r.more++
			return
		}
		r.steps = r.steps[:maxSteps-1] // a step that broke is worth more than the last quiet one
	}
	r.steps = append(r.steps, Step{At: at, Do: do, T: begun.UnixMilli(), Ms: time.Since(begun).Milliseconds(), Why: why})
}

func short(s string) string {
	s = strings.Join(strings.Fields(s), " ")
	if len(s) > 300 {
		s = strings.ToValidUTF8(s[:300], "")
	}
	return s
}

type line struct {
	ID    string `json:"id,omitempty"`
	T     int64  `json:"t"`
	Do    string `json:"do"`
	Ms    int64  `json:"ms"`
	Code  int    `json:"code,omitempty"`
	Why   string `json:"why,omitempty"`
	Bot   bool   `json:"bot,omitempty"`
	Steps []Step `json:"steps,omitempty"`
}

var out io.Writer = os.Stdout

func write(l line) {
	b, err := json.Marshal(l)
	if err != nil {
		return
	}
	out.Write(append(append([]byte("TRACE "), b...), '\n')) // one write: lines of two requests never mix
}

var (
	reParent = regexp.MustCompile(`^00-([0-9a-f]{32})-`)
	// what a plain error text must not tell a visitor: addresses, places on the disk, words of the database
	reInner = regexp.MustCompile(`dial |lookup |SQLSTATE|\d+\.\d+\.\d+\.\d+|https?://|(^|[\s"'=:])/[\w.-]+/|goroutine |connect|pgx|context |i/o |EOF|exit status|signal:`)
)

// writer keeps the code of the answer, and the reason when it is a failure.
type writer struct {
	http.ResponseWriter
	run    *Run
	code   int
	why    []byte
	hidden bool // the text of the failure is for the log, the visitor gets one plain sentence
	plain  bool
}

func (w *writer) WriteHeader(code int) {
	if w.code != 0 {
		return // answered already: a second code changes nothing
	}
	if code >= 200 {
		w.code = code
	}
	if code >= 500 && strings.HasPrefix(w.Header().Get("Content-Type"), "text/plain") {
		w.plain = true // the code goes out with the text, which says whether it may be shown
		return
	}
	w.ResponseWriter.WriteHeader(code)
}

func (w *writer) Write(b []byte) (int, error) {
	if w.code == 0 {
		w.WriteHeader(http.StatusOK)
	}
	if w.code >= 500 && len(w.why) < 300 {
		w.why = append(w.why, b[:min(len(b), 300-len(w.why))]...)
	}
	if w.plain {
		w.plain = false
		w.hidden = reInner.Match(b)
		if w.hidden {
			w.Header().Del("Content-Length")
		}
		w.ResponseWriter.WriteHeader(w.code)
		if w.hidden {
			say := "Máy chủ đang gặp lỗi, thử lại sau ít phút."
			if w.run.id != "" {
				say += " Mã: " + w.run.id[:8]
			}
			io.WriteString(w.ResponseWriter, say+"\n")
		}
	}
	if w.hidden {
		return len(b), nil
	}
	return w.ResponseWriter.Write(b)
}

func (w *writer) flushCode() {
	if w.plain {
		w.plain = false
		w.ResponseWriter.WriteHeader(w.code)
	}
}

func (w *writer) Flush() {
	if w.code == 0 {
		w.code = http.StatusOK
	}
	w.flushCode()
	if f, ok := w.ResponseWriter.(http.Flusher); ok {
		f.Flush()
	}
}

func (w *writer) Unwrap() http.ResponseWriter { return w.ResponseWriter }

// Handler goes around the whole server.
func Handler(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		run := &Run{begun: time.Now(), do: r.Method + " " + r.URL.Path}
		if p := reParent.FindStringSubmatch(r.Header.Get("traceparent")); p != nil {
			run.id = p[1]
		}
		tw := &writer{ResponseWriter: w, run: run}
		g := routine()
		byRoutine.Store(g, run)
		defer func() {
			byRoutine.Delete(g)
			tw.flushCode()
			run.end(tw, r)
		}()
		next.ServeHTTP(tw, r.WithContext(context.WithValue(r.Context(), key{}, run)))
	})
}

func (r *Run) end(w *writer, q *http.Request) {
	r.mu.Lock()
	defer r.mu.Unlock()
	code := w.code
	if code == 0 {
		code = http.StatusOK
	}
	if q.Context().Err() == context.Canceled && code >= 500 {
		code = 499 // nobody was there any more to take the answer
	}
	if r.id == "" && code < 500 {
		return // nobody asked through the front door: a probe or a neighbour
	}
	l := line{ID: r.id, T: r.begun.UnixMilli(), Do: r.do, Ms: time.Since(r.begun).Milliseconds(), Code: code, Bot: q.Header.Get("X-Machine") != "", Steps: r.steps}
	if code >= 500 {
		if l.Why = short(string(w.why)); l.Why == "" || !w.hidden && r.last != "" {
			l.Why = strings.TrimPrefix(l.Why+": "+r.last, ": ")
		}
	}
	write(l)
}

// Job runs something the server does by itself and tells how it went.
func Job(name string, f func() error) error {
	run := &Run{begun: time.Now(), do: "job " + name}
	g := routine()
	byRoutine.Store(g, run)
	defer byRoutine.Delete(g)
	err := f()
	l := line{T: run.begun.UnixMilli(), Do: run.do, Ms: time.Since(run.begun).Milliseconds()}
	if err != nil {
		l.Why = short(err.Error())
	}
	write(l)
	return err
}
