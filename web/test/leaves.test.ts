import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Spread } from '../src/content/books.ts'
import { bookFaces } from '../src/three/leaves.ts'

const spread = (n: number): Spread => ({ L: [{ t: 'h', text: `L${n}` }], R: [{ t: 'h', text: `R${n}` }] })
const name = (f: { blocks: { t: string; text?: string }[] }) => f.blocks[0].text

test('every page that can be turned shows its arrow, pointing the way it turns', () => {
  const { leaves, base } = bookFaces([spread(0), spread(1), spread(2)])
  const faces = [...leaves.flatMap((l) => (l.front ? [l.front, l.back] : [l.back])), base]
  assert.deepEqual(
    faces.map((f) => [name(f), f.side, f.turn]),
    [
      ['L0', 'L', undefined], // inside the front cover: nothing to turn back to
      ['R0', 'R', 1],
      ['L1', 'L', -1],
      ['R1', 'R', 1],
      ['L2', 'L', -1],
      ['R2', 'R', undefined], // glued to the back cover: nothing left to turn
    ],
  )
})

test('a one-spread book has no arrows', () => {
  const { leaves, base } = bookFaces([spread(0)])
  assert.equal(leaves.length, 1)
  assert.equal(leaves[0].front, null, 'the cover is not a page')
  assert.equal(leaves[0].back.turn, undefined)
  assert.equal(base.turn, undefined)
})
