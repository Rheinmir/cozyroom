package api

import (
	"strings"
	"sync"
)

// letters that only Vietnamese has
const viOnly = "ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ"

// languageByLetters tells the language when the letters alone settle it, so
// that no outside service has to be asked. "" = the letters do not settle it.
func languageByLetters(text string) string {
	han := false
	for _, c := range strings.ToLower(text) {
		switch {
		case strings.ContainsRune(viOnly, c):
			return "vi"
		case c >= 0xAC00 && c <= 0xD7A3:
			return "ko"
		case c >= 0x3041 && c <= 0x30FA:
			return "ja"
		case c >= 0x4E00 && c <= 0x9FFF:
			han = true
		}
	}
	if han {
		return "zh-CN"
	}
	return ""
}

// mostlyIn: the letters of more than half of the lines say they are in lang already.
func mostlyIn(lang string, lines []string) bool {
	n := 0
	for _, l := range lines {
		if languageByLetters(l) == lang {
			n++
		}
	}
	return n*2 > len(lines)
}

type detected struct {
	Lang       string  `json:"lang"`
	Confidence float64 `json:"confidence"`
}

// detectCache remembers what the outside service said: the same song asks the
// same question each time it plays, and the service refuses who asks too often.
type detectCache struct {
	mu   sync.Mutex
	seen map[string]detected
}

const detectKeep = 5000

func (c *detectCache) get(text string) (detected, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	d, ok := c.seen[text]
	return d, ok
}

func (c *detectCache) put(text string, d detected) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.seen == nil || len(c.seen) >= detectKeep {
		c.seen = map[string]detected{}
	}
	c.seen[text] = d
}

var languages detectCache

// whichLanguage answers for sure or says it does not know (Lang ""). Not
// knowing is no failure for the visitor: the song simply gets no translation
// by itself. ask is detectLanguage; its own failure is a step of the trace.
func whichLanguage(text string, ask func(string) (string, float64, error)) detected {
	if l := languageByLetters(text); l != "" {
		return detected{l, 1}
	}
	if d, ok := languages.get(text); ok {
		return d
	}
	lang, sure, err := ask(text)
	if err != nil {
		return detected{}
	}
	d := detected{lang, sure}
	languages.put(text, d)
	return d
}
