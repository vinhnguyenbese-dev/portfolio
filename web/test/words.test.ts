import assert from 'node:assert/strict'
import { test } from 'node:test'
import { wrapUnits } from '../src/three/words.ts'

test('a before-and-after figure stays on one line', () => {
  assert.deepEqual(wrapUnits('Danh sách đơn hàng: 27 s → 0.9 s CPU'), [
    'Danh', 'sách', 'đơn', 'hàng:', '27 s → 0.9 s', 'CPU',
  ])
  assert.deepEqual(wrapUnits('Danh sách thiết kế: 14.7 s → 0.3 s').at(-1), '14.7 s → 0.3 s')
})

test('a number keeps its short unit', () => {
  assert.deepEqual(wrapUnits('tải 120 MB trong 3 ms'), ['tải', '120 MB', 'trong', '3 ms'])
})

test('an arrow between words, not figures, may still break', () => {
  assert.deepEqual(wrapUnits('handler → service → repository'), ['handler', '→', 'service', '→', 'repository'])
})

test('ordinary words still break at every space', () => {
  assert.deepEqual(wrapUnits('42 shop Etsy và 2 store Amazon'), ['42', 'shop', 'Etsy', 'và', '2', 'store', 'Amazon'])
})
