// How a closed book travels between its pile and the middle of the desk. p runs from 0 (in the
// pile) to 1 (on the desk, where the real flip-book takes over); going back runs the same path.

export type Pose = { x: number; y: number; z: number; rotY: number; sx: number; sy: number; sz: number }

/** Share of the trip spent sliding out of the pile sideways, under the books above it. */
export const SLIDE = 0.3

const clamp01 = (t: number) => Math.min(1, Math.max(0, t))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => t * t * (3 - 2 * t)
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

/**
 * How far a book has left its pile, from 0 to 1, for the books above it: they settle into the gap
 * once it is clear of the pile, and rise again before it slides back in.
 */
export function outOfPile(p: number) {
  return smooth(clamp01((p - SLIDE) / 0.15))
}

/**
 * Pose at progress p. The book first slides sideways to x = slideTo at its slot height and pile
 * size (slide = share of the trip, 0 to skip), then grows, turns and lands on the desk pose with a
 * small lift on the way.
 */
export function travelPose(from: Pose, slideTo: number, slide: number, to: Pose, p: number, lift: number, out: Pose): Pose {
  if (p <= 0) return Object.assign(out, from)
  if (p >= 1) return Object.assign(out, to)
  if (slide > 0 && p <= slide) {
    Object.assign(out, from)
    out.x = lerp(from.x, slideTo, smooth(p / slide))
    return out
  }
  const u = slide > 0 ? (p - slide) / (1 - slide) : p
  const e = easeInOut(u)
  out.x = lerp(slide > 0 ? slideTo : from.x, to.x, e)
  out.y = lerp(from.y, to.y, e) + lift * Math.sin(Math.PI * u)
  out.z = lerp(from.z, to.z, e)
  out.rotY = lerp(from.rotY, to.rotY, e)
  out.sx = lerp(from.sx, to.sx, e)
  out.sy = lerp(from.sy, to.sy, e)
  out.sz = lerp(from.sz, to.sz, e)
  return out
}
