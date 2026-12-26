package main

import (
	"bufio"
	"bytes"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

type app struct {
	t   *testing.T
	h   http.Handler
	s   *Store
	srv *server
}

func start(t *testing.T) *app {
	s, err := openStore(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	srv := newServer(s, "right", newPrinter("http://x", "false"))
	srv.owner.delay = 0
	return &app{t, srv.routes(), s, srv}
}

func (a *app) do(method, path string, body any, head ...string) *httptest.ResponseRecorder {
	var r io.Reader
	switch b := body.(type) {
	case nil:
	case []byte:
		r = bytes.NewReader(b)
	case string:
		r = strings.NewReader(b)
	default:
		j, _ := json.Marshal(b)
		r = bytes.NewReader(j)
	}
	q := httptest.NewRequest(method, path, r)
	for i := 0; i+1 < len(head); i += 2 {
		q.Header.Set(head[i], head[i+1])
	}
	w := httptest.NewRecorder()
	a.h.ServeHTTP(w, q)
	return w
}

func (a *app) own(method, path string, body any) *httptest.ResponseRecorder {
	return a.do(method, path, body, "X-Owner-Password", "right")
}

func (a *app) want(w *httptest.ResponseRecorder, code int, part string) {
	a.t.Helper()
	if w.Code != code || !strings.Contains(w.Body.String(), part) {
		a.t.Fatalf("got %d %s, want %d with %q", w.Code, w.Body.String(), code, part)
	}
}

func (a *app) make(items ...Item) Form {
	a.t.Helper()
	w := a.own("POST", "/api/forms/mine", Form{Title: "Đi chơi", Look: "tron", Lang: "vi", Way: "paper", Open: true, Items: items})
	a.want(w, 201, "")
	var f Form
	json.Unmarshal(w.Body.Bytes(), &f)
	return f
}

func num(n float64) *float64 { return &n }

func TestOwnerLock(t *testing.T) {
	a := start(t)
	f := a.make()
	id := "/api/forms/mine/" + f.ID
	for _, c := range [][2]string{{"GET", "/api/forms/mine"}, {"POST", "/api/forms/mine"}, {"GET", id}, {"PUT", id}, {"DELETE", id}, {"POST", id + "/images"},
		{"GET", id + "/answers"}, {"DELETE", id + "/answers/x"}, {"GET", id + "/csv"}, {"GET", id + "/files/x"}, {"GET", id + "/pdf"}, {"GET", "/api/forms/backups"}, {"POST", "/api/forms/backups/2026-01-01"}} {
		a.want(a.do(c[0], c[1], "{}"), 401, "owner")
	}
	for i := 0; i < 10; i++ {
		a.want(a.do("GET", "/api/forms/mine", nil, "X-Owner-Password", "bad", "CF-Connecting-IP", "9.9.9.9"), 401, "")
	}
	a.want(a.do("GET", "/api/forms/mine", nil, "X-Owner-Password", "right", "CF-Connecting-IP", "9.9.9.9"), 429, "slow")
	a.want(a.own("GET", "/api/forms/mine", nil), 200, f.ID)
	a.srv.owner.password = "" // no password in the environment: nobody comes in
	a.want(a.own("GET", "/api/forms/mine", nil), 401, "")
}

func TestSaveKeepsLinkAndRefusesOldVersion(t *testing.T) {
	a := start(t)
	f := a.make()
	if len(f.Code) < 20 {
		t.Fatal("the link can be guessed")
	}
	g := f
	g.Title, g.Code, g.ID = "Mới", "mine", "other"
	w := a.own("PUT", "/api/forms/mine/"+f.ID, g)
	a.want(w, 200, "Mới")
	a.want(w, 200, f.Code)
	a.want(a.own("PUT", "/api/forms/mine/"+f.ID, f), 409, "rev")
	f.Rev = 2
	f.Items = []Item{{ID: "../../x", Type: "short"}}
	a.want(a.own("PUT", "/api/forms/mine/"+f.ID, f), 422, "item")
	f.Items = []Item{{ID: "a", Type: "script"}}
	a.want(a.own("PUT", "/api/forms/mine/"+f.ID, f), 422, "item")
}

func TestLinkOpensAndCloses(t *testing.T) {
	a := start(t)
	f := a.make(Item{ID: "a", Type: "short", Title: "Tên"})
	link := "/api/forms/f/" + f.Code
	w := a.do("GET", link, nil)
	a.want(w, 200, "Tên")
	if strings.Contains(w.Body.String(), f.ID) || strings.Contains(w.Body.String(), "created") {
		t.Fatal("a visitor sees the owner's side of the form")
	}
	a.want(a.do("GET", "/api/forms/f/nothing", nil), 404, "gone")
	f.Open = false
	a.want(a.own("PUT", "/api/forms/mine/"+f.ID, f), 200, "")
	a.want(a.do("GET", link, nil), 410, "closed")
	a.want(a.do("POST", link, `{"vals":{"a":"An"}}`), 410, "closed")
	f.Open, f.Until, f.Rev = true, "2020-01-01", 2
	a.want(a.own("PUT", "/api/forms/mine/"+f.ID, f), 200, "")
	a.want(a.do("GET", link, nil), 410, "over")
	today := &Form{Open: true, Until: "2026-12-24"}
	if today.taking(time.Date(2026, 12, 24, 16, 59, 0, 0, time.UTC)) != "" || today.taking(time.Date(2026, 12, 24, 17, 1, 0, 0, time.UTC)) != "over" {
		t.Fatal("the last day ends at midnight, house time")
	}
}

func TestEveryKindIsCheckedAgain(t *testing.T) {
	ab := []string{"A", "B"}
	for _, c := range []struct {
		x         Item
		good, bad string // answers, one per line; a bad one ends with " > word"
	}{
		{Item{Type: "short", Need: true, Min: num(2), MaxV: num(4)}, `"Anh"`, "null > need\n\"  \" > need\n\"A\" > low\n\"Đường\" > high\n5 > form"},
		{Item{Type: "email"}, "\"a@b.vn\"\nnull\n\"\"", "\"a@b\" > form\n\"An <a@b.vn>\" > form\n\"ab.vn\" > form"},
		{Item{Type: "phone"}, "\"0912 345 678\"\n\"+84 912-345-678\"", "\"09\" > form\n\"call me\" > form"},
		{Item{Type: "link"}, `"https://a.vn/x"`, "\"javascript:alert(1)\" > form\n\"a.vn\" > form"},
		{Item{Type: "number", Min: num(1), MaxV: num(9)}, "1\n8.5", "0 > low\n10 > high\n\"5\" > form"},
		{Item{Type: "one", Opts: ab, Need: true}, `["A"]`, "null > need\n[] > need\n[\"A\",\"B\"] > form\n[\"C\"] > form"},
		{Item{Type: "many", Opts: ab, Min: num(2)}, "[\"A\",\"B\"]\n[]", "[\"A\"] > few\n[\"A\",\"A\"] > form"},
		{Item{Type: "many", Opts: ab, MaxV: num(1)}, `["A"]`, `["A","B"] > many`},
		{Item{Type: "drop", Opts: ab}, `"B"`, `"C" > form`},
		{Item{Type: "yesno"}, `"yes"`, `"maybe" > form`},
		{Item{Type: "scale", Max: 10}, "1\n10", "0 > form\n11 > form\n2.5 > form"},
		{Item{Type: "stars"}, "5", "6 > form"},
		{Item{Type: "grid1", Rows: ab, Cols: []string{"1", "2"}, Need: true}, `["1","2"]`, "[\"1\",\"\"] > rows\n[\"3\",\"1\"] > form\n[\"1\",\"1\",\"1\"] > form"},
		{Item{Type: "gridn", Rows: ab, Cols: []string{"1", "2"}}, `[["1","2"],[]]`, `[["9"]] > form`},
		{Item{Type: "date"}, `"2028-02-29"`, `"2027-02-29" > form`},
		{Item{Type: "time"}, `"23:59"`, `"24:00" > form`},
		{Item{Type: "datetime"}, `"2026-12-24T08:30"`, `"2026-12-24" > form`},
		{Item{Type: "table", Cols: []string{"Món", "Số"}, Kinds: []string{"text", "number"}, Need: true}, `[["Cơm","2"],["",""]]`, "[[\"\",\"\"]] > need\n[[\"Cơm\",\"hai\"]] > cell\n[[\"a\",\"1\",\"x\"]] > form"},
		{Item{Type: "file", Need: true}, `[{"id":"known"}]`, "[{\"id\":\"../form\"}] > file\n[] > need"},
	} {
		c.x.ID = "q"
		f := &Form{Items: []Item{c.x}}
		file := func(id string) (FileRef, bool) { return FileRef{ID: id, Name: "x.pdf"}, id == "known" }
		for _, v := range strings.Split(c.good, "\n") {
			if _, bad := checkAnswers(f, map[string]json.RawMessage{"q": json.RawMessage(v)}, file); len(bad) > 0 {
				t.Errorf("%s %s refused: %v", c.x.Type, v, bad)
			}
		}
		for _, v := range strings.Split(c.bad, "\n") {
			v, why, _ := strings.Cut(v, " > ")
			if _, bad := checkAnswers(f, map[string]json.RawMessage{"q": json.RawMessage(v)}, file); bad["q"] != why {
				t.Errorf("%s %s: got %q, want %q", c.x.Type, v, bad["q"], why)
			}
		}
	}
	f := &Form{Items: []Item{{ID: "q", Type: "one", Opts: ab, Other: true, Need: true}}}
	out, bad := checkAnswers(f, map[string]json.RawMessage{"q.other": json.RawMessage(`"Khác nữa"`), "extra": json.RawMessage(`1`)}, nil)
	if len(bad) > 0 || string(out["q.other"]) != `"Khác nữa"` || out["extra"] != nil {
		t.Fatal("other, or a value nobody asked for", out, bad)
	}
}

func TestAnswersAreTheOwners(t *testing.T) {
	a := start(t)
	f := a.make(Item{ID: "a", Type: "short", Title: "Tên", Need: true}, Item{ID: "p", Type: "phone", Title: "Số"})
	link := "/api/forms/f/" + f.Code
	a.want(a.do("POST", link, `{"vals":{}}`), 422, `"a":"need"`)
	a.want(a.do("POST", link, `{"vals":{"a":"=cmd|x","p":"+84912345678"}}`), 201, "ok")
	for _, p := range []string{link + "/answers", "/api/forms/f/" + f.ID, "/api/forms/f/" + f.ID + "/answers"} {
		if w := a.do("GET", p, nil); w.Code != 404 {
			t.Fatalf("%s answers a visitor: %d", p, w.Code)
		}
	}
	w := a.own("GET", "/api/forms/mine/"+f.ID+"/csv", nil)
	a.want(w, 200, "'=cmd|x,+84912345678")
	if !strings.HasPrefix(w.Header().Get("Content-Disposition"), "attachment") {
		t.Fatal("the table opens in the app")
	}
	l, _ := a.s.Answers(f.ID)
	a.want(a.own("DELETE", "/api/forms/mine/"+f.ID+"/answers/"+l[0].ID, nil), 204, "")
	if l, _ = a.s.Answers(f.ID); len(l) != 0 {
		t.Fatal("still there")
	}
}

func TestFiles(t *testing.T) {
	a := start(t)
	f := a.make(Item{ID: "f", Type: "file"})
	up := "/api/forms/f/" + f.Code + "/files?name="
	pdf := append([]byte("%PDF-1.4\n"), bytes.Repeat([]byte("x"), 900)...)
	a.want(a.do("POST", up+"a.html", "<html><script>"), 415, "kind")
	a.want(a.do("POST", up+"a.pdf", "<html><script>"), 415, "kind")
	a.want(a.do("POST", up+"big.pdf", append(pdf, make([]byte, maxFile)...)), 413, "big")
	w := a.do("POST", up+"..%2F..%2Fform.pdf", pdf)
	a.want(w, 201, `"name":"form.pdf"`)
	var ref FileRef
	json.Unmarshal(w.Body.Bytes(), &ref)
	a.want(a.do("POST", "/api/forms/f/"+f.Code, `{"vals":{"f":[{"id":"`+ref.ID+`","name":"evil.exe"}]}}`), 201, "")
	w = a.own("GET", "/api/forms/mine/"+f.ID+"/files/"+ref.ID, nil)
	if w.Code != 200 || w.Header().Get("Content-Type") != "application/octet-stream" || !strings.Contains(w.Header().Get("Content-Disposition"), "form.pdf") || w.Header().Get("X-Content-Type-Options") != "nosniff" {
		t.Fatal(w.Code, w.Header())
	}
	a.want(a.do("GET", "/api/forms/f/"+f.Code+"/images/"+ref.ID, nil), 404, "")
	other := a.make(Item{ID: "a", Type: "short"})
	a.want(a.do("POST", "/api/forms/f/"+other.Code+"/files?name=a.pdf", pdf), 400, "file")

	lost := a.do("POST", up+"lost.pdf", pdf) // uploaded, never sent
	json.Unmarshal(lost.Body.Bytes(), &ref)
	a.s.Sweep(time.Now())
	if _, ok := a.s.File(f.ID, ref.ID); !ok {
		t.Fatal("swept while the visitor is still writing")
	}
	a.s.Sweep(time.Now().Add(7 * time.Hour))
	if l, _ := filepath.Glob(a.s.data(f.ID, "files", "*")); len(l) != 2 || a.s.used != int64(len(pdf)) {
		t.Fatal("sweep keeps the sent file only", l, a.s.used)
	}
	old := maxBytes
	maxBytes = 100
	defer func() { maxBytes = old }()
	a.want(a.do("POST", up+"a.pdf", pdf), 507, "full")
}

func TestTooManyAnswers(t *testing.T) {
	a := start(t)
	f := a.make(Item{ID: "a", Type: "short"})
	send := func(ip string) int {
		return a.do("POST", "/api/forms/f/"+f.Code, `{"vals":{"a":"x"}}`, "CF-Connecting-IP", ip).Code
	}
	for i := 0; i < 30; i++ {
		if send("1.1.1.1") != 201 {
			t.Fatal("stopped too early")
		}
	}
	if send("1.1.1.1") != 429 || send("2.2.2.2") != 201 {
		t.Fatal("the limit is per visitor")
	}
}

func TestBackupComesBack(t *testing.T) {
	a := start(t)
	f := a.make(Item{ID: "a", Type: "short"})
	a.want(a.do("POST", "/api/forms/f/"+f.Code, `{"vals":{"a":"giữ"}}`), 201, "")
	day := time.Date(2026, 12, 1, 3, 0, 0, 0, time.UTC)
	for i := 0; i < 20; i++ {
		if err := a.s.Backup(day.AddDate(0, 0, i)); err != nil {
			t.Fatal(err)
		}
	}
	a.want(a.own("GET", "/api/forms/backups", nil), 200, `["2026-12-07"`)
	if l, _ := os.ReadDir(filepath.Join(a.s.root, "backup")); len(l) != 14 {
		t.Fatal("copies kept:", len(l))
	}
	f.Title = "Hỏng"
	a.want(a.own("PUT", "/api/forms/mine/"+f.ID, f), 200, "")
	a.want(a.own("DELETE", "/api/forms/mine/"+f.ID, nil), 204, "")
	a.want(a.do("GET", "/api/forms/f/"+f.Code, nil), 404, "")
	a.want(a.own("POST", "/api/forms/backups/2026-12-20", nil), 204, "")
	a.want(a.do("GET", "/api/forms/f/"+f.Code, nil), 200, "Đi chơi")
	a.want(a.own("GET", "/api/forms/mine/"+f.ID+"/answers", nil), 200, "giữ")
	a.want(a.own("POST", "/api/forms/backups/2020-01-01", nil), 400, "") // no such day
	if s, err := openStore(a.s.root); err != nil || s.code[f.Code] != f.ID {
		t.Fatal("a restart forgets", err)
	}
}

func TestFailureCarriesTheIDOfTheTap(t *testing.T) {
	var out bytes.Buffer
	log.SetOutput(&out)
	defer log.SetOutput(os.Stderr)
	const id = "0af7651916cd43dd8448eb211c80319c"
	h := traced(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { fail(w, errors.New("disk is gone")) }))
	for _, parent := range []string{"00-" + id + "-0000000000000001-01", "", "someone's own words"} {
		r := httptest.NewRequest("GET", "/", nil)
		r.Header.Set("traceparent", parent)
		h.ServeHTTP(httptest.NewRecorder(), r)
	}
	if s := out.String(); strings.Count(s, "trace=") != 1 || !strings.Contains(s, "error: trace="+id+" disk is gone") || strings.Contains(s, "own words") {
		t.Fatal(s)
	}
}

// A stand-in for Chromium: this test program itself, started again with FAKE_CHROMIUM set.
func TestMain(m *testing.M) {
	how := os.Getenv("FAKE_CHROMIUM")
	if how == "" {
		os.Exit(m.Run())
	}
	in, out := bufio.NewReader(os.NewFile(3, "in")), os.NewFile(4, "out")
	for {
		b, err := in.ReadBytes(0)
		if err != nil {
			os.Exit(0)
		}
		var q struct {
			ID     int            `json:"id"`
			Method string         `json:"method"`
			Params map[string]any `json:"params"`
		}
		json.Unmarshal(b[:len(b)-1], &q)
		fmt.Fprintf(out, `{"method":"Page.somethingElse"}`+"\x00")
		res := `{}`
		switch q.Method {
		case "Target.createTarget":
			res = `{"targetId":"t"}`
		case "Target.attachToTarget":
			res = `{"sessionId":"s"}`
		case "Page.navigate":
			at := strings.Replace(q.Params["url"].(string), "/f/print/", "/api/forms/print/", 1)
			r, err := http.Get(at)
			if err != nil {
				os.Exit(1)
			}
			body, _ := io.ReadAll(r.Body)
			if !strings.Contains(string(body), `"mode":"ink"`) {
				os.Exit(1)
			}
			if how == "dies" {
				os.Exit(1)
			}
			if how == "ok" {
				http.Post(at, "", nil)
			}
		case "Page.printToPDF":
			res = `{"data":"` + base64.StdEncoding.EncodeToString([]byte("%PDF-1")) + `"}`
		}
		fmt.Fprintf(out, `{"id":%d,"result":%s}`+"\x00", q.ID, res)
	}
}

func TestPDF(t *testing.T) {
	a := start(t)
	f := a.make(Item{ID: "a", Type: "short"})
	ts := httptest.NewServer(a.h)
	defer ts.Close()
	a.srv.print.bin, a.srv.print.origin = os.Args[0], ts.URL
	run := func(how string) *httptest.ResponseRecorder {
		t.Setenv("FAKE_CHROMIUM", how)
		return a.own("GET", "/api/forms/mine/"+f.ID+"/pdf", nil)
	}
	a.want(run("ok"), 200, "%PDF")
	a.want(run("dies"), 500, "")
	a.srv.print.wait = 300 * time.Millisecond
	a.want(run("never ready"), 500, "") // half a form is worse than none
	if len(a.srv.print.jobs) != 0 {
		t.Fatal("tickets stay valid after the print")
	}
	a.want(a.do("GET", "/api/forms/print/nothing", nil), 404, "")
}
