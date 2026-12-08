import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BEND, pageBend } from '../src/three/leafMotion.ts'

const close = (a: number, b: number) => Math.abs(a - b) < 1e-9

test('a page turned by hand curls its outer edge behind the turn, most when upright', () => {
  assert.ok(close(pageBend(Math.PI / 2, 1, false), BEND))
  assert.ok(close(pageBend(Math.PI / 2, -1, false), -BEND))
  assert.ok(close(pageBend(0, 1, false), 0))
  assert.ok(close(pageBend(Math.PI, -1, false), 0))
})

test('pages stay flat while the whole book closes, so they shut together with the cover', () => {
  for (const angle of [3, 2, Math.PI / 2, 1, 0.3, 0.05]) {
    assert.equal(pageBend(angle, -1, true), 0, `bend at ${angle} rad`)
  }
})
