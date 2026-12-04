# Builds the page, embeds it in the Go server, and ships the server alone.

# 1. The React page. Vite writes it into server/static/dist; the build also bundles
#    content/portfolio.json as a fallback, so the content folder is needed here.
FROM node:26-slim AS web
WORKDIR /src/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
COPY content/ /src/content/
COPY server/static/ /src/server/static/
RUN npm run build

# 2. The Go server, with the page embedded.
FROM golang:1.27-alpine AS server
WORKDIR /src/server
COPY server/ ./
COPY --from=web /src/server/static/dist ./static/dist
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/portfolio .

# 3. Runtime: the binary and the content, nothing else.
FROM gcr.io/distroless/static-debian12:nonroot
WORKDIR /app
COPY --from=server /out/portfolio /app/portfolio
COPY content/ /app/content/
EXPOSE 8787
ENTRYPOINT ["/app/portfolio", "-content", "/app/content/portfolio.json", "-media", "/app/content/media"]
