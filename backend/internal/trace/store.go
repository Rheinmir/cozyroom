package trace

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/stdlib"
)

// OpenStore opens the database the way sql.Open("pgx", url) does, and notes what each request asks of it.
func OpenStore(url string) (*sql.DB, error) {
	c, err := pgx.ParseConfig(url)
	if err != nil {
		return nil, err
	}
	if c.ConnectTimeout == 0 {
		c.ConnectTimeout = 5 * time.Second // connecting takes a few ms; a pooler that cannot reach the database holds the login for 60 s
	}
	c.Tracer = store{}
	return stdlib.OpenDB(*c), nil
}

type store struct{}
type stepKey struct{}
type begun struct {
	run *Run
	t   time.Time
	do  string
}

var reTable = regexp.MustCompile(`(?i)\b(?:from|into|update|table)\s+(?:if\s+(?:not\s+)?exists\s+)?([a-z_]+)`)

// words says which table is asked and how, and nothing of what was asked for.
func words(q string) string {
	verb, _, _ := strings.Cut(strings.TrimSpace(q), " ")
	if len(verb) > 12 {
		verb = "query"
	}
	verb = strings.ToLower(strings.TrimSpace(verb))
	if m := reTable.FindStringSubmatch(q); m != nil {
		return verb + " " + strings.ToLower(m[1])
	}
	return verb
}

func reason(err error) string {
	if err == nil || errors.Is(err, pgx.ErrNoRows) || errors.Is(err, sql.ErrNoRows) || errors.Is(err, context.Canceled) {
		return ""
	}
	return err.Error()
}

func start(ctx context.Context, do string) context.Context {
	if r := Of(ctx); r != nil {
		return context.WithValue(ctx, stepKey{}, begun{r, time.Now(), do})
	}
	return ctx
}

func end(ctx context.Context, err error) {
	if b, ok := ctx.Value(stepKey{}).(begun); ok {
		b.run.Add("store", b.do, b.t, reason(err))
	}
}

func (store) TraceQueryStart(ctx context.Context, _ *pgx.Conn, d pgx.TraceQueryStartData) context.Context {
	return start(ctx, words(d.SQL))
}
func (store) TraceQueryEnd(ctx context.Context, _ *pgx.Conn, d pgx.TraceQueryEndData) {
	end(ctx, d.Err)
}
func (store) TraceConnectStart(ctx context.Context, _ pgx.TraceConnectStartData) context.Context {
	return start(ctx, "connect")
}
func (store) TraceConnectEnd(ctx context.Context, d pgx.TraceConnectEndData) { end(ctx, d.Err) }

// Outside goes around the calls to other machines.
func Outside(next http.RoundTripper) http.RoundTripper { return outside{next} }

type outside struct{ next http.RoundTripper }

func (o outside) RoundTrip(q *http.Request) (*http.Response, error) {
	r := Of(q.Context())
	if r == nil {
		return o.next.RoundTrip(q)
	}
	t := time.Now()
	a, err := o.next.RoundTrip(q)
	why := ""
	if err != nil {
		why = reason(err)
	} else if a.StatusCode >= 500 || a.StatusCode == 429 || a.StatusCode == 401 || a.StatusCode == 403 {
		why = strconv.Itoa(a.StatusCode) + " " + http.StatusText(a.StatusCode)
	}
	r.Add("out", q.URL.Hostname(), t, why)
	return a, err
}
