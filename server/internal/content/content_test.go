package content

import (
	"encoding/json"
	"io"
	"log/slog"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// samplePath is a frozen copy of the original sample content, so these tests do not change when
// the site's own content (sitePath) is edited.
const (
	samplePath = "testdata/portfolio.json"
	sitePath   = "../../../content/portfolio.json"
)

// sample returns the sample content as a generic map, so a test can break one field.
func sample(t *testing.T) map[string]any {
	t.Helper()
	raw, err := os.ReadFile(samplePath)
	if err != nil {
		t.Fatalf("read sample: %v", err)
	}
	var m map[string]any
	if err := json.Unmarshal(raw, &m); err != nil {
		t.Fatalf("sample is not JSON: %v", err)
	}
	return m
}

func encode(t *testing.T, m map[string]any) []byte {
	t.Helper()
	b, err := json.Marshal(m)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func firstProject(m map[string]any) map[string]any {
	return m["projects"].([]any)[0].(map[string]any)
}

func quietLogger() *slog.Logger { return slog.New(slog.NewTextHandler(io.Discard, nil)) }

func TestTheSiteContentIsValid(t *testing.T) {
	raw, err := os.ReadFile(sitePath)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := Parse(raw); err != nil {
		t.Fatalf("content/portfolio.json has errors: %v", err)
	}
}

func TestParseAcceptsSample(t *testing.T) {
	raw, err := os.ReadFile(samplePath)
	if err != nil {
		t.Fatal(err)
	}
	p, err := Parse(raw)
	if err != nil {
		t.Fatalf("sample should be valid, got: %v", err)
	}
	if got := len(p.Projects); got != 4 {
		t.Errorf("projects = %d, want 4", got)
	}
	if p.Projects[1].ID != "payment" {
		t.Errorf("second project id = %q, want payment", p.Projects[1].ID)
	}
}

func TestParseRejectsInvalidContent(t *testing.T) {
	cases := []struct {
		name    string
		mutate  func(m map[string]any)
		wantErr string
	}{
		{"misspelled field", func(m map[string]any) { m["profile"].(map[string]any)["nmae"] = "x" }, "nmae"},
		{"empty name", func(m map[string]any) { m["profile"].(map[string]any)["name"] = " " }, "profile.name"},
		{"duplicate project id", func(m map[string]any) {
			m["projects"].([]any)[1].(map[string]any)["id"] = "chat"
		}, "chat"},
		{"empty project id", func(m map[string]any) { firstProject(m)["id"] = "" }, "id"},
		{"empty project title", func(m map[string]any) { firstProject(m)["title"] = "" }, "title"},
		{"javascript link", func(m map[string]any) {
			firstProject(m)["links"] = []any{map[string]any{"label": "x", "url": "javascript:alert(1)"}}
		}, "javascript:alert(1)"},
		{"javascript cover", func(m map[string]any) { firstProject(m)["cover"] = "javascript:alert(1)" }, "cover"},
		{"data image in gallery", func(m map[string]any) {
			firstProject(m)["images"] = []any{"data:text/html,hi"}
		}, "images"},
		{"plain http image, blocked by the page's CSP", func(m map[string]any) { firstProject(m)["cover"] = "http://example.com/a.png" }, "cover"},
		{"named color", func(m map[string]any) { firstProject(m)["color"] = "red" }, "color"},
		{"javascript cv", func(m map[string]any) { m["contact"].(map[string]any)["cv"] = "javascript:x" }, "contact.cv"},
		{"javascript github", func(m map[string]any) { m["contact"].(map[string]any)["github"] = "javascript:x" }, "contact.github"},
		{"protocol-relative photo", func(m map[string]any) { m["profile"].(map[string]any)["photo"] = "//evil.example/x.png" }, "profile.photo"},
		{"trailing garbage", nil, "after"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			m := sample(t)
			raw := []byte{}
			if tc.mutate != nil {
				tc.mutate(m)
				raw = encode(t, m)
			} else {
				raw = append(encode(t, m), []byte(` {"x":1}`)...)
			}
			_, err := Parse(raw)
			if err == nil {
				t.Fatal("want error, got nil")
			}
			if !strings.Contains(err.Error(), tc.wantErr) {
				t.Errorf("error %q should mention %q", err, tc.wantErr)
			}
		})
	}
}

func TestParseAcceptsSafeURLs(t *testing.T) {
	m := sample(t)
	p := firstProject(m)
	p["cover"] = "/media/chat.png"
	p["images"] = []any{"https://example.com/a.png", "/media/b.png"}
	p["links"] = []any{
		map[string]any{"label": "Mail", "url": "mailto:me@example.com"},
		map[string]any{"label": "Site", "url": "http://example.com"},
	}
	p["color"] = "#abc"
	if _, err := Parse(encode(t, m)); err != nil {
		t.Fatalf("safe URLs rejected: %v", err)
	}
}

func TestParseFillsMissingListsSoTheFrontendCanMapThem(t *testing.T) {
	m := sample(t)
	delete(firstProject(m), "work")
	delete(firstProject(m), "lessons")
	delete(m, "experience")
	p, err := Parse(encode(t, m))
	if err != nil {
		t.Fatal(err)
	}
	out, err := json.Marshal(p)
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{`"work":[]`, `"lessons":[]`, `"experience":[]`} {
		if !strings.Contains(string(out), want) {
			t.Errorf("output missing %s", want)
		}
	}
}

func writeFile(t *testing.T, path string, data []byte, mod time.Time) {
	t.Helper()
	if err := os.WriteFile(path, data, 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.Chtimes(path, mod, mod); err != nil {
		t.Fatal(err)
	}
}

func withName(t *testing.T, name string) []byte {
	m := sample(t)
	m["profile"].(map[string]any)["name"] = name
	return encode(t, m)
}

func TestStoreServesNewContentAfterTheFileChanges(t *testing.T) {
	path := filepath.Join(t.TempDir(), "portfolio.json")
	start := time.Now().Add(-time.Hour)
	writeFile(t, path, withName(t, "Alpha"), start)
	s, err := NewStore(path, quietLogger())
	if err != nil {
		t.Fatal(err)
	}
	first := s.Snapshot()
	if first.Data.Profile.Name != "Alpha" {
		t.Fatalf("name = %q, want Alpha", first.Data.Profile.Name)
	}

	writeFile(t, path, withName(t, "Beta"), start.Add(time.Minute))
	second := s.Snapshot()
	if second.Data.Profile.Name != "Beta" {
		t.Errorf("name after edit = %q, want Beta", second.Data.Profile.Name)
	}
	if second.ETag == first.ETag {
		t.Error("ETag should change when content changes")
	}
	var decoded map[string]any
	if err := json.Unmarshal(second.JSON, &decoded); err != nil {
		t.Fatalf("snapshot JSON invalid: %v", err)
	}
	if decoded["profile"].(map[string]any)["name"] != "Beta" {
		t.Error("snapshot JSON does not carry the new name")
	}
}

func TestStoreKeepsLastGoodContentWhenAnEditBreaksTheFile(t *testing.T) {
	path := filepath.Join(t.TempDir(), "portfolio.json")
	start := time.Now().Add(-time.Hour)
	writeFile(t, path, withName(t, "Alpha"), start)
	s, err := NewStore(path, quietLogger())
	if err != nil {
		t.Fatal(err)
	}
	writeFile(t, path, []byte(`{"profile": {`), start.Add(time.Minute))
	if got := s.Snapshot().Data.Profile.Name; got != "Alpha" {
		t.Errorf("name = %q, want last good value Alpha", got)
	}
}

func TestNewStoreRefusesAnInvalidFile(t *testing.T) {
	path := filepath.Join(t.TempDir(), "portfolio.json")
	writeFile(t, path, []byte(`not json`), time.Now())
	if _, err := NewStore(path, quietLogger()); err == nil {
		t.Fatal("want error for invalid file")
	}
}
