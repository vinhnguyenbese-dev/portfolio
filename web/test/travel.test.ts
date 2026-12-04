import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SLIDE, outOfPile, travelPose, type Pose } from '../src/three/travel.ts'

const slot: Pose = { x: -0.63, y: 0.08, z: 0.5, rotY: 0.06, sx: 0.5, sy: 1.5, sz: 0.5 }
const center: Pose = { x: 0.236, y: 0, z: 0.64, rotY: 0, sx: 1, sy: 1, sz: 1 }
const slideTo = -0.36
const at = (p: number, slide = SLIDE) => travelPose(slot, slideTo, slide, center, p, 0.1, {} as Pose)

const close = (a: number, b: number) => Math.abs(a - b) < 1e-9

test('the trip starts exactly in the pile and ends exactly on the desk', () => {
  assert.deepEqual(at(0), slot)
  assert.deepEqual(at(1), center)
})

test('the book first slides out sideways at its own height and size', () => {
  for (const p of [0.05, 0.15, SLIDE * 0.99]) {
    const pose = at(p)
    assert.ok(close(pose.y, slot.y), `y at p=${p} is ${pose.y}`)
    assert.ok(close(pose.sx, slot.sx) && close(pose.sy, slot.sy), `scale at p=${p}`)
    assert.ok(pose.x > slot.x && pose.x < slideTo, `x at p=${p} is ${pose.x}`)
  }
  const out = at(SLIDE)
  assert.ok(close(out.x, slideTo) && close(out.y, slot.y))
})

test('after sliding out it moves on toward the desk without jumping', () => {
  const step = 0.001
  let prev = at(SLIDE)
  for (let p = SLIDE + step; p <= 1; p += step) {
    const pose = at(p)
    for (const k of ['x', 'y', 'z', 'sx'] as const) {
      assert.ok(Math.abs(pose[k] - prev[k]) < 0.01, `${k} jumps at p=${p.toFixed(3)}`)
    }
    prev = pose
  }
})

test('a book with nowhere to slide from travels straight away', () => {
  const pose = travelPose(slot, slot.x, 0, center, 0.5, 0.1, {} as Pose)
  assert.ok(pose.x > slot.x && pose.x < center.x)
})

test('books above settle only once the book below is out of the pile, and rise before it slides back in', () => {
  assert.equal(outOfPile(0), 0)
  assert.equal(outOfPile(SLIDE), 0)
  assert.equal(outOfPile(1), 1)
  assert.ok(outOfPile(SLIDE + 0.05) > 0 && outOfPile(SLIDE + 0.05) < 1)
})
