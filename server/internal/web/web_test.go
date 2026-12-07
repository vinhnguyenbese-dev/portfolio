package web

import (
	"bytes"
	"compress/gzip"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"

	"portfolio/server/internal/content"
)

var bigJS = bytes.Repeat([]byte("console.log('evidence');\n"), 400)

func newTestHandler(t *testing.T, site fstest.MapFS) http.Handler {
	t.Helper()
	dir := t.TempDir()
	raw, err := os.ReadFile("../content/testdata/portfolio.json")
	if err != nil {
		t.Fatal(err)
	}
	contentPath := filepath.Join(dir, "portfolio.json")
	if err := os.WriteFile(contentPath, raw, 0o644); err != nil {
		t.Fatal(err)
	}
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	store, err := content.NewStore(contentPath, logger)
	if err != nil {
		t.Fatal(err)
	}
	media := filepath.Join(dir, "media")
	if err := os.MkdirAll(filepath.Join(media, "sub"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(media, "chat.png"), []byte("PNGDATA"), 0o644); err != nil {
		t.Fatal(err)
	}
	if site == nil {
		site = fstest.MapFS{
			"index.html":           {Data: []byte("<html>evidence board</html>")},
			"assets/app-abc123.js": {Data: bigJS},
		}
	}
	return NewHandler(store, site, media, logger)
}

func do(h http.Handler, method, target string, headers map[string]string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, target, nil)
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func TestPortfolioAPIReturnsTheContentFile(t *testing.T) {
	rec := do(newTestHandler(t, nil), "GET", "/api/portfolio", nil)
	if rec.Code != 200 {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
	if ct := rec.Header().Get("Content-Type"); !strings.HasPrefix(ct, "application/json") {
		t.Errorf("Content-Type = %q", ct)
	}
	var body struct {
		Profile  struct{ Name string }
		Projects []struct{ ID string }
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("body is not JSON: %v", err)
	}
	if body.Profile.Name != "Tên Của Bạn" || len(body.Projects) != 4 {
		t.Errorf("unexpected body: name=%q projects=%d", body.Profile.Name, len(body.Projects))
	}
	if rec.Header().Get("ETag") == "" {
		t.Error("missing ETag")
	}
}

func TestPortfolioAPIAnswersNotModifiedForAKnownETag(t *testing.T) {
	h := newTestHandler(t, nil)
	etag := do(h, "GET", "/api/portfolio", nil).Header().Get("ETag")
	rec := do(h, "GET", "/api/portfolio", map[string]string{"If-None-Match": etag})
	if rec.Code != http.StatusNotModified {
		t.Fatalf("status = %d, want 304", rec.Code)
	}
	if rec.Body.Len() != 0 {
		t.Error("304 must not carry a body")
	}
}

func TestAPIRoutes(t *testing.T) {
	h := newTestHandler(t, nil)
	cases := []struct {
		method, path string
		want         int
	}{
		{"GET", "/api/health", 200},
		{"GET", "/api/nope", 404},
		{"POST", "/api/portfolio", 405},
		{"DELETE", "/", 405},
	}
	for _, tc := range cases {
		rec := do(h, tc.method, tc.path, nil)
		if rec.Code != tc.want {
			t.Errorf("%s %s = %d, want %d", tc.method, tc.path, rec.Code, tc.want)
		}
		if tc.want == 404 && strings.Contains(rec.Body.String(), "evidence board") {
			t.Errorf("%s fell through to the page instead of a 404", tc.path)
		}
	}
}

func TestPageIsServedForAnyRouteWithoutCaching(t *testing.T) {
	h := newTestHandler(t, nil)
	for _, path := range []string{"/", "/projects/chat"} {
		rec := do(h, "GET", path, nil)
		if rec.Code != 200 || !strings.Contains(rec.Body.String(), "evidence board") {
			t.Errorf("GET %s = %d %q, want the page", path, rec.Code, rec.Body.String())
		}
		if cc := rec.Header().Get("Cache-Control"); !strings.Contains(cc, "no-cache") {
			t.Errorf("GET %s Cache-Control = %q, want no-cache", path, cc)
		}
	}
}

func TestHashedAssetsAreCachedForever(t *testing.T) {
	rec := do(newTestHandler(t, nil), "GET", "/assets/app-abc123.js", nil)
	if rec.Code != 200 {
		t.Fatalf("status = %d", rec.Code)
	}
	if cc := rec.Header().Get("Cache-Control"); !strings.Contains(cc, "immutable") {
		t.Errorf("Cache-Control = %q, want immutable", cc)
	}
}

func TestMissingFilesAreNotAnsweredWithThePage(t *testing.T) {
	h := newTestHandler(t, nil)
	for _, path := range []string{"/assets/gone-123.js", "/cv.pdf"} {
		if rec := do(h, "GET", path, nil); rec.Code != 404 {
			t.Errorf("GET %s = %d, want 404", path, rec.Code)
		}
	}
}

func TestMediaServesFilesButNoListings(t *testing.T) {
	h := newTestHandler(t, nil)
	rec := do(h, "GET", "/media/chat.png", nil)
	if rec.Code != 200 || rec.Body.String() != "PNGDATA" {
		t.Errorf("GET /media/chat.png = %d %q", rec.Code, rec.Body.String())
	}
	for _, path := range []string{"/media/", "/media/sub/", "/media/missing.png"} {
		if rec := do(h, "GET", path, nil); rec.Code != 404 {
			t.Errorf("GET %s = %d, want 404", path, rec.Code)
		}
	}
}

func TestTextIsGzippedOnlyWhenTheBrowserAsks(t *testing.T) {
	h := newTestHandler(t, nil)
	rec := do(h, "GET", "/assets/app-abc123.js", map[string]string{"Accept-Encoding": "gzip, br"})
	if rec.Header().Get("Content-Encoding") != "gzip" {
		t.Fatalf("Content-Encoding = %q, want gzip", rec.Header().Get("Content-Encoding"))
	}
	if rec.Body.Len() >= len(bigJS) {
		t.Errorf("gzipped body %d bytes is not smaller than %d", rec.Body.Len(), len(bigJS))
	}
	zr, err := gzip.NewReader(rec.Body)
	if err != nil {
		t.Fatal(err)
	}
	plain, err := io.ReadAll(zr)
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(plain, bigJS) {
		t.Error("gunzipped body differs from the file")
	}

	plainRec := do(h, "GET", "/assets/app-abc123.js", nil)
	if plainRec.Header().Get("Content-Encoding") != "" || !bytes.Equal(plainRec.Body.Bytes(), bigJS) {
		t.Error("without Accept-Encoding the file must be sent as is")
	}
}

func TestSecurityHeaders(t *testing.T) {
	rec := do(newTestHandler(t, nil), "GET", "/", nil)
	if rec.Header().Get("X-Content-Type-Options") != "nosniff" {
		t.Error("missing nosniff")
	}
	csp := rec.Header().Get("Content-Security-Policy")
	for _, want := range []string{"default-src 'self'", "frame-ancestors 'none'"} {
		if !strings.Contains(csp, want) {
			t.Errorf("CSP %q missing %q", csp, want)
		}
	}
}

// The static build (npm run build:static) hands these headers to the static host in a _headers
// file; it must say what the server says.
func TestStaticHostHeadersMatchTheServer(t *testing.T) {
	raw, err := os.ReadFile("../../../web/static-host/_headers")
	if err != nil {
		t.Fatal(err)
	}
	headers := string(raw)
	for _, want := range []string{
		"Content-Security-Policy: " + csp,
		"X-Content-Type-Options: nosniff",
		"Referrer-Policy: strict-origin-when-cross-origin",
	} {
		if !strings.Contains(headers, want) {
			t.Errorf("web/static-host/_headers lacks %q", want)
		}
	}
}

// Vercel ignores _headers and takes its headers from web/vercel.json instead; they must say what
// the server says too.
func TestVercelHeadersMatchTheServer(t *testing.T) {
	raw, err := os.ReadFile("../../../web/vercel.json")
	if err != nil {
		t.Fatal(err)
	}
	var cfg struct {
		Headers []struct {
			Source  string
			Headers []struct{ Key, Value string }
		}
	}
	if err := json.Unmarshal(raw, &cfg); err != nil {
		t.Fatalf("web/vercel.json is not valid JSON: %v", err)
	}
	everyPath := map[string]string{}
	for _, rule := range cfg.Headers {
		if rule.Source == "/(.*)" {
			for _, h := range rule.Headers {
				everyPath[h.Key] = h.Value
			}
		}
	}
	for key, want := range map[string]string{
		"Content-Security-Policy": csp,
		"X-Content-Type-Options":  "nosniff",
		"Referrer-Policy":         "strict-origin-when-cross-origin",
	} {
		if everyPath[key] != want {
			t.Errorf("web/vercel.json sends %s = %q on every path, want %q", key, everyPath[key], want)
		}
	}
}

func TestMissingFrontendBuildSaysHowToFixIt(t *testing.T) {
	rec := do(newTestHandler(t, fstest.MapFS{}), "GET", "/", nil)
	if rec.Code != http.StatusServiceUnavailable {
		t.Errorf("status = %d, want 503", rec.Code)
	}
	if !strings.Contains(rec.Body.String(), "npm run build") {
		t.Errorf("body %q should explain how to build the frontend", rec.Body.String())
	}
}
