import { cpSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Adds what a static host needs and the Go server otherwise provides: the security headers
 * (static-host/_headers) and the images in content/media, served at /media/. PORTFOLIO_MEDIA_DIR
 * points at another media folder, as the server's -media flag does.
 */
function staticHostFiles(): Plugin {
  let root = ''
  let outDir = ''
  return {
    name: 'static-host-files',
    apply: 'build',
    configResolved(config) {
      root = config.root
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      cpSync(join(root, 'static-host'), outDir, { recursive: true })
      const media = process.env.PORTFOLIO_MEDIA_DIR || resolve(root, '../content/media')
      if (existsSync(media)) cpSync(media, join(outDir, 'media'), { recursive: true })
    },
  }
}

// `npm run build` writes into the Go server, which embeds the build in its binary.
// `npm run build:static` (mode "static") writes a stand-alone site to dist/ for a static host:
// no Go server there, so the page reads the content bundled at build time.
// In development, /api and /media go to the Go server on :8787 when it is running.
export default defineConfig(({ mode }) => {
  const isStatic = mode === 'static'
  return {
    plugins: [react(), ...(isStatic ? [staticHostFiles()] : [])],
    build: { outDir: isStatic ? 'dist' : '../server/static/dist', emptyOutDir: true },
    server: {
      port: 5173,
      strictPort: true,
      fs: { allow: ['..'] },
      proxy: {
        '/api': 'http://localhost:8787',
        '/media': 'http://localhost:8787',
      },
    },
  }
})
