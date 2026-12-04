import type { Turn } from './leaves'
import { BLUE, FONT, INK, RED, drawCover, drawPlaceholderShot, drawSilhouette, getImage, makeCanvas, paperGrain, wrapText } from './canvasUtil'

export type Block =
  | { t: 'kicker'; text: string }
  | { t: 'h'; text: string }
  | { t: 'label'; text: string }
  | { t: 'p'; text: string }
  | { t: 'list'; items: string[] }
  | { t: 'kv'; rows: [string, string][] }
  | { t: 'chips'; items: string[] }
  | { t: 'img'; src?: string; caption?: string; portrait?: boolean }
  | { t: 'gallery'; srcs: (string | undefined)[] }
  | { t: 'arch'; nodes: { name: string; tech: string }[] }
  | { t: 'timeline'; items: { when: string; what: string }[] }
  | { t: 'links'; items: { label: string; url: string }[] }
  | { t: 'stamp'; text: string; url?: string }

/**
 * A clickable rectangle in texture UV space (v grows upward, like three.js UVs): a link to open, or
 * a corner arrow that turns the page.
 */
export type Hotspot = { u0: number; v0: number; u1: number; v1: number } & ({ url: string } | { turn: Turn })

export const PAGE_W = 1024
export const PAGE_H = 1380
/** Content stops above this line, leaving the bottom corners for the page-turn arrows. */
export const CONTENT_BOTTOM = PAGE_H - 140

/** Text scale for book pages. */
const S = 1.24
const px = (n: number) => Math.round(n * S)

export type PageCanvas = { canvas: HTMLCanvasElement; hotspots: Hotspot[] }

/**
 * Draws one book page. `side` says which side of the spine the page sits on, so the spine shadow
 * lands on the inner edge. `turn` puts a page-turn arrow in the outer bottom corner. Images load in
 * the background; onUpdate fires after each redraw.
 */
