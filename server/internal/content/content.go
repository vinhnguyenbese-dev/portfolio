// Package content loads and validates the portfolio content file (content/portfolio.json).
package content

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"os"
	"regexp"
	"strings"
	"sync"
	"time"
)

// The JSON shape matches web/src/content/portfolio.ts.

type Link struct {
	Label string `json:"label"`
	URL   string `json:"url"`
}

type ArchNode struct {
	Name string `json:"name"`
	Tech string `json:"tech"`
}

type Project struct {
	ID           string     `json:"id"`
	Title        string     `json:"title"`
	Short        string     `json:"short"`
	Role         string     `json:"role"`
	Duration     string     `json:"duration"`
	Team         string     `json:"team"`
	Summary      string     `json:"summary"`
	Problem      string     `json:"problem"`
	Architecture []ArchNode `json:"architecture"`
	Work         []string   `json:"work"`
	Results      []string   `json:"results"`
	Lessons      []string   `json:"lessons"`
	Tech         []string   `json:"tech"`
	Links        []Link     `json:"links"`
	Cover        string     `json:"cover,omitempty"`
	Images       []string   `json:"images,omitempty"`
	Color        string     `json:"color"`
	Featured     bool       `json:"featured,omitempty"`
}

type Profile struct {
	Name     string `json:"name"`
	Role     string `json:"role"`
	Years    string `json:"years"`
	Seeking  string `json:"seeking"`
	Location string `json:"location"`
	Photo    string `json:"photo,omitempty"`
	Intro    string `json:"intro"`
	Outside  string `json:"outside"`
}

type SkillGroup struct {
	Name  string   `json:"name"`
	Items []string `json:"items"`
}

type Skills struct {
	Groups  []SkillGroup `json:"groups"`
	OnBoard []string     `json:"onBoard"`
}

type Experience struct {
	When    string   `json:"when"`
	Company string   `json:"company"`
	Role    string   `json:"role"`
	Notes   []string `json:"notes"`
}

type Contact struct {
	Email    string `json:"email"`
	Github   string `json:"github"`
	Linkedin string `json:"linkedin"`
	CV       string `json:"cv"`
}

type Portfolio struct {
	Profile    Profile      `json:"profile"`
	Projects   []Project    `json:"projects"`
	Skills     Skills       `json:"skills"`
	Experience []Experience `json:"experience"`
	Contact    Contact      `json:"contact"`
}

var hexColor = regexp.MustCompile(`^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$`)

// Parse decodes the content strictly (unknown fields are typos), fills missing lists with empty
// ones so the frontend can always map over them, and validates what the page relies on.
func Parse(raw []byte) (*Portfolio, error) {
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.DisallowUnknownFields()
	var p Portfolio
	if err := dec.Decode(&p); err != nil {
		return nil, err
	}
	if _, err := dec.Token(); !errors.Is(err, io.EOF) {
		return nil, errors.New("unexpected data after the JSON object")
	}
	p.normalize()
	if err := p.validate(); err != nil {
		return nil, err
	}
	return &p, nil
}

func orEmpty[T any](s []T) []T {
	if s == nil {
		return []T{}
	}
	return s
}

func (p *Portfolio) normalize() {
	p.Projects = orEmpty(p.Projects)
	for i := range p.Projects {
		pr := &p.Projects[i]
		pr.Architecture = orEmpty(pr.Architecture)
		pr.Work = orEmpty(pr.Work)
		pr.Results = orEmpty(pr.Results)
		pr.Lessons = orEmpty(pr.Lessons)
		pr.Tech = orEmpty(pr.Tech)
		pr.Links = orEmpty(pr.Links)
	}
	p.Skills.Groups = orEmpty(p.Skills.Groups)
	for i := range p.Skills.Groups {
		p.Skills.Groups[i].Items = orEmpty(p.Skills.Groups[i].Items)
	}
	p.Skills.OnBoard = orEmpty(p.Skills.OnBoard)
	p.Experience = orEmpty(p.Experience)
	for i := range p.Experience {
		p.Experience[i].Notes = orEmpty(p.Experience[i].Notes)
	}
}

// linkURL: what may sit behind a clickable link on a book page.
func linkURL(u string) bool {
	return strings.HasPrefix(u, "https://") || strings.HasPrefix(u, "http://") || strings.HasPrefix(u, "mailto:")
}

