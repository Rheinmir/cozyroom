package api

import (
	"encoding/binary"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// A browser that finds a cover picture in front of the music reads 5 MB of the file before it plays the first sound: 21 s on a
// line of 250 KB/s, 0.5 s without the picture (measured 27/12/2026). The app shows the cover from elsewhere, so the picture is
// left out on the way. The file itself is never touched.

// song is a file whose front is replaced: head, then the file from `from` on.
type song struct {
	f          *os.File
	head       []byte
	from, size int64 // where the music begins in the file, how long the whole answer is
	at         int64
}

func (s *song) Seek(off int64, whence int) (int64, error) {
	switch whence {
	case io.SeekCurrent:
		off += s.at
	case io.SeekEnd:
		off += s.size
	}
	if off < 0 {
		return 0, fmt.Errorf("seek before the beginning")
	}
	s.at = off
	return off, nil
}

func (s *song) Read(p []byte) (int, error) {
	if s.at >= s.size {
		return 0, io.EOF
	}
	h := int64(len(s.head))
	if s.at < h {
		n := copy(p, s.head[s.at:])
		s.at += int64(n)
		return n, nil
	}
	n, err := s.f.ReadAt(p, s.at-h+s.from)
	s.at += int64(n)
	if n > 0 {
		err = nil
	}
	return n, err
}

const maxHead = 1 << 20 // what is kept of the front: names, seek table; anything bigger is a file we do not understand

// withoutPicture gives the front a file should have, and where its music begins. ok is false when the file is better sent as it is.
func withoutPicture(f io.ReaderAt, ext string) (head []byte, from int64, ok bool) {
	b := make([]byte, 10)
	if _, err := f.ReadAt(b, 0); err != nil {
		return nil, 0, false
	}
	switch ext {
	case ".mp3":
		if string(b[:3]) != "ID3" || (b[6]|b[7]|b[8]|b[9])&0x80 != 0 {
			return nil, 0, false
		}
		from = 10 + int64(b[6])<<21 + int64(b[7])<<14 + int64(b[8])<<7 + int64(b[9])
		if b[5]&0x10 != 0 {
			from += 10
		}
		// the tag must end where a frame of music begins, or it is not what it says
		if _, err := f.ReadAt(b[:2], from); err != nil || b[0] != 0xFF || b[1]&0xE0 != 0xE0 {
			return nil, 0, false
		}
		return nil, from, true
	case ".flac":
		if string(b[:4]) != "fLaC" {
			return nil, 0, false
		}
		head = append(head, b[:4]...)
		last, picture := -1, false
		for at, n := int64(4), 0; n < 200; n++ {
			if _, err := f.ReadAt(b[:4], at); err != nil {
				return nil, 0, false
			}
			kind, size := b[0]&0x7F, int64(binary.BigEndian.Uint32(b[:4])&0xFFFFFF)
			if kind == 6 {
				picture = true
			} else if kind != 1 { // 1 = empty space
				if int64(len(head))+size > maxHead {
					return nil, 0, false
				}
				last = len(head)
				head = append(head, kind, b[1], b[2], b[3])
				block := make([]byte, size)
				if _, err := f.ReadAt(block, at+4); err != nil {
					return nil, 0, false
				}
				head = append(head, block...)
			}
			at += 4 + size
			if b[0]&0x80 != 0 {
				if last < 0 || !picture {
					return nil, 0, false
				}
				if _, err := f.ReadAt(b[:2], at); err != nil || b[0] != 0xFF || b[1]&0xFC != 0xF8 {
					return nil, 0, false
				}
				head[last] |= 0x80
				return head, at, true
			}
		}
	}
	return nil, 0, false
}

// serveSong answers like http.ServeFile, without the picture in front.
func serveSong(w http.ResponseWriter, r *http.Request, path string) {
	f, err := os.Open(path)
	if err != nil {
		http.ServeFile(w, r, path)
		return
	}
	defer f.Close()
	st, err := f.Stat()
	head, from, ok := withoutPicture(f, strings.ToLower(filepath.Ext(path)))
	if err != nil || !ok {
		http.ServeFile(w, r, path)
		return
	}
	s := &song{f: f, head: head, from: from, size: int64(len(head)) + st.Size() - from}
	// a browser may still hold pieces of the file as it was: other name and time, so that the two are never put together
	w.Header().Set("ETag", fmt.Sprintf(`"s1-%x-%x"`, st.Size(), st.ModTime().UnixNano()))
	http.ServeContent(w, r, path, st.ModTime().Add(time.Second), s)
}
