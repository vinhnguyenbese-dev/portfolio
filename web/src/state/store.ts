import { create } from 'zustand'

export type View = 'board' | 'desk'

/**
 * Where the shown book is: on its way from its pile to the middle of the desk ('fetch'), lying
 * there as the real flip-book ('open', including while it opens and closes), or on its way back
 * ('stow'). Only one book is out of the piles at a time, so a swap is: close, stow, fetch, open.
 */
export type Phase = 'fetch' | 'open' | 'stow'

type State = {
  /** Where the camera looks. */
  view: View
  /** When the view last changed (performance.now()), so the scene can wait for the camera. */
  viewChangedAt: number
  /** The book the visitor asked for; null means "go back to the board". */
  wantBook: string | null
  /** The book out of its pile. Meaningful together with phase. */
  shownBook: string | null
  phase: Phase
  /** Bumped on every open request, so a book the visitor closed by hand opens again. */
  openNonce: number
  openBook: (id: string) => void
  goUp: () => void
  /** Reported by the scene: the shown book reached the middle of the desk. */
  arrived: () => void
  /** Reported by the open book once it has finished closing. */
  bookClosed: () => void
  /** Reported by the scene: the shown book is back in its pile. */
  stowed: () => void
}

export const useStore = create<State>((set, get) => {
  const viewPatch = (view: View) => (get().view === view ? { view } : { view, viewChangedAt: performance.now() })
  return {
    view: 'board',
    viewChangedAt: 0,
    wantBook: null,
    shownBook: null,
    phase: 'fetch',
    openNonce: 0,
    openBook: (id) => {
      const { shownBook, phase, openNonce } = get()
      const patch = { ...viewPatch('desk'), wantBook: id, openNonce: openNonce + 1 }
      if (!shownBook) set({ ...patch, shownBook: id, phase: 'fetch' })
      // The same book: turn it around if it was going back.
      else if (shownBook === id) set({ ...patch, phase: phase === 'stow' ? 'fetch' : phase })
      // Another book: an open one closes first (the book reports bookClosed); one still on its way goes back.
      else set({ ...patch, phase: phase === 'fetch' ? 'stow' : phase })
    },
    goUp: () => {
      const { shownBook, phase } = get()
      // An open book closes in view first; anything else is put away while the camera goes up.
      const waitForClose = shownBook !== null && phase === 'open'
      set({ ...viewPatch(waitForClose ? 'desk' : 'board'), wantBook: null, phase: phase === 'fetch' ? 'stow' : phase })
    },
    arrived: () => {
      const { shownBook, wantBook, phase } = get()
      if (!shownBook || phase !== 'fetch') return
      set({ phase: wantBook === shownBook ? 'open' : 'stow' })
    },
    bookClosed: () => {
      const { shownBook, wantBook, phase } = get()
      if (!shownBook || phase !== 'open' || wantBook === shownBook) return
      set({ ...viewPatch(wantBook ? 'desk' : 'board'), phase: 'stow' })
    },
    stowed: () => {
      const { shownBook, wantBook, phase } = get()
      if (!shownBook || phase !== 'stow') return
      set({ shownBook: wantBook, phase: 'fetch' })
    },
  }
})