// assetURL: an image or file, either on this site ("/media/x.png") or on an https:// address.
// Plain http:// images would be blocked by the page's Content-Security-Policy.
func assetURL(u string) bool {
	if strings.HasPrefix(u, "//") {
		return false
	}
	return strings.HasPrefix(u, "/") || strings.HasPrefix(u, "https://")
}

func (p *Portfolio) validate() error {
	var errs []error
	fail := func(format string, a ...any) { errs = append(errs, fmt.Errorf(format, a...)) }
	optionalAsset := func(field, u string) {
		if u != "" && !assetURL(u) {
			fail("%s %q must start with / or https://", field, u)
		}
	}

	if strings.TrimSpace(p.Profile.Name) == "" {
		fail("profile.name is required")
	}
	optionalAsset("profile.photo", p.Profile.Photo)

	seen := map[string]bool{}
	for i, pr := range p.Projects {
		at := fmt.Sprintf("projects[%d]", i)
		if strings.TrimSpace(pr.ID) == "" {
			fail("%s.id is required", at)
		} else if seen[pr.ID] {
			fail("%s.id %q is used by another project", at, pr.ID)
		}
		seen[pr.ID] = true
		if strings.TrimSpace(pr.Title) == "" {
			fail("%s.title is required", at)
		}
		if !hexColor.MatchString(pr.Color) {
			fail("%s.color %q must be a hex color like #5a1d1a", at, pr.Color)
		}
		optionalAsset(at+".cover", pr.Cover)
		for j, img := range pr.Images {
			if !assetURL(img) {
				fail("%s.images[%d] %q must start with / or https://", at, j, img)
			}
		}
		for j, l := range pr.Links {
			if !linkURL(l.URL) {
				fail("%s.links[%d].url %q must start with http://, https:// or mailto:", at, j, l.URL)
			}
		}
	}

	for _, f := range []struct{ name, url string }{{"contact.github", p.Contact.Github}, {"contact.linkedin", p.Contact.Linkedin}} {
		if f.url != "" && !linkURL(f.url) {
			fail("%s %q must start with http:// or https://", f.name, f.url)
		}
	}
	optionalAsset("contact.cv", p.Contact.CV)
	return errors.Join(errs...)
}

// Snapshot is one loaded version of the content, ready to send.
type Snapshot struct {
	Data *Portfolio
	JSON []byte
	ETag string
}

func newSnapshot(p *Portfolio) (*Snapshot, error) {
	b, err := json.Marshal(p)
	if err != nil {
		return nil, err
	}
	sum := sha256.Sum256(b)
	return &Snapshot{Data: p, JSON: b, ETag: `"` + hex.EncodeToString(sum[:8]) + `"`}, nil
}

// Store serves the content file and reloads it when it changes on disk. A broken edit is logged
// and the last good version keeps being served.
type Store struct {
	path string
	log  *slog.Logger

	mu   sync.Mutex
	cur  *Snapshot
	mod  time.Time
	size int64
}

func NewStore(path string, logger *slog.Logger) (*Store, error) {
	s := &Store{path: path, log: logger}
	fi, err := os.Stat(path)
	if err != nil {
		return nil, err
	}
	if err := s.load(fi); err != nil {
		return nil, fmt.Errorf("%s: %w", path, err)
	}
	return s, nil
}

func (s *Store) load(fi os.FileInfo) error {
	raw, err := os.ReadFile(s.path)
	if err != nil {
		return err
	}
	p, err := Parse(raw)
	if err != nil {
		return err
	}
	snap, err := newSnapshot(p)
	if err != nil {
		return err
	}
	s.cur, s.mod, s.size = snap, fi.ModTime(), fi.Size()
	return nil
}

// Snapshot returns the current content, reloading the file first if it changed.
func (s *Store) Snapshot() *Snapshot {
	s.mu.Lock()
	defer s.mu.Unlock()
	fi, err := os.Stat(s.path)
	if err != nil {
		s.log.Error("content file unavailable, serving last good version", "path", s.path, "err", err)
		return s.cur
	}
	if fi.ModTime().Equal(s.mod) && fi.Size() == s.size {
		return s.cur
	}
	if err := s.load(fi); err != nil {
		s.log.Error("content file has errors, serving last good version", "path", s.path, "err", err)
		// Remember this version so a broken file is not re-parsed on every request.
		s.mod, s.size = fi.ModTime(), fi.Size()
		return s.cur
	}
	s.log.Info("content reloaded", "path", s.path)
	return s.cur
}
