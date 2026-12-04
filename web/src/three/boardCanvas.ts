import { FONT, INK, drawCover, drawPlaceholderShot, drawSilhouette, getImage, makeCanvas, paperGrain, rng, wrapText } from './canvasUtil'

export function corkCanvas() {
  const { canvas, ctx } = makeCanvas(1024, 640)
  ctx.fillStyle = '#b58650'
  ctx.fillRect(0, 0, 1024, 640)
  const r = rng(11)
  const colors = ['#6f4c2a', '#d8aa71', '#8a6038', '#c99a60', '#5a3c20']
  for (let i = 0; i < 26000; i++) {
    ctx.fillStyle = colors[Math.floor(r() * colors.length)]
    const s = 0.6 + r() * 1.9
    ctx.fillRect(r() * 1024, r() * 640, s, s)
  }
  return canvas
}

export function plankCanvas() {
  const { canvas, ctx } = makeCanvas(1024, 1024)
  const r = rng(23)
  const pw = 128
  for (let i = 0; i < 1024 / pw; i++) {
    const base = 34 + Math.floor(r() * 14)
    ctx.fillStyle = `rgb(${base + 6},${base},${base - 6})`
    ctx.fillRect(i * pw, 0, pw, 1024)
    for (let k = 0; k < 40; k++) {
      ctx.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.08})`
      ctx.fillRect(i * pw + r() * pw, 0, 1 + r() * 2, 1024)
    }
    ctx.fillStyle = 'rgba(0,0,0,0.6)'
    ctx.fillRect(i * pw, 0, 4, 1024)
  }
  return canvas
}

export function deskCanvas() {
  const { canvas, ctx } = makeCanvas(1024, 1024)
  ctx.fillStyle = '#4a311c'
  ctx.fillRect(0, 0, 1024, 1024)
  const r = rng(37)
  for (let i = 0; i < 260; i++) {
    const y = r() * 1024
    ctx.strokeStyle = r() > 0.5 ? `rgba(30,18,8,${0.15 + r() * 0.2})` : `rgba(120,84,48,${0.1 + r() * 0.15})`
    ctx.lineWidth = 1 + r() * 3
    ctx.beginPath()
    ctx.moveTo(0, y)
    for (let x = 0; x <= 1024; x += 64) ctx.lineTo(x, y + Math.sin(x / 140 + i) * 4)
    ctx.stroke()
  }
  return canvas
}

/** Polaroid: 512 x 614. Calls onUpdate after the photo finishes loading. */
export function polaroidCanvas(opts: { caption: string; src?: string; portrait?: boolean; seed: number }, onUpdate: () => void) {
  const { canvas, ctx } = makeCanvas(512, 614)
  const draw = () => {
    ctx.fillStyle = '#f0eadf'
    ctx.fillRect(0, 0, 512, 614)
    paperGrain(ctx, 512, 614, opts.seed, 0.04)
    const img = opts.src ? getImage(opts.src, () => { draw(); onUpdate() }) : null
    if (img) drawCover(ctx, img, 26, 26, 460, 360)
    else if (opts.portrait) drawSilhouette(ctx, 26, 26, 460, 360)
    else drawPlaceholderShot(ctx, 26, 26, 460, 360, opts.seed)
    ctx.fillStyle = INK
    ctx.textAlign = 'center'
    ctx.font = `700 40px ${FONT}`
    const lines = wrapText(ctx, opts.caption, 440).slice(0, 3)
    lines.forEach((line, i) => ctx.fillText(line, 256, 452 + i * 50))
    ctx.textAlign = 'left'
  }
  draw()
  return canvas
}

export function noteCanvas(text: string, seed: number) {
  const { canvas, ctx } = makeCanvas(512, 512)
  const g = ctx.createLinearGradient(0, 0, 512, 512)
  g.addColorStop(0, '#f0d257')
  g.addColorStop(1, '#ddb93c')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 512, 512)
  paperGrain(ctx, 512, 512, seed, 0.05)
  ctx.fillStyle = 'rgba(0,0,0,0.08)'
  ctx.fillRect(0, 0, 512, 40)
  ctx.fillStyle = INK
  ctx.textAlign = 'center'
  ctx.font = `700 78px ${FONT}`
  const lines = wrapText(ctx, text, 440)
  const total = lines.length * 92
  lines.forEach((line, i) => ctx.fillText(line, 256, 256 - total / 2 + 70 + i * 92))
  return canvas
}

export function folderCanvas(text: string) {
  const { canvas, ctx } = makeCanvas(512, 360)
  ctx.fillStyle = '#c8a565'
  ctx.beginPath()
  ctx.roundRect(24, 0, 190, 60, 12)
  ctx.fill()
  ctx.fillStyle = '#d6b679'
  ctx.fillRect(0, 36, 512, 324)
  paperGrain(ctx, 512, 360, 5, 0.05)
  ctx.strokeStyle = 'rgba(42,33,25,0.35)'
  ctx.lineWidth = 3
  ctx.strokeRect(40, 120, 432, 150)
  ctx.fillStyle = INK
  ctx.textAlign = 'center'
  ctx.font = `700 54px ${FONT}`
  const lines = wrapText(ctx, text, 400)
  lines.forEach((line, i) => ctx.fillText(line, 256, 190 + i * 62 - (lines.length - 1) * 31 + 18))
  return canvas
}

export function tagCanvas(text: string) {
  const { canvas, ctx } = makeCanvas(512, 150)
  ctx.fillStyle = '#ead9a8'
  ctx.fillRect(0, 0, 512, 150)
  paperGrain(ctx, 512, 150, 3, 0.05)
  ctx.fillStyle = INK
  ctx.textAlign = 'center'
  ctx.font = `700 70px ${FONT}`
  ctx.letterSpacing = '10px'
  ctx.fillText(text, 262, 100)
  return canvas
}

/** Leather book cover. small = the closed books in the desk stack (title near the top so it shows). */
/** Book cover. small is a lower-resolution copy for the piles on the desk, with the same layout,
 * so a book can hand over from one to the other without the title moving. */
export function coverCanvas(title: string, color: string, small = false) {
  const W = small ? 512 : 1024
  const H = small ? 690 : 1380
  const { canvas, ctx } = makeCanvas(W, H)
  const g = ctx.createLinearGradient(0, 0, W, H)
  g.addColorStop(0, color)
  g.addColorStop(1, '#120806')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  paperGrain(ctx, W, H, title.length * 7, 0.06)
  const spine = ctx.createLinearGradient(0, 0, W * 0.08, 0)
  spine.addColorStop(0, 'rgba(0,0,0,0.45)')
  spine.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = spine
  ctx.fillRect(0, 0, W, H)
  const s = W / 1024
  ctx.strokeStyle = '#d8b46a'
  ctx.lineWidth = 5 * s
  ctx.strokeRect(80 * s, 80 * s, W - 160 * s, H - 160 * s)
  ctx.lineWidth = 2 * s
  ctx.strokeRect(100 * s, 100 * s, W - 200 * s, H - 200 * s)
  ctx.fillStyle = '#d8b46a'
  ctx.textAlign = 'center'
  ctx.font = `700 ${38 * s}px ${FONT}`
  ctx.letterSpacing = `${8 * s}px`
  ctx.fillText('HỒ SƠ VỤ ÁN', W / 2, 190 * s)
  ctx.letterSpacing = '0px'
  ctx.font = `700 ${92 * s}px ${FONT}`
  const lines = title.split('\n').flatMap((t) => wrapText(ctx, t, W - 260 * s))
  lines.forEach((line, i) => ctx.fillText(line, W / 2, (300 + i * 108) * s))
  return canvas
}
