package main

import (
	"bufio"
	"context"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"strings"
	"sync"
	"time"
)

// The parts of the house write what they do into their own logs, as they always did. This reads those logs through
// Kubernetes, with a right to read and nothing else (k8s/trace.yaml). Nobody sends anything here, so nobody waits for it,
// and after a stop it goes on from the line it had reached.

const account = "/var/run/secrets/kubernetes.io/serviceaccount/"

type cluster struct {
	base, ns string
	c        *http.Client
	token    func() string
}

func inCluster() (*cluster, error) {
	host := os.Getenv("KUBERNETES_SERVICE_HOST")
	if host == "" {
		return nil, errors.New("not in a cluster")
	}
	ca, err := os.ReadFile(account + "ca.crt")
	if err != nil {
		return nil, err
	}
	pool := x509.NewCertPool()
	pool.AppendCertsFromPEM(ca)
	return &cluster{base: "https://" + host + ":" + env("KUBERNETES_SERVICE_PORT", "443"), ns: env("TRACE_NAMESPACE", "cozyroom-k8s"),
		c:     &http.Client{Transport: &http.Transport{TLSClientConfig: &tls.Config{RootCAs: pool}, MaxIdleConnsPerHost: 8, ResponseHeaderTimeout: 20 * time.Second}},
		token: func() string { b, _ := os.ReadFile(account + "token"); return strings.TrimSpace(string(b)) }}, nil
}

func (k *cluster) get(ctx context.Context, path string) (*http.Response, error) {
	return k.at(ctx, "/api/v1/namespaces/"+k.ns+path)
}

func (k *cluster) at(ctx context.Context, path string) (*http.Response, error) {
	r, err := http.NewRequestWithContext(ctx, "GET", k.base+path, nil)
	if err != nil {
		return nil, err
	}
	r.Header.Set("Authorization", "Bearer "+k.token())
	a, err := k.c.Do(r)
	if err != nil {
		return nil, err
	}
	if a.StatusCode != 200 {
		a.Body.Close()
		return nil, fmt.Errorf("the cluster answers %d for %s", a.StatusCode, strings.SplitN(path, "?", 2)[0])
	}
	return a, nil
}

// Part is one running piece of the house, as the cluster sees it.
type Part struct {
	App      string `json:"app"`
	Name     string `json:"name"`
	Ready    bool   `json:"ready"`
	Since    int64  `json:"since"`    // running since, ms
	Unready  int64  `json:"unready"`  // not ready since, ms; 0 = ready
	Restarts int    `json:"restarts"` // since it was made
	Why      string `json:"why,omitempty"`
	box      []string
	job      bool
}

func (k *cluster) parts(ctx context.Context) ([]Part, error) {
	a, err := k.get(ctx, "/pods?limit=200")
	if err != nil {
		return nil, err
	}
	defer a.Body.Close()
	return readParts(io.LimitReader(a.Body, 8<<20))
}

func readParts(r io.Reader) ([]Part, error) {
	var l struct {
		Items []struct {
			Metadata struct {
				Name            string
				Labels          map[string]string
				OwnerReferences []struct{ Kind string }
			}
			Status struct {
				Phase      string
				StartTime  time.Time
				Conditions []struct {
					Type, Status       string
					LastTransitionTime time.Time
				}
				ContainerStatuses []struct {
					Name         string
					RestartCount int
					State        struct {
						Running *struct{ StartedAt time.Time }
						Waiting *struct{ Reason string }
					}
					LastState struct {
						Terminated *struct{ Reason string }
					}
				}
			}
		}
	}
	if err := json.NewDecoder(r).Decode(&l); err != nil {
		return nil, err
	}
	var out []Part
	for _, x := range l.Items {
		p := Part{App: x.Metadata.Labels["app"], Name: x.Metadata.Name, Since: x.Status.StartTime.UnixMilli()}
		for _, o := range x.Metadata.OwnerReferences {
			p.job = p.job || o.Kind == "Job"
		}
		if p.App == "" {
			p.App = x.Metadata.Name
		}
		for _, c := range x.Status.ContainerStatuses {
			p.box = append(p.box, c.Name)
			p.Restarts += c.RestartCount
			if c.State.Running != nil && c.State.Running.StartedAt.UnixMilli() > p.Since {
				p.Since = c.State.Running.StartedAt.UnixMilli()
			}
			if c.State.Waiting != nil {
				p.Why = c.State.Waiting.Reason
			} else if c.LastState.Terminated != nil && c.LastState.Terminated.Reason != "Completed" {
				p.Why = c.LastState.Terminated.Reason
			}
		}
		for _, c := range x.Status.Conditions {
			if c.Type == "Ready" {
				if p.Ready = c.Status == "True"; !p.Ready {
					p.Unready = c.LastTransitionTime.UnixMilli()
				}
			}
		}
		out = append(out, p)
	}
	return out, nil
}

