import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/700.css'
import '@fontsource/ibm-plex-mono/400-italic.css'
import { createRoot } from 'react-dom/client'
import { setContent, type Portfolio } from './content/portfolio'
import './styles.css'

// Board and book textures are drawn on canvases, so the font (with Vietnamese glyphs) must be
// loaded before the first draw.
const sample = 'Tiếng Việt đầy đủ dấu ạ ẫ ặ ữ'
async function loadFonts() {
  try {
    await Promise.all([
      document.fonts.load(`400 32px "IBM Plex Mono"`, sample),
      document.fonts.load(`700 32px "IBM Plex Mono"`, sample),
      document.fonts.load(`italic 400 32px "IBM Plex Mono"`, sample),
    ])
  } catch {
    // Fall back to the system monospace font.
  }
}

/** Content from the Go server. Without it (only `npm run dev` running) the copy of
 * content/portfolio.json bundled at build time is used, so the page still opens. The static build
 * (`npm run build:static`) has no server to ask and goes straight to the bundled copy. */
async function loadContent(): Promise<Portfolio> {
  if (import.meta.env.MODE !== 'static') {
    try {
      const res = await fetch('/api/portfolio', { signal: AbortSignal.timeout(4000) })
      if (res.ok) return (await res.json()) as Portfolio
      console.warn(`/api/portfolio answered ${res.status}, using the bundled content`)
    } catch (err) {
      console.warn('Content server unreachable, using the bundled content', err)
    }
  }
  return (await import('../../content/portfolio.json')).default as Portfolio
}

async function start() {
  const [content] = await Promise.all([loadContent(), loadFonts()])
  setContent(content)
  // Imported only now: some modules compute the board layout from the content when they load.
  const { App } = await import('./App')
  createRoot(document.getElementById('root')!).render(<App />)
}
start()
