package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"unicode"
)

// Where the shell of each block of the diagrams stands. The names are the parts of frontend/src/diagrams/model.ts
// (fe-static.mjs compares the two); a person and the world outside have none. "" = a folder of the machine itself.
var blocks = map[string]string{
	"tunnel": "deploy/cloudflared -c cloudflared",
	"web":    "deploy/frontend",
	"music":  "deploy/backend",
	"gate":   "deploy/db-adapter",
	"store":  "statefulset/postgres",
	"spare":  "statefulset/postgres-standby -c postgres",
	"fetch":  "deploy/cloak-proxy",
	"watch":  "deploy/postgres-failover",
	"forms":  "deploy/forms",
	"trace":  "deploy/trace",
	"agents": "deploy/agents",
	"news":   "",
	"disk":   "",
}

const idle = 30 * 60 // seconds without a key pressed

// line is typed into a fresh shell of the machine. It watches when the terminal was last read from, which is when a key
// was last pressed, and hangs up after half an hour. $$ is this shell; $PPID would be the service that holds every session.
// A block that is down has nothing to stand in: then the machine itself, with the reason on the screen.
func line(where string) string {
	in := "bash"
	if where != "" {
		k := "kubectl exec -n cozyroom-k8s "
		in = fmt.Sprintf("if %s%s -- true; then %s-it %s -- sh; else kubectl get pods -n cozyroom-k8s; bash; fi", k, where, k, where)
	}
	return fmt.Sprintf(`exec bash -c 't=$(tty); (while sleep 20; do [ $(($(date +%%s)-$(stat -c %%X "$t"))) -lt %d ] || kill -HUP $$; done) & clear; %s'`, idle, in)
}

// a title is one short line of plain words
func title(s string) string {
	s = strings.Map(func(r rune) rune {
		if unicode.IsControl(r) {
			return -1
		}
		return r
	}, strings.TrimSpace(s))
	if r := []rune(s); len(r) > 60 {
		s = string(r[:60])
	}
	return s
}

func (d *door) enter(w http.ResponseWriter, r *http.Request, p pass) {
	block := r.PathValue("block")
	where, ok := blocks[block]
	if !ok {
		no(w, 404, "not here")
		return
	}
	var in struct{ Label string }
	json.NewDecoder(http.MaxBytesReader(w, r.Body, 4<<10)).Decode(&in)
	name := title(in.Label)
	if name == "" {
		name = block
	}
	ctx := r.Context()
	ask := func(method, path string, body, into any) bool {
		a, err := d.ask(ctx, p, method, path, body)
		if err != nil || a.code != 200 || into != nil && json.Unmarshal(a.body, into) != nil {
			if err != nil || a.code != 401 {
				no(w, http.StatusBadGateway, "down")
			} else {
				no(w, 401, "login")
			}
			return false
		}
		return true
	}
	var ms []struct {
		ID, Name string
		Online   bool
	}
	if !ask("GET", "/api/machines", nil, &ms) {
		return
	}
	at := ""
	for _, m := range ms {
		if m.Online && strings.EqualFold(m.Name, d.home) {
			at = m.ID
		}
	}
	if at == "" {
		no(w, http.StatusServiceUnavailable, "home")
		return
	}
	type session struct {
		ID, Agent, Title string
		Alive            bool
	}
	var open []session
	if !ask("GET", "/api/m/"+at+"/sessions", nil, &open) {
		return
	}
	for _, s := range open { // the one from a moment ago, not a second one
		if s.Alive && s.Agent == "shell" && s.Title == name {
			say(w, 200, map[string]string{"machine": at, "session": s.ID})
			return
		}
	}
	dir := d.dirs[""]
	if where == "" {
		dir = d.dirs[block]
	}
	var s session
	if !ask("POST", "/api/m/"+at+"/sessions", map[string]string{"agent": "shell", "cwd": dir}, &s) {
		return
	}
	if !ask("POST", "/api/m/"+at+"/sessions/"+s.ID+"/input", map[string]any{"text": line(where), "enter": true}, nil) ||
		!ask("POST", "/api/m/"+at+"/call/sessions.rename", map[string]string{"session": s.ID, "title": name}, nil) {
		return
	}
	say(w, 200, map[string]string{"machine": at, "session": s.ID})
}
