import * as THREE from 'three'
import { wrapUnits } from './words'

export const FONT = '"IBM Plex Mono", "Courier New", monospace'
export const INK = '#2a2119'
export const RED = '#8c1a1a'
export const BLUE = '#2d58a0'

/** Small deterministic random generator so a redraw looks identical to the first draw. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

export function makeCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  return { canvas, ctx }
}

export function toTexture(canvas: HTMLCanvasElement, repeat?: [number, number]) {
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(repeat[0], repeat[1])
  }
  tex.needsUpdate = true
  return tex
}

/**
 * Splits text into lines that fit maxWidth with the context's current font. Honors '\n', and keeps
 * a figure with its unit (see wrapUnits).
 */
export function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const out: string[] = []
  for (const para of text.split('\n')) {
    const words = wrapUnits(para)
    let line = ''
    for (const word of words) {
      const test = line ? line + ' ' + word : word
      if (ctx.measureText(test).width <= maxWidth || !line) {
        line = test
      } else {
        out.push(line)
        line = word
      }
    }
    out.push(line)
  }
  return out
}

const imageCache = new Map<string, HTMLImageElement>()

/** Returns the image when it is ready; otherwise starts loading it and calls onLoad once it is. */
export function getImage(src: string, onLoad: () => void): HTMLImageElement | null {
  let img = imageCache.get(src)
  if (!img) {
    img = new Image()
    img.decoding = 'async'
    // Images from another site must allow CORS, or drawing them would block the WebGL upload.
    if (/^https?:/.test(src)) img.crossOrigin = 'anonymous'
    img.src = src
    imageCache.set(src, img)
  }
  if (img.complete && img.naturalWidth > 0) return img
  img.addEventListener('load', onLoad, { once: true })
  return null
}

/** Draws an image scaled to cover the box, cropping the overflow. */
export function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight)
  const sw = w / scale
  const sh = h / scale
  const sx = (img.naturalWidth - sw) / 2
  const sy = (img.naturalHeight - sh) / 2
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h)
}

/** Placeholder "screenshot": a dark window with a title bar and a few light bars. */
export function drawPlaceholderShot(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number) {
  const r = rng(seed)
  const g = ctx.createLinearGradient(x, y, x + w, y + h)
  g.addColorStop(0, '#5c5145')
  g.addColorStop(1, '#2a241e')
  ctx.fillStyle = g
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = 'rgba(255,240,215,0.14)'
  ctx.fillRect(x, y, w, h * 0.1)
  ctx.fillStyle = 'rgba(255,240,215,0.32)'
  for (let i = 0; i < 4; i++) {
    const bw = w * (0.35 + r() * 0.5)
    ctx.fillRect(x + w * 0.08, y + h * (0.22 + i * 0.17), bw, h * 0.06)
  }
}

/** Placeholder portrait: head and shoulders silhouette. */
export function drawSilhouette(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const g = ctx.createLinearGradient(x, y, x, y + h)
  g.addColorStop(0, '#4a4036')
  g.addColorStop(1, '#221d18')
  ctx.fillStyle = g
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = '#b9a88f'
  const cx = x + w / 2
  ctx.beginPath()
  ctx.arc(cx, y + h * 0.4, Math.min(w, h) * 0.17, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(cx, y + h, w * 0.32, h * 0.3, 0, Math.PI, 0)
  ctx.fill()
}

/** Faint paper grain. */
export function paperGrain(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, alpha = 0.05) {
  const r = rng(seed)
  for (let i = 0; i < (w * h) / 220; i++) {
    ctx.fillStyle = r() > 0.5 ? `rgba(80,60,40,${alpha})` : `rgba(255,255,255,${alpha})`
    ctx.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2)
  }
}
