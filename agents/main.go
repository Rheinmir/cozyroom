package main

import (
	"log"
	"net/http"
	"net/url"
	"os"
	"time"
)

// The narrow door from cozyroom to AGs, where the agents of the house run (llmwiki: 271226-agents-room-be-fe).
// It lets through a short list of things and nothing else, asks for the password of AGs itself, and keeps no key:
// where the hub is comes from the Secret cozyroom-agents, who may come in is decided by the hub.
func env(k, d string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return d
}

func main() {
	hub, err := url.Parse(os.Getenv("AGENTS_HUB"))
	if err != nil || hub.Host == "" {
		log.Print("AGENTS_HUB is not set: the door stays shut")
		hub = nil
	}
	d := newDoor(hub, env("AGENTS_HOME", ""), time.Now)
	d.dirs = map[string]string{"": env("AGENTS_DIR", "/"), "news": env("AGENTS_NEWS", "/"), "disk": env("AGENTS_DISK", "/")}
	// no WriteTimeout: a live line stays open for hours, and ends with the login that opened it
	srv := &http.Server{Addr: env("AGENTS_ADDR", ":8092"), Handler: d.routes(), ReadHeaderTimeout: 10 * time.Second, IdleTimeout: time.Minute}
	log.Printf("agents on %s", srv.Addr)
	log.Fatal(srv.ListenAndServe())
}
