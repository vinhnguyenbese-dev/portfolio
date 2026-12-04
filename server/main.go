// Command server serves the portfolio: the built React page (embedded in the binary), the content
// API read from content/portfolio.json, and images from content/media.
package main

import (
	"context"
	"embed"
	"errors"
	"flag"
	"io"
	"io/fs"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"portfolio/server/internal/content"
	"portfolio/server/internal/web"
)

//go:embed all:static
var static embed.FS

type config struct {
	Addr, Content, Media, Static string
}

func parseConfig(args []string, getenv func(string) string) (config, error) {
	addr := ":8787"
	if port := getenv("PORT"); port != "" {
		addr = ":" + port
	}
	fset := flag.NewFlagSet("server", flag.ContinueOnError)
	fset.SetOutput(io.Discard)
	var cfg config
	fset.StringVar(&cfg.Addr, "addr", addr, "address to listen on (PORT in the environment sets the port)")
	fset.StringVar(&cfg.Content, "content", "../content/portfolio.json", "content file")
	fset.StringVar(&cfg.Media, "media", "../content/media", "folder served at /media/")
	fset.StringVar(&cfg.Static, "static", "", "serve the frontend from this folder instead of the copy built into the binary")
	if err := fset.Parse(args); err != nil {
		return config{}, err
	}
	return cfg, nil
}

func main() {
	logger := slog.New(slog.NewTextHandler(os.Stderr, nil))
	if err := run(logger); err != nil {
		logger.Error("server stopped", "err", err)
		os.Exit(1)
	}
}

func run(logger *slog.Logger) error {
	cfg, err := parseConfig(os.Args[1:], os.Getenv)
	if err != nil {
		return err
	}
	store, err := content.NewStore(cfg.Content, logger)
	if err != nil {
		return err
	}
	site, err := fs.Sub(static, "static/dist")
	if err != nil {
		return err
	}
	if cfg.Static != "" {
		site = web.DirFS(cfg.Static)
	}
	if _, err := fs.Stat(site, "index.html"); err != nil {
		logger.Warn("frontend build not found: run npm run build in web/, then rebuild the server")
	}

	srv := &http.Server{
		Addr:              cfg.Addr,
		Handler:           web.NewHandler(store, site, cfg.Media, logger),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	errc := make(chan error, 1)
	go func() {
		logger.Info("listening", "addr", cfg.Addr, "content", cfg.Content, "media", cfg.Media)
		errc <- srv.ListenAndServe()
	}()
	select {
	case err := <-errc:
		return err
	case <-ctx.Done():
	}
	logger.Info("shutting down")
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil && !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}
