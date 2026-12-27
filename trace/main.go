// The trace service: keeps what happened in the house, from the finger to the database, and says where it broke.
// It only reads. Nothing in the house calls it for its own work, so the house runs the same without it.
package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"
	_ "time/tzdata"
)

func env(k, d string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return d
}

func main() {
	zone, err := time.LoadLocation(env("TRACE_ZONE", "Asia/Ho_Chi_Minh"))
	if err != nil {
		log.Fatal(err)
	}
	dir := env("TRACE_DIR", "/data")
	k, err := openKeep(dir, zone, time.Now)
	if err != nil {
		log.Fatal(err)
	}
	pw := os.Getenv("COZYROOM_OWNER_PASSWORD")
	if pw == "" {
		log.Print("COZYROOM_OWNER_PASSWORD is not set: every owner request is refused")
	}
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, os.Interrupt)
	defer stop()

	parts := func() ([]Part, int64) { return nil, 1 } // without a cluster there is nothing to see, and it says so
	var w *Watch
	var h looker
	if c, err := inCluster(); err != nil {
		log.Printf("no logs are read: %v", err)
		w = newWatch(dir, env("TRACE_APP", "http://frontend"), k, parts, time.Now)
	} else {
		r := newReader(c, filepath.Join(dir, "place.json"), func(m Mark) { w.came(m); k.Add(m) }) // w is set below, before anything is read
		parts, h = r.state, c
		w = newWatch(dir, env("TRACE_APP", "http://frontend"), k, parts, time.Now)
		go r.run(ctx)
		defer r.save()
	}
	w.run(ctx)
	go func() {
		for ctx.Err() == nil {
			time.Sleep(3 * time.Second)
			k.Settle()
			k.Tidy()
		}
	}()
	web := newServer(k, w, parts, pw)
	web.house = h
	srv := &http.Server{Addr: env("TRACE_ADDR", ":8091"), Handler: web.routes(),
		ReadHeaderTimeout: 10 * time.Second, ReadTimeout: 30 * time.Second, WriteTimeout: time.Minute, IdleTimeout: time.Minute}
	go func() { <-ctx.Done(); srv.Close() }()
	log.Printf("trace on %s, %d marks of the last day, %d issues", srv.Addr, len(k.last), len(k.issues))
	if err := srv.ListenAndServe(); err != http.ErrServerClosed {
		log.Fatal(err)
	}
	k.mu.Lock()
	k.dirty = true
	k.mu.Unlock()
	k.Tidy()
}
