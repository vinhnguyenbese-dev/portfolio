import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

// Builds the real page into a temporary folder, as a static host (Cloudflare Pages) and as the Go
// server would get it, and checks what each one ships.
const webRoot = fileURLToPath(new URL('..', import.meta.url))

async function buildSite(mode: 'static' | 'production', media: string) {
  const tmp = mkdtempSync(join(tmpdir(), 'portfolio-build-'))
  const outDir = join(tmp, 'out')
  process.env.PORTFOLIO_MEDIA_DIR = media
  try {
    await build({ root: webRoot, mode, logLevel: 'silent', build: { outDir, emptyOutDir: true } })
  } finally {
    delete process.env.PORTFOLIO_MEDIA_DIR
  }
  const assets = join(outDir, 'assets')
  const js = readdirSync(assets)
    .filter((f) => f.endsWith('.js'))
    .map((f) => readFileSync(join(assets, f), 'utf8'))
    .join('\n')
  return { tmp, outDir, js }
}

function mediaFolder() {
  const dir = mkdtempSync(join(tmpdir(), 'portfolio-media-'))
  mkdirSync(join(dir, 'shots'))
  writeFileSync(join(dir, 'shots', 'board.png'), 'PNGDATA')
  return dir
}

test('the static build runs without the Go server', async (t) => {
  const media = mediaFolder()
  const site = await buildSite('static', media)
  t.after(() => {
    rmSync(site.tmp, { recursive: true, force: true })
    rmSync(media, { recursive: true, force: true })
  })

  assert.ok(!site.js.includes('/api/portfolio'), 'a static host has no content API to call')
  const headers = readFileSync(join(site.outDir, '_headers'), 'utf8')
  assert.match(headers, /Content-Security-Policy: default-src 'self'/)
  assert.match(headers, /X-Content-Type-Options: nosniff/)
  assert.equal(readFileSync(join(site.outDir, 'media', 'shots', 'board.png'), 'utf8'), 'PNGDATA')
})

test('the server build still reads content from the Go server and ships no host files', async (t) => {
  const media = mediaFolder()
  const site = await buildSite('production', media)
  t.after(() => {
    rmSync(site.tmp, { recursive: true, force: true })
    rmSync(media, { recursive: true, force: true })
  })

  assert.ok(site.js.includes('/api/portfolio'))
  assert.ok(!existsSync(join(site.outDir, '_headers')), 'the Go server sends its own headers')
  assert.ok(!existsSync(join(site.outDir, 'media')), 'the Go server serves content/media itself')
})