// which logs are read, and how a line of each becomes marks
var listens = map[string]func(line []byte, at time.Time) []Mark{
	"frontend": func(b []byte, _ time.Time) []Mark {
		if len(b) == 0 || b[0] != '{' {
			return nil
		}
		if m, ok := fromDoor(b); ok {
			return []Mark{m}
		}
		return nil
	},
	"backend": func(b []byte, at time.Time) []Mark {
		s := string(b)
		if i := strings.Index(s, "TRACE {"); i >= 0 {
			return fromMusic(b[i+6:])
		}
		if i := strings.Index(s, "[PANIC]"); i >= 0 {
			return []Mark{{T: at.UnixMilli(), At: "music", Do: "panic", Bad: true, Why: clean(s[i+7:])}}
		}
		return nil
	},
	"forms": func(b []byte, at time.Time) []Mark {
		_, s, ok := strings.Cut(string(b), "error: ")
		if !ok {
			return nil
		}
		m := Mark{T: at.UnixMilli(), At: "music", Do: "forms", Bad: true}
		if v, rest, ok := strings.Cut(s, " "); ok && strings.HasPrefix(v, "trace=") {
			if id := strings.TrimPrefix(v, "trace="); reID.MatchString(id) {
				m.ID = id
			}
			s = rest
		}
		m.Why = clean(s)
		return []Mark{m}
	},
	"postgres": serverLine, "db-adapter": serverLine,
}

func serverLine(b []byte, at time.Time) []Mark {
	s := string(b)
	for _, w := range []string{"FATAL", "PANIC"} {
		if i := strings.Index(s, w+":"); i >= 0 {
			return []Mark{{T: at.UnixMilli(), At: "store", Do: "database", Bad: true, Why: clean(s[i:])}}
		}
	}
	return nil
}

// Reader follows the logs and remembers how far it came.
type Reader struct {
	k    *cluster
	keep func(Mark)
	mu   sync.Mutex
	upTo map[string]time.Time // pod/container -> the last line read
	busy map[string]bool
	file string
	all  []Part
	fail int64 // the cluster did not answer since, ms
}

func newReader(k *cluster, file string, keep func(Mark)) *Reader {
	r := &Reader{k: k, keep: keep, file: file, upTo: map[string]time.Time{}, busy: map[string]bool{}}
	if b, err := os.ReadFile(file); err == nil {
		json.Unmarshal(b, &r.upTo)
	}
	return r
}

func (r *Reader) state() ([]Part, int64) {
	r.mu.Lock()
	defer r.mu.Unlock()
	return append([]Part(nil), r.all...), r.fail
}

func (r *Reader) save() {
	r.mu.Lock()
	b, _ := json.Marshal(r.upTo)
	r.mu.Unlock()
	if err := writeFile(r.file, b); err != nil {
		log.Printf("the place reached: %v", err)
	}
}

func (r *Reader) run(ctx context.Context) {
	for ctx.Err() == nil {
		c, stop := context.WithTimeout(ctx, 20*time.Second)
		ps, err := r.k.parts(c)
		stop()
		r.mu.Lock()
		if err != nil {
			if r.fail == 0 {
				r.fail = time.Now().UnixMilli()
			}
			log.Printf("the list of parts: %v", err)
		} else {
			r.fail, r.all = 0, ps
			alive := map[string]bool{}
			for _, p := range ps {
				if listens[p.App] == nil || p.job {
					continue
				}
				for _, box := range p.box {
					key := p.Name + "/" + box
					alive[key] = true
					if !r.busy[key] {
						r.busy[key] = true
						go r.follow(ctx, p, box, key)
					}
				}
			}
			for key := range r.upTo {
				if !alive[key] && !r.busy[key] {
					delete(r.upTo, key)
				}
			}
		}
		r.mu.Unlock()
		r.save()
		select {
		case <-ctx.Done():
		case <-time.After(10 * time.Second):
		}
	}
}

const backTo = 24 * time.Hour // a log never read before is read from a day ago

func (r *Reader) follow(ctx context.Context, p Part, box, key string) {
	defer func() { r.mu.Lock(); delete(r.busy, key); r.mu.Unlock() }()
	r.mu.Lock()
	from := r.upTo[key]
	r.mu.Unlock()
	if from.IsZero() {
		from = time.Now().Add(-backTo)
	}
	q := url.Values{"container": {box}, "follow": {"true"}, "timestamps": {"true"}, "sinceTime": {from.UTC().Format(time.RFC3339)}}
	a, err := r.k.get(ctx, "/pods/"+p.Name+"/log?"+q.Encode())
	if err != nil {
		if ctx.Err() == nil {
			log.Printf("log of %s: %v", key, err)
		}
		return
	}
	defer a.Body.Close()
	r.lines(a.Body, listens[p.App], key, from)
}

// lines reads "<time> <line>" and hands on what is new. The cluster only knows whole seconds, so the first lines may be known already.
func (r *Reader) lines(src io.Reader, tell func([]byte, time.Time) []Mark, key string, from time.Time) {
	in := bufio.NewReaderSize(src, 64<<10)
	for {
		line, long, err := in.ReadLine()
		if err != nil {
			return
		}
		b := append([]byte(nil), line...)
		for long && err == nil { // a line longer than the room for it: the rest is let go
			_, long, err = in.ReadLine()
		}
		stamp, rest, ok := strings.Cut(string(b), " ")
		if !ok {
			continue
		}
		at, err := time.Parse(time.RFC3339Nano, stamp)
		if err != nil || !at.After(from) {
			continue
		}
		for _, m := range tell([]byte(rest), at) {
			r.keep(m)
		}
		r.mu.Lock()
		r.upTo[key] = at
		r.mu.Unlock()
	}
}
