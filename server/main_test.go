package main

import "testing"

func env(vars map[string]string) func(string) string {
	return func(k string) string { return vars[k] }
}

func TestConfigDefaultsPointAtTheRepoContent(t *testing.T) {
	cfg, err := parseConfig(nil, env(nil))
	if err != nil {
		t.Fatal(err)
	}
	want := config{Addr: ":8787", Content: "../content/portfolio.json", Media: "../content/media"}
	if cfg != want {
		t.Errorf("config = %+v, want %+v", cfg, want)
	}
}

func TestConfigPortFromEnvironmentUnlessAddrIsGiven(t *testing.T) {
	cfg, err := parseConfig(nil, env(map[string]string{"PORT": "9000"}))
	if err != nil {
		t.Fatal(err)
	}
	if cfg.Addr != ":9000" {
		t.Errorf("addr = %q, want :9000", cfg.Addr)
	}
	cfg, err = parseConfig([]string{"-addr", "127.0.0.1:7000"}, env(map[string]string{"PORT": "9000"}))
	if err != nil {
		t.Fatal(err)
	}
	if cfg.Addr != "127.0.0.1:7000" {
		t.Errorf("addr = %q, want the flag value", cfg.Addr)
	}
}

func TestConfigFlags(t *testing.T) {
	cfg, err := parseConfig([]string{"-content", "/srv/p.json", "-media", "/srv/media", "-static", "../web/dist"}, env(nil))
	if err != nil {
		t.Fatal(err)
	}
	if cfg.Content != "/srv/p.json" || cfg.Media != "/srv/media" || cfg.Static != "../web/dist" {
		t.Errorf("config = %+v", cfg)
	}
}

func TestConfigRejectsUnknownFlags(t *testing.T) {
	if _, err := parseConfig([]string{"-nope"}, env(nil)); err == nil {
		t.Error("want an error for an unknown flag")
	}
}
