package main

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"sync"
	"time"
)

// A PDF is the print page of the app itself, opened by Chromium with a ticket that lives one minute.
// So the paper always has the look of the form, and only the ticket holder can see the content.
type job struct {
	Form   *Form         `json:"form"`
	Answer *Answer       `json:"answer,omitempty"`
	Mode   string        `json:"mode"` // ink | color
	ready  chan struct{} // closed when the print page says that everything is laid out
	once   sync.Once
	until  time.Time
}

type printer struct {
	origin string // the app, as this machine reaches it
	bin    string
	wait   time.Duration
	mu     sync.Mutex
	jobs   map[string]*job
	one    chan struct{} // one Chromium at a time
	line   chan struct{} // and a short queue
}

var errBusy = errors.New("busy")

func newPrinter(origin, bin string) *printer {
	return &printer{origin: origin, bin: bin, wait: 30 * time.Second, jobs: map[string]*job{}, one: make(chan struct{}, 1), line: make(chan struct{}, 4)}
}

func (p *printer) job(ticket string) *job {
	p.mu.Lock()
	defer p.mu.Unlock()
	j := p.jobs[ticket]
	if j == nil || time.Now().After(j.until) {
		return nil
	}
	return j
}

// finished: the print page says that everything is laid out. Without it the file could be half a form.
func (p *printer) finished(ticket string) {
	if j := p.job(ticket); j != nil {
		j.once.Do(func() { close(j.ready) })
	}
}

func (p *printer) print(ctx context.Context, j *job) ([]byte, error) {
	select {
	case p.line <- struct{}{}:
		defer func() { <-p.line }()
	default:
		return nil, errBusy
	}
	select {
	case p.one <- struct{}{}:
		defer func() { <-p.one }()
	case <-ctx.Done():
		return nil, ctx.Err()
	}
	ctx, stop := context.WithTimeout(ctx, p.wait)
	defer stop()
	ticket := newID(24)
	p.mu.Lock()
	j.ready = make(chan struct{})
	j.until = time.Now().Add(time.Minute)
	p.jobs[ticket] = j
	p.mu.Unlock()
	defer func() { p.mu.Lock(); delete(p.jobs, ticket); p.mu.Unlock() }()
	dir, err := os.MkdirTemp("", "print-*")
	if err != nil {
		return nil, err
	}
	defer os.RemoveAll(dir)
	// No sandbox: the container has no rights to give away (not root, no capabilities, read-only disk) and
	// Chromium opens one address only, our own print page.
	cmd := exec.CommandContext(ctx, p.bin, "--headless", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
		"--no-first-run", "--disable-extensions", "--disable-background-networking", "--disable-component-update", "--disable-sync",
		"--user-data-dir="+filepath.Join(dir, "profile"), "--window-size=900,1300", "--remote-debugging-pipe", "about:blank")
	cmd.Env = append(os.Environ(), "HOME="+dir)
	cmd.WaitDelay = 2 * time.Second
	theirIn, in, err := os.Pipe()
	if err != nil {
		return nil, err
	}
	out, theirOut, err := os.Pipe()
	if err != nil {
		theirIn.Close()
		in.Close()
		return nil, err
	}
	defer in.Close()
	defer out.Close()
	cmd.ExtraFiles = []*os.File{theirIn, theirOut} // Chromium reads orders from 3 and answers on 4
	err = cmd.Start()
	theirIn.Close()
	theirOut.Close()
	if err != nil {
		return nil, err
	}
	gone := make(chan struct{})
	go func() { cmd.Wait(); close(gone) }()
	defer func() { stop(); <-gone }()

	b := &tab{in: in, out: bufio.NewReader(out)}
	var got struct {
		TargetID  string `json:"targetId"`
		SessionID string `json:"sessionId"`
		ErrorText string `json:"errorText"`
		Data      []byte `json:"data"`
	}
	if err := b.do("Target.createTarget", map[string]any{"url": "about:blank"}, &got); err != nil {
		return nil, err
	}
	if err := b.do("Target.attachToTarget", map[string]any{"targetId": got.TargetID, "flatten": true}, &got); err != nil {
		return nil, err
	}
	b.session = got.SessionID
	if err := b.do("Page.navigate", map[string]any{"url": p.origin + "/f/print/" + ticket}, &got); err != nil || got.ErrorText != "" {
		return nil, errors.Join(errors.New("the print page did not open: "+got.ErrorText), err)
	}
	// The page decides when, not a clock: printing "after a while" gave half a form once in a while.
	select {
	case <-j.ready:
	case <-gone:
		return nil, errors.New("Chromium stopped")
	case <-ctx.Done():
		return nil, errors.New("the print page did not finish")
	}
	if err := b.do("Page.printToPDF", map[string]any{"printBackground": true, "preferCSSPageSize": true}, &got); err != nil {
		return nil, err
	}
	if !bytes.HasPrefix(got.Data, []byte("%PDF")) {
		return nil, errors.New("Chromium gave no PDF")
	}
	return got.Data, nil
}

// tab speaks to one page of Chromium over its pipe: JSON, each message closed by a zero byte.
type tab struct {
	in      *os.File
	out     *bufio.Reader
	session string
	n       int
}

func (t *tab) do(method string, params map[string]any, into any) error {
	t.n++
	msg := map[string]any{"id": t.n, "method": method, "params": params}
	if t.session != "" {
		msg["sessionId"] = t.session
	}
	b, err := json.Marshal(msg)
	if err != nil {
		return err
	}
	if _, err := t.in.Write(append(b, 0)); err != nil {
		return err
	}
	for {
		b, err := t.out.ReadBytes(0)
		if err != nil {
			return errors.Join(errors.New(method), err)
		}
		var a struct {
			ID     int             `json:"id"`
			Result json.RawMessage `json:"result"`
			Error  *struct {
				Message string `json:"message"`
			} `json:"error"`
		}
		if err := json.Unmarshal(b[:len(b)-1], &a); err != nil {
			return err
		}
		if a.ID != t.n {
			continue // something that happened, not our answer
		}
		if a.Error != nil {
			return errors.New(method + ": " + a.Error.Message)
		}
		return json.Unmarshal(a.Result, into)
	}
}
