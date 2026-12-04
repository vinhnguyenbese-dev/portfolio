import { useEffect } from 'react'
import { projects } from '../content/portfolio'
import { useStore } from '../state/store'

/** Hint line at the bottom of the screen, plus the desk buttons: previous case, look up, next case. */
export function Hud() {
  const view = useStore((s) => s.view)
  const wantBook = useStore((s) => s.wantBook)
  const goUp = useStore((s) => s.goUp)
  const openBook = useStore((s) => s.openBook)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') goUp()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [goUp])

  if (view === 'board') {
    return (
      <div className="hud">
        <p className="hint">Bấm vào một món trên bảng để mở hồ sơ</p>
      </div>
    )
  }

  const idx = projects.findIndex((p) => p.id === wantBook)
  const prev = idx > 0 ? projects[idx - 1] : null
  const next = idx >= 0 && idx < projects.length - 1 ? projects[idx + 1] : null

  return (
    <div className="hud">
      <p className="hint">Kéo mép trang hoặc bấm mũi tên ở góc để lật · Bấm chữ xanh để mở link · Esc để nhìn lên</p>
      <div className="hud-row">
        {idx >= 0 && (
          <button type="button" className="up" disabled={!prev} onClick={() => prev && openBook(prev.id)}>
            &#8249; Vụ trước
          </button>
        )}
        <button type="button" className="up" onClick={goUp}>
          &#8593; Nhìn lên bảng
        </button>
        {idx >= 0 && (
          <button type="button" className="up" disabled={!next} onClick={() => next && openBook(next.id)}>
            Vụ sau &#8250;
          </button>
        )}
      </div>
    </div>
  )
}
