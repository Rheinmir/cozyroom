package api

import (
	"bytes"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func block(kind byte, last bool, b []byte) []byte {
	if last {
		kind |= 0x80
	}
	return append([]byte{kind, byte(len(b) >> 16), byte(len(b) >> 8), byte(len(b))}, b...)
}

func TestSongGoesWithoutItsPicture(t *testing.T) {
	music := append([]byte{0xFF, 0xF8, 1, 2}, bytes.Repeat([]byte("music"), 5000)...)
	info, names, picture := bytes.Repeat([]byte{7}, 34), []byte("names"), bytes.Repeat([]byte{9}, 300_000)
	cat := func(l ...[]byte) []byte { return bytes.Join(l, nil) }
	mp3 := append([]byte{0xFF, 0xFB, 0x90, 0}, bytes.Repeat([]byte("sound"), 900)...)
	tag := append([]byte{'I', 'D', '3', 3, 0, 0, 0, 0, 0x7D, 0}, make([]byte, 0x7D<<7)...)
	for _, c := range []struct {
		name       string
		file, want []byte
	}{
		{"picture.flac", cat([]byte("fLaC"), block(0, false, info), block(6, false, picture), block(4, false, names), block(1, true, make([]byte, 99)), music),
			cat([]byte("fLaC"), block(0, false, info), block(4, true, names), music)},
		{"plain.flac", cat([]byte("fLaC"), block(0, false, info), block(4, true, names), music), nil},
		{"odd.flac", cat([]byte("fLaC"), block(0, false, info), block(6, true, picture), []byte("no music here")), nil},
		{"cut.flac", cat([]byte("fLaC"), block(0, false, info), block(6, false, picture)[:50]), nil},
		{"tag.mp3", cat(tag, mp3), mp3},
		{"plain.mp3", mp3, nil},
		{"odd.mp3", cat(tag, []byte("no music here")), nil},
		{"song.wav", []byte("RIFF....WAVE"), nil},
	} {
		if c.want == nil {
			c.want = c.file
		}
		p := filepath.Join(t.TempDir(), c.name)
		os.WriteFile(p, c.file, 0o600)
		ask := func(rng string) *httptest.ResponseRecorder {
			r, w := httptest.NewRequest("GET", "/stream/x", nil), httptest.NewRecorder()
			if rng != "" {
				r.Header.Set("Range", rng)
			}
			serveSong(w, r, p)
			return w
		}
		if w := ask(""); w.Code != 200 || !bytes.Equal(w.Body.Bytes(), c.want) {
			t.Errorf("%s: %d, %d bytes, want %d", c.name, w.Code, w.Body.Len(), len(c.want))
		}
		if len(c.want) < 100 {
			continue
		}
		// a piece across the seam, and the end
		if w := ask("bytes=20-79"); w.Code != 206 || !bytes.Equal(w.Body.Bytes(), c.want[20:80]) {
			t.Errorf("%s: a piece: %d", c.name, w.Code)
		}
		if w := ask("bytes=-50"); w.Code != 206 || !bytes.Equal(w.Body.Bytes(), c.want[len(c.want)-50:]) {
			t.Errorf("%s: the end: %d", c.name, w.Code)
		}
	}
}
