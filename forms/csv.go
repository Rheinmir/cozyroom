package main

import (
	"encoding/csv"
	"encoding/json"
	"io"
	"regexp"
	"strconv"
	"strings"
)

var plainNumber = regexp.MustCompile(`^[+-]?[0-9][0-9 .,()-]*$`)

// cell stops a spreadsheet from running an answer as a formula. Numbers and phone numbers stay as they are.
func cell(s string) string {
	if s != "" && strings.ContainsRune("=+-@\t\r", rune(s[0])) && !plainNumber.MatchString(s) {
		return "'" + s
	}
	return s
}

func words(f *Form) (yes, no, other string) {
	if f.Lang == "en" {
		return "Yes", "No", "Other"
	}
	return "Có", "Không", "Khác"
}

// column texts of one question, in the same order as its headings.
func cells(f *Form, x *Item, a *Answer) []string {
	raw := a.Vals[x.ID]
	yes, no, other := words(f)
	var s string
	var n float64
	var l []string
	var ll [][]string
	switch x.Type {
	case "grid1", "gridn":
		out := make([]string, len(x.Rows))
		if x.Type == "grid1" {
			json.Unmarshal(raw, &l)
			copy(out, l)
		} else {
			json.Unmarshal(raw, &ll)
			for i := range ll {
				if i < len(out) {
					out[i] = strings.Join(ll[i], "; ")
				}
			}
		}
		return out
	case "one", "many":
		json.Unmarshal(raw, &l)
		if json.Unmarshal(a.Vals[x.ID+".other"], &s) == nil && s != "" {
			l = append(l, other+": "+s)
		}
		return []string{strings.Join(l, "; ")}
	case "table":
		json.Unmarshal(raw, &ll)
		for _, r := range ll {
			l = append(l, strings.Join(r, " | "))
		}
		return []string{strings.Join(l, "\n")}
	case "file", "sign":
		var refs []FileRef
		json.Unmarshal(raw, &refs)
		for _, r := range refs {
			l = append(l, r.Name)
		}
		return []string{strings.Join(l, "; ")}
	case "number", "scale", "stars":
		if len(raw) == 0 || json.Unmarshal(raw, &n) != nil {
			return []string{""}
		}
		return []string{strconv.FormatFloat(n, 'f', -1, 64)}
	}
	json.Unmarshal(raw, &s)
	if x.Type == "yesno" && s != "" {
		s = map[string]string{"yes": yes, "no": no}[s]
	}
	if x.Type == "datetime" {
		s = strings.Replace(s, "T", " ", 1)
	}
	return []string{s}
}

func writeCSV(w io.Writer, f *Form, list []Answer) error {
	io.WriteString(w, "\uFEFF") // Excel reads Vietnamese only with this mark
	c := csv.NewWriter(w)
	c.UseCRLF = true
	head := []string{map[bool]string{true: "Time", false: "Thời gian"}[f.Lang == "en"]}
	for i := range f.Items {
		x := &f.Items[i]
		switch {
		case layout[x.Type]:
		case x.Type == "grid1" || x.Type == "gridn":
			for _, r := range x.Rows {
				head = append(head, cell(x.Title+" · "+r))
			}
		default:
			head = append(head, cell(x.Title))
		}
	}
	c.Write(head)
	for i := range list {
		row := []string{list[i].At.In(house).Format("2006-01-02 15:04")}
		for j := range f.Items {
			if !layout[f.Items[j].Type] {
				for _, s := range cells(f, &f.Items[j], &list[i]) {
					row = append(row, cell(s))
				}
			}
		}
		c.Write(row)
	}
	c.Flush()
	return c.Error()
}
