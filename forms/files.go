package main

import (
	"bytes"
	"net/http"
	"path/filepath"
	"strings"
	"unicode"
)

const maxFile = 10 << 20

var cfb = []byte{0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1} // .doc .xls .ppt

// fileKinds: the endings a visitor may send, and what the first bytes must look like. The ending alone proves nothing.
var fileKinds = map[string]func(b []byte) bool{}

func init() {
	is := func(want string) func([]byte) bool {
		return func(b []byte) bool { return strings.HasPrefix(http.DetectContentType(b), want) }
	}
	add := func(f func([]byte) bool, ext ...string) {
		for _, e := range ext {
			fileKinds[e] = f
		}
	}
	add(is("image/jpeg"), ".jpg", ".jpeg")
	add(is("image/png"), ".png")
	add(is("image/webp"), ".webp")
	add(is("image/gif"), ".gif")
	add(func(b []byte) bool { return len(b) > 12 && string(b[4:8]) == "ftyp" }, ".heic", ".heif")
	add(is("application/pdf"), ".pdf")
	add(is("application/zip"), ".docx", ".xlsx", ".pptx", ".odt", ".ods", ".odp")
	add(func(b []byte) bool { return bytes.HasPrefix(b, cfb) }, ".doc", ".xls", ".ppt")
	add(is("text/plain"), ".txt", ".csv")
}

func fileOK(name string, head []byte) bool {
	f, ok := fileKinds[strings.ToLower(filepath.Ext(name))]
	return ok && f(head)
}

// cleanName keeps the last part of a path and drops what could break a header or a folder.
func cleanName(s string) string {
	s = s[strings.LastIndexAny(s, `/\`)+1:]
	s = strings.Map(func(r rune) rune {
		if unicode.IsControl(r) || !unicode.IsPrint(r) || strings.ContainsRune(`"<>|:*?`, r) {
			return -1
		}
		return r
	}, s)
	s = strings.TrimLeft(strings.TrimSpace(s), ".")
	if r := []rune(s); len(r) > 120 {
		ext := filepath.Ext(s)
		if len(ext) > 6 {
			ext = ""
		}
		s = string(r[:110]) + ext
	}
	return s
}
