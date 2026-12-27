package main

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestTexts(t *testing.T) {
	a, at := start(t), "/api/forms/texts/diagram-rules"
	get := func() (x Text) {
		w := a.do("GET", at, nil)
		if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &x) != nil {
			t.Fatalf("get: %d %s", w.Code, w.Body)
		}
		return
	}
	if x := get(); x.Text != "" || x.At != "" {
		t.Fatalf("nothing written yet, but %+v", x)
	}
	if w := a.do("PUT", at, Text{Text: "x"}); w.Code != 401 || get().Text != "" {
		t.Fatalf("a stranger wrote: %d", w.Code)
	}
	if w := a.own("PUT", at, Text{Text: "  ## Luật\n\n- một \n"}); w.Code != 200 || get().Text != "## Luật\n\n- một" {
		t.Fatalf("write: %d %+v", w.Code, get())
	}
	one := get()
	// a change made from an older one does not wipe out the newer
	if w := a.own("PUT", at, Text{Text: "cũ"}); w.Code != 409 || get() != one {
		t.Fatalf("an older page wrote over a newer: %d", w.Code)
	}
	// back to the words of the page, and what was there is still kept
	if w := a.own("PUT", at, Text{At: one.At}); w.Code != 200 || get().Text != "" {
		t.Fatalf("back: %d", w.Code)
	}
	if l, err := a.s.texts("diagram-rules"); err != nil || len(l) != 2 || l[1] != one {
		t.Fatalf("the old words are lost: %v %v", l, err)
	}
	if w := a.own("PUT", at, Text{At: get().At, Text: strings.Repeat("a", maxWords+1)}); w.Code != 413 {
		t.Fatalf("too long: %d", w.Code)
	}
	for i := 0; i < oldTexts+5; i++ {
		a.own("PUT", at, Text{At: get().At, Text: strings.Repeat("b", i+1)})
	}
	if l, _ := a.s.texts("diagram-rules"); len(l) != oldTexts {
		t.Fatalf("%d kept", len(l))
	}
	if a.do("GET", "/api/forms/texts/other", nil).Code != 404 || a.own("PUT", "/api/forms/texts/other", Text{Text: "x"}).Code != 404 {
		t.Fatal("any name will do")
	}
}