export function drawPage(blocks: Block[], side: 'L' | 'R', seed: number, onUpdate: () => void, turn?: Turn): PageCanvas {
  const { canvas, ctx } = makeCanvas(PAGE_W, PAGE_H)
  const hotspots: Hotspot[] = []
  const redraw = () => {
    draw()
    onUpdate()
  }

  const addSpot = (x: number, y: number, w: number, h: number, action: { url: string } | { turn: Turn }) => {
    hotspots.push({ u0: x / PAGE_W, u1: (x + w) / PAGE_W, v0: 1 - (y + h) / PAGE_H, v1: 1 - y / PAGE_H, ...action })
  }

  function draw() {
    hotspots.length = 0
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = '#efe5cf'
    ctx.fillRect(0, 0, PAGE_W, PAGE_H)
    paperGrain(ctx, PAGE_W, PAGE_H, seed)
    // Spine shadow on the inner edge, a softer darkening on the outer edge.
    const inner = side === 'L' ? PAGE_W : 0
    const g = ctx.createLinearGradient(inner, 0, side === 'L' ? PAGE_W - 110 : 110, 0)
    g.addColorStop(0, 'rgba(60,40,20,0.30)')
    g.addColorStop(1, 'rgba(60,40,20,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, PAGE_W, PAGE_H)
    const outer = side === 'L' ? 0 : PAGE_W
    const g2 = ctx.createLinearGradient(outer, 0, side === 'L' ? 40 : PAGE_W - 40, 0)
    g2.addColorStop(0, 'rgba(60,40,20,0.12)')
    g2.addColorStop(1, 'rgba(60,40,20,0)')
    ctx.fillStyle = g2
    ctx.fillRect(0, 0, PAGE_W, PAGE_H)

    const x0 = side === 'L' ? 84 : 120
    const x1 = side === 'L' ? PAGE_W - 120 : PAGE_W - 84
    const cw = x1 - x0
    let y = 96
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'

    for (const b of blocks) {
      switch (b.t) {
        case 'kicker': {
          ctx.font = `700 ${px(34)}px ${FONT}`
          ctx.fillStyle = RED
          ctx.letterSpacing = '4px'
          ctx.fillText(b.text, x0, y + px(30))
          ctx.letterSpacing = '0px'
          y += px(56)
          break
        }
        case 'h': {
          ctx.font = `700 ${px(50)}px ${FONT}`
          ctx.fillStyle = INK
          for (const line of wrapText(ctx, b.text, cw)) {
            ctx.fillText(line, x0, y + px(46))
            y += px(62)
          }
          ctx.fillStyle = RED
          ctx.fillRect(x0, y + px(4), 90, 5)
          y += px(40)
          break
        }
        case 'label': {
          y += px(18)
          ctx.font = `700 ${px(29)}px ${FONT}`
          ctx.fillStyle = RED
          ctx.letterSpacing = '3px'
          ctx.fillText(b.text.toUpperCase(), x0, y + px(28))
          ctx.letterSpacing = '0px'
          y += px(48)
          break
        }
        case 'p': {
          ctx.font = `400 ${px(34)}px ${FONT}`
          ctx.fillStyle = INK
          for (const line of wrapText(ctx, b.text, cw)) {
            ctx.fillText(line, x0, y + px(34))
            y += px(50)
          }
          y += px(14)
          break
        }
        case 'list': {
          ctx.font = `400 ${px(33)}px ${FONT}`
          ctx.fillStyle = INK
          for (const item of b.items) {
            const lines = wrapText(ctx, item, cw - px(44))
            ctx.fillStyle = RED
            ctx.fillText('•', x0, y + px(33))
            ctx.fillStyle = INK
            for (const line of lines) {
              ctx.fillText(line, x0 + px(44), y + px(33))
              y += px(48)
            }
            y += px(12)
          }
          break
        }
        case 'kv': {
          const kw = Math.min(px(280), cw * 0.38)
          for (const [k, v] of b.rows) {
            ctx.font = `700 ${px(32)}px ${FONT}`
            ctx.fillStyle = INK
            ctx.fillText(k, x0, y + px(32))
            ctx.font = `400 ${px(32)}px ${FONT}`
            const lines = wrapText(ctx, v, cw - kw)
            for (const line of lines) {
              ctx.fillText(line, x0 + kw, y + px(32))
              y += px(46)
            }
            y += px(10)
          }
          break
        }
        case 'chips': {
          ctx.font = `700 ${px(30)}px ${FONT}`
          let cx = x0
          const h = px(54)
          y += px(6)
          for (const item of b.items) {
            const w = ctx.measureText(item).width + px(32)
            if (cx + w > x1) {
              cx = x0
              y += h + 16
            }
            ctx.save()
            ctx.shadowColor = 'rgba(0,0,0,0.25)'
            ctx.shadowBlur = 6
            ctx.shadowOffsetY = 3
            ctx.fillStyle = '#e6c447'
            ctx.fillRect(cx, y, w, h)
            ctx.restore()
            ctx.fillStyle = INK
            ctx.fillText(item, cx + px(16), y + px(37))
            cx += w + 16
          }
          y += h + 24
          break
        }
        case 'img': {
          const w = b.portrait ? cw * 0.62 : cw * 0.94
          const h = b.portrait ? w * 1.3 : w * 0.75
          const ix = x0 + (cw - w) / 2
          drawPhoto(ctx, ix, y + px(24), w, h, -0.03, b.src, b.portrait, seed + 7, redraw)
          y += h + 64
          if (b.caption) {
            ctx.font = `italic 400 ${px(29)}px ${FONT}`
            ctx.fillStyle = INK
            ctx.textAlign = 'center'
            ctx.fillText(b.caption, x0 + cw / 2, y + px(20))
            ctx.textAlign = 'left'
            y += px(50)
          }
          break
        }
        case 'gallery': {
          const gap = 34
          const w = (cw - gap) / 2
          const h = w * 0.75
          b.srcs.slice(0, 4).forEach((src, i) => {
            const gx = x0 + (i % 2) * (w + gap)
            const gy = y + px(20) + Math.floor(i / 2) * (h + gap + 10)
            drawPhoto(ctx, gx, gy, w, h, i % 2 ? -0.035 : 0.03, src, false, seed + i * 13, redraw, 14)
          })
          y += px(20) + Math.ceil(Math.min(b.srcs.length, 4) / 2) * (h + gap + 10)
          break
        }
        case 'arch': {
          const bw = cw * 0.74
          const bx = x0 + (cw - bw) / 2
          const bh = px(104)
          y += px(10)
          b.nodes.forEach((n, i) => {
            ctx.fillStyle = '#f7f0de'
            ctx.fillRect(bx, y, bw, bh)
            ctx.strokeStyle = INK
            ctx.lineWidth = 3
            ctx.strokeRect(bx, y, bw, bh)
            ctx.textAlign = 'center'
            ctx.font = `700 ${px(31)}px ${FONT}`
            ctx.fillStyle = INK
            ctx.fillText(n.name, bx + bw / 2, y + px(44))
            ctx.font = `400 ${px(27)}px ${FONT}`
            ctx.fillStyle = RED
            ctx.fillText(n.tech, bx + bw / 2, y + px(82))
            ctx.textAlign = 'left'
            y += bh
            if (i < b.nodes.length - 1) {
              const ax = bx + bw / 2
              ctx.strokeStyle = INK
              ctx.lineWidth = 3
              ctx.beginPath()
              ctx.moveTo(ax, y + px(6))
              ctx.lineTo(ax, y + px(40))
              ctx.stroke()
              ctx.beginPath()
              ctx.moveTo(ax - 12, y + px(32))
              ctx.lineTo(ax, y + px(48))
              ctx.lineTo(ax + 12, y + px(32))
              ctx.fillStyle = INK
              ctx.fill()
              y += px(56)
            }
          })
          y += px(30)
          break
        }
        case 'timeline': {
          const top = y
          y += px(6)
          for (const it of b.items) {
            ctx.fillStyle = RED
            ctx.beginPath()
            ctx.arc(x0 + 8, y + px(22), px(9), 0, Math.PI * 2)
            ctx.fill()
            ctx.font = `700 ${px(32)}px ${FONT}`
            ctx.fillStyle = INK
            ctx.fillText(it.when, x0 + 40, y + px(32))
            y += px(46)
            ctx.font = `400 ${px(31)}px ${FONT}`
            for (const line of wrapText(ctx, it.what, cw - 40)) {
              ctx.fillText(line, x0 + 40, y + px(30))
              y += px(44)
            }
            y += px(26)
          }
          ctx.fillStyle = RED
          ctx.fillRect(x0 + 6, top + 20, 4, y - top - 50)
          break
        }
        case 'links': {
          for (const l of b.items) {
            ctx.font = `700 ${px(34)}px ${FONT}`
            ctx.fillStyle = BLUE
            ctx.fillText(l.label, x0, y + px(34))
            const lw = ctx.measureText(l.label).width
            ctx.fillRect(x0, y + px(42), lw, 3)
            ctx.font = `400 ${px(25)}px ${FONT}`
            ctx.fillStyle = 'rgba(42,33,25,0.7)'
            const shown = l.url.replace(/^https?:\/\//, '').replace(/^mailto:/, '')
            const urlLine = wrapText(ctx, shown, cw)[0]
            ctx.fillText(urlLine, x0, y + px(80))
            addSpot(x0 - 10, y - 4, Math.max(lw, ctx.measureText(urlLine).width) + 20, px(100), { url: l.url })
            y += px(112)
          }
          break
        }
        case 'stamp': {
          ctx.font = `700 ${px(40)}px ${FONT}`
          const w = ctx.measureText(b.text).width + px(56)
          const h = px(78)
          const sx = x0 + 10
          const sy = y + px(30)
          ctx.save()
          ctx.translate(sx + w / 2, sy + h / 2)
          ctx.rotate(-0.06)
          ctx.strokeStyle = RED
          ctx.lineWidth = 5
          ctx.strokeRect(-w / 2, -h / 2, w, h)
          ctx.fillStyle = RED
          ctx.textAlign = 'center'
          ctx.fillText(b.text, 0, 14)
          ctx.restore()
          if (b.url) addSpot(sx - 10, sy - 14, w + 20, h + 28, { url: b.url })
          y += h + 70
          break
        }
      }
    }

    if (turn) {
      // A stamped circle with an arrow, in the outer bottom corner, pointing the way the page turns.
      const r = 46
      const cx = turn === 1 ? PAGE_W - 128 : 128
      const cy = PAGE_H - 84
      ctx.fillStyle = '#f7f0de'
      ctx.strokeStyle = RED
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      const d = turn
      ctx.lineWidth = 7
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(cx - 22 * d, cy)
      ctx.lineTo(cx + 22 * d, cy)
      ctx.moveTo(cx + 4 * d, cy - 18)
      ctx.lineTo(cx + 22 * d, cy)
      ctx.lineTo(cx + 4 * d, cy + 18)
      ctx.stroke()
      ctx.lineCap = 'butt'
      ctx.lineJoin = 'miter'
      // Clickable well past the circle: it is small on screen.
      addSpot(cx - r - 40, cy - r - 40, (r + 40) * 2, (r + 40) * 2, { turn })
    }
  }

  draw()
  return { canvas, hotspots }
}

function drawPhoto(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rot: number,
  src: string | undefined,
  portrait: boolean | undefined,
  seed: number,
  onLoad: () => void,
  border = 20,
) {
  ctx.save()
  ctx.translate(x + w / 2, y + h / 2)
  ctx.rotate(rot)
  ctx.shadowColor = 'rgba(0,0,0,0.32)'
  ctx.shadowBlur = 20
  ctx.shadowOffsetY = 8
  ctx.fillStyle = '#fbf8f1'
  ctx.fillRect(-w / 2 - border, -h / 2 - border, w + border * 2, h + border * 2)
  ctx.shadowColor = 'transparent'
  const img = src ? getImage(src, onLoad) : null
  if (img) drawCover(ctx, img, -w / 2, -h / 2, w, h)
  else if (portrait) drawSilhouette(ctx, -w / 2, -h / 2, w, h)
  else drawPlaceholderShot(ctx, -w / 2, -h / 2, w, h, seed)
  // paperclip
  ctx.strokeStyle = '#8d8d8d'
  ctx.lineWidth = 5
  const px = -w / 2 + w * 0.16
  const py = -h / 2 - border - 26
  ctx.beginPath()
  ctx.roundRect(px, py, 26, 80, 13)
  ctx.stroke()
  ctx.beginPath()
  ctx.roundRect(px + 7, py + 12, 12, 56, 6)
  ctx.stroke()
  ctx.restore()
}
