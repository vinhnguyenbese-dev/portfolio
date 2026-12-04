// Run with: npm test (node --test, no extra dependencies).
import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { useStore } from '../src/state/store.ts'

const initial = useStore.getState()
const s = () => useStore.getState()
const pick = () => {
  const { view, wantBook, shownBook, phase } = s()
  return { view, wantBook, shownBook, phase }
}

beforeEach(() => useStore.setState(initial, true))

/** Opens a book from the board and lets it reach the middle of the desk. */
function openAndArrive(id: string) {
  s().openBook(id)
  s().arrived()
}

test('opening from the board fetches the book out of its pile, then opens it', () => {
  s().openBook('chat')
  assert.deepEqual(pick(), { view: 'desk', wantBook: 'chat', shownBook: 'chat', phase: 'fetch' })
  s().arrived()
  assert.equal(s().phase, 'open')
})

test('switching books closes the open one, puts it back, then fetches the next', () => {
  openAndArrive('chat')
  s().openBook('shop')
  assert.deepEqual(pick(), { view: 'desk', wantBook: 'shop', shownBook: 'chat', phase: 'open' })
  s().bookClosed()
  assert.deepEqual(pick(), { view: 'desk', wantBook: 'shop', shownBook: 'chat', phase: 'stow' })
  s().stowed()
  assert.deepEqual(pick(), { view: 'desk', wantBook: 'shop', shownBook: 'shop', phase: 'fetch' })
  s().arrived()
  assert.equal(s().phase, 'open')
})

test('asking for another book while one is on its way sends the first one back', () => {
  s().openBook('chat')
  s().openBook('shop')
  assert.deepEqual(pick(), { view: 'desk', wantBook: 'shop', shownBook: 'chat', phase: 'stow' })
  s().stowed()
  assert.deepEqual(pick(), { view: 'desk', wantBook: 'shop', shownBook: 'shop', phase: 'fetch' })
})

test('asking again for a book that is going back turns it around', () => {
  openAndArrive('chat')
  s().openBook('shop')
  s().bookClosed()
  s().openBook('chat')
  assert.deepEqual(pick(), { view: 'desk', wantBook: 'chat', shownBook: 'chat', phase: 'fetch' })
})

test('asking again for the open book while it closes keeps it open', () => {
  openAndArrive('chat')
  s().openBook('shop')
  s().openBook('chat')
  assert.deepEqual(pick(), { view: 'desk', wantBook: 'chat', shownBook: 'chat', phase: 'open' })
})

test('looking up waits for the open book to close, then the camera goes up while it is put away', () => {
  openAndArrive('chat')
  s().goUp()
  assert.deepEqual(pick(), { view: 'desk', wantBook: null, shownBook: 'chat', phase: 'open' })
  s().bookClosed()
  assert.deepEqual(pick(), { view: 'board', wantBook: null, shownBook: 'chat', phase: 'stow' })
  s().stowed()
  assert.equal(s().shownBook, null)
  assert.equal(s().view, 'board')
})

test('looking up while a book is on its way sends it back at once', () => {
  s().openBook('chat')
  s().goUp()
  assert.deepEqual(pick(), { view: 'board', wantBook: null, shownBook: 'chat', phase: 'stow' })
})

test('late or repeated reports from the scene change nothing', () => {
  openAndArrive('chat')
  const before = pick()
  s().arrived()
  s().stowed()
  assert.deepEqual(pick(), before)
  s().bookClosed() // only the book itself reports this, after closing; here it is still wanted
  assert.deepEqual(pick(), before)
})
