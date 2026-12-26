package trace

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
)

const id = "0af7651916cd43dd8448eb211c80319c"

// ask sends one request through the handler and gives back the answer and the line that was written.
func ask(t *testing.T, h http.HandlerFunc, change func(*http.Request)) (*httptest.ResponseRecorder, line, string) {
	t.Helper()
	var b bytes.Buffer
	was := out
	out = &b
	defer func() { out = was }()
	q := httptest.NewRequest("GET", "/api/ebooks?q=private", nil)
	q.Header.Set("traceparent", "00-"+id+"-0000000000000001-01")
	if change != nil {
		change(q)
	}
	w := httptest.NewRecorder()
	Handler(h).ServeHTTP(w, q)
	var l line
	if s, ok := strings.CutPrefix(b.String(), "TRACE "); ok {
		if err := json.Unmarshal([]byte(s), &l); err != nil {
			t.Fatal(err, s)
		}
	}
	return w, l, b.String()
}

func TestAFailureKeepsItsReasonAndTheVisitorDoesNotSeeIt(t *testing.T) {
	w, l, raw := ask(t, func(w http.ResponseWriter, r *http.Request) {
		ctx := store{}.TraceConnectStart(context.Background(), pgx.TraceConnectStartData{}) // no context of the request: found by its goroutine
		store{}.TraceConnectEnd(ctx, pgx.TraceConnectEndData{Err: errors.New("dial tcp: lookup db-adapter: i/o timeout")})
		http.Error(w, "failed to connect to `host=db-adapter`: dial tcp 10.0.0.1:5432: i/o timeout", 500)
	}, nil)
	if w.Code != 500 || strings.Contains(w.Body.String(), "dial") || !strings.Contains(w.Body.String(), "Mã: 0af76519") {
		t.Fatal(w.Code, w.Body.String())
	}
	if l.ID != id || l.Code != 500 || l.Do != "GET /api/ebooks" || !strings.Contains(l.Why, "i/o timeout") || len(l.Steps) != 1 || l.Steps[0].At != "store" || l.Steps[0].Why == "" {
		t.Fatalf("%+v", l)
	}
	if strings.Contains(raw, "private") {
		t.Fatal("the line tells what was looked for")
	}
}

func TestPlainWordsReachTheVisitor(t *testing.T) {
	w, l, _ := ask(t, func(w http.ResponseWriter, r *http.Request) { http.Error(w, "thumbnail unavailable", 503) }, nil)
	if w.Code != 503 || w.Body.String() != "thumbnail unavailable\n" || l.Why != "thumbnail unavailable" {
		t.Fatal(w.Code, w.Body.String(), l)
	}
	w, _, _ = ask(t, func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(502)
		io.WriteString(w, `{"error":"dial tcp"}`)
	}, nil)
	if w.Code != 502 || w.Body.String() != `{"error":"dial tcp"}` {
		t.Fatal("an answer the page reads as data was changed", w.Body.String())
	}
	if w, _, _ = ask(t, func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/plain")
		w.WriteHeader(500)
	}, nil); w.Code != 500 {
		t.Fatal("a failure without words lost its code", w.Code)
	}
}

func TestGoodAnswersAreUntouched(t *testing.T) {
	big := bytes.Repeat([]byte("ab"), 90_000)
	w, l, _ := ask(t, func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "audio/flac")
		w.WriteHeader(206)
		w.Write(big[:9])
		w.(http.Flusher).Flush()
		w.WriteHeader(500) // too late, and no second header line in the log
		w.Write(big[9:])
	}, nil)
	if w.Code != 206 || !bytes.Equal(w.Body.Bytes(), big) || l.Code != 206 || l.Why != "" {
		t.Fatal(w.Code, l)
	}
	if _, _, raw := ask(t, func(w http.ResponseWriter, r *http.Request) {}, func(r *http.Request) { r.Header.Del("traceparent") }); raw != "" {
		t.Fatal("a probe is no visit", raw)
	}
}

func TestWhoLeftIsNoFailure(t *testing.T) {
	_, l, _ := ask(t, func(w http.ResponseWriter, r *http.Request) { http.Error(w, "context canceled", 500) }, func(r *http.Request) {
		ctx, stop := context.WithCancel(context.Background())
		stop()
		*r = *r.WithContext(ctx)
	})
	if l.Code != 499 {
		t.Fatal(l)
	}
}

type fake func(*http.Request) (*http.Response, error)

func (f fake) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestStepsOutside(t *testing.T) {
	busy := Outside(fake(func(*http.Request) (*http.Response, error) {
		return &http.Response{StatusCode: 429, Body: http.NoBody}, nil
	}))
	_, l, raw := ask(t, func(w http.ResponseWriter, r *http.Request) {
		q, _ := http.NewRequest("GET", "https://translate.example.com/t?q=private+words", nil)
		busy.RoundTrip(q)
		http.Error(w, "detect failed", 502)
	}, nil)
	if len(l.Steps) != 1 || l.Steps[0].At != "out" || l.Steps[0].Do != "translate.example.com" || l.Why != "detect failed: 429 Too Many Requests" || strings.Contains(raw, "private") {
		t.Fatalf("%+v %s", l, raw)
	}
	q, _ := http.NewRequest("GET", "https://a.example.com/", nil)
	if a, err := busy.RoundTrip(q); err != nil || a.StatusCode != 429 {
		t.Fatal("a call outside of any request")
	}
}

func TestStepsStayFewAndTheBrokenOneStays(t *testing.T) {
	r := &Run{}
	for i := 0; i < 90; i++ {
		r.Add("store", "select tracks", time.Now(), "")
	}
	r.Add("store", "select albums", time.Now(), "broken")
	if len(r.steps) != maxSteps || r.steps[maxSteps-1].Why != "broken" {
		t.Fatal(len(r.steps))
	}
	var none *Run
	none.Add("store", "x", time.Now(), "")
}

func TestWordsOfTheStore(t *testing.T) {
	for q, want := range map[string]string{
		"SELECT id, title FROM ebooks WHERE title = 'private'": "select ebooks", "\n\t\tINSERT INTO plays (a) VALUES ($1)": "insert plays",
		"UPDATE tracks SET a=1": "update tracks", "begin": "begin", "CREATE TABLE IF NOT EXISTS artists (": "create artists",
	} {
		if got := words(q); got != want {
			t.Errorf("%q: %q, want %q", q, got, want)
		}
	}
	if reason(pgx.ErrNoRows) != "" || reason(context.Canceled) != "" || reason(errors.New("x")) != "x" {
		t.Error("reasons")
	}
}

func TestJob(t *testing.T) {
	var b bytes.Buffer
	was := out
	out = &b
	defer func() { out = was }()
	if err := Job("trending", func() error { return errors.New("quota") }); err == nil || !strings.Contains(b.String(), `"do":"job trending"`) || !strings.Contains(b.String(), `"why":"quota"`) {
		t.Fatal(b.String())
	}
}
