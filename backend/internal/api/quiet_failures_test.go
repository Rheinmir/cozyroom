package api

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"testing"
)

func TestWhichLanguage(t *testing.T) {
	never := func(string) (string, float64, error) { t.Fatal("asked outside"); return "", 0, nil }
	for text, want := range map[string]string{
		"Nơi này có anh Sơn Tùng": "vi", "밤편지 아이유": "ko", "夜に駆ける YOASOBI": "ja", "月亮代表我的心": "zh-CN",
	} {
		if got := whichLanguage(text, never).Lang; got != want {
			t.Errorf("%s: %q, want %q", text, got, want)
		}
	}
	asked := 0
	refused := func(string) (string, float64, error) { asked++; return "", 0, errors.New("429") }
	if d := whichLanguage("Yellow Coldplay", refused); d.Lang != "" {
		t.Errorf("a refusal gave %q", d.Lang)
	}
	ok := func(string) (string, float64, error) { asked++; return "en", 0.9, nil }
	whichLanguage("Yellow Coldplay", ok) // a refusal is not remembered
	whichLanguage("Yellow Coldplay", ok) // an answer is
	if asked != 2 {
		t.Errorf("asked outside %d times, want 2", asked)
	}
}

func TestBookFailure(t *testing.T) {
	_, gone := listEpubPages(filepath.Join(t.TempDir(), "gone.epub"))
	broken := filepath.Join(t.TempDir(), "broken.epub")
	if err := os.WriteFile(broken, []byte("not a zip"), 0o600); err != nil {
		t.Fatal(err)
	}
	_, bad := listEpubPages(broken)
	for _, c := range []struct {
		err  error
		code int
	}{{gone, http.StatusNotFound}, {bad, http.StatusUnprocessableEntity}, {errNoSuchPage, http.StatusNotFound}, {errors.New("disk"), http.StatusInternalServerError}} {
		w := httptest.NewRecorder()
		bookFailure(w, c.err)
		if w.Code != c.code {
			t.Errorf("%v: %d, want %d", c.err, w.Code, c.code)
		}
	}
}

type refuses struct{ asked int }

func (f *refuses) RoundTrip(*http.Request) (*http.Response, error) {
	f.asked++
	return nil, errors.New("429")
}

// 26/12: three taps on "translate" for a Vietnamese song asked Google for Vietnamese, and Google refused.
func TestTranslateOnlyForeignLines(t *testing.T) {
	old, out := http.DefaultTransport, &refuses{}
	http.DefaultTransport = out
	defer func() { http.DefaultTransport = old }()

	home := []string{"作词 : Ai Đó", "Trời hôm nay đẹp lắm", "Mình cùng đi dạo phố nhé", "Oh yeah"}
	home = append(home, "Gió thổi qua hàng cây")
	got, err := translateLines(home, "vi")
	if err != nil || out.asked != 0 || !slices.Equal(got, home) {
		t.Errorf("a song in the wanted language: %v, %v, asked outside %d times", got, err, out.asked)
	}
	for lang, lines := range map[string][]string{
		"vi": {"The sky is clear today", "Let us walk through town", "Cảm ơn"}, // one line of three
		"en": {"Trời hôm nay đẹp lắm"},
	} {
		out.asked = 0
		if translateLines(lines, lang); out.asked != 1 {
			t.Errorf("%s %v: asked outside %d times, want 1", lang, lines, out.asked)
		}
	}
}
