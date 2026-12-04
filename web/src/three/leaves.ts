import type { Spread } from '../content/books'
import type { Block } from './pageCanvas'

/** Which way a page's corner arrow turns the book: 1 forward, -1 back. */
export type Turn = 1 | -1
export type FaceSpec = { blocks: Block[]; side: 'L' | 'R'; seed: number; turn?: Turn }
export type LeafSpec = { front: FaceSpec | null; back: FaceSpec }

/**
 * Lays spreads onto leaves hinged at the spine. Leaf 0 is the front cover (cover art on top, so no
 * page there; first left page inside). Leaf j > 0 carries spread j-1's right page on its front and
 * spread j's left page on its back. The last right page is glued to the back cover.
 *
 * Right pages get a forward arrow and left pages a back arrow, except the first left page (turning
 * back from there would shut the book) and the last right page (nothing left to turn).
 */
export function bookFaces(spreads: Spread[]): { leaves: LeafSpec[]; base: FaceSpec } {
  const leaves: LeafSpec[] = [{ front: null, back: { blocks: spreads[0].L, side: 'L', seed: 1 } }]
  for (let j = 1; j < spreads.length; j++) {
    leaves.push({
      front: { blocks: spreads[j - 1].R, side: 'R', seed: j * 2, turn: 1 },
      back: { blocks: spreads[j].L, side: 'L', seed: j * 2 + 1, turn: -1 },
    })
  }
  const base: FaceSpec = { blocks: spreads[spreads.length - 1].R, side: 'R', seed: 99 }
  return { leaves, base }
}
