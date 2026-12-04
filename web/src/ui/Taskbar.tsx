import { ABOUT, CONTACT, EXPERIENCE, SKILLS, firstProjectId, isProject } from '../content/books'
import { useStore } from '../state/store'

const ITEMS = [
  { key: 'board', label: 'Bảng' },
  { key: ABOUT, label: 'Hồ sơ' },
  { key: 'projects', label: 'Dự án' },
  { key: SKILLS, label: 'Kỹ năng' },
  { key: EXPERIENCE, label: 'Kinh nghiệm' },
  { key: CONTACT, label: 'Liên hệ' },
]

/** The tab hanging from the top edge of the screen. */
export function Taskbar() {
  const view = useStore((s) => s.view)
  const wantBook = useStore((s) => s.wantBook)
  const openBook = useStore((s) => s.openBook)
  const goUp = useStore((s) => s.goUp)
  const active = view === 'board' || !wantBook ? 'board' : isProject(wantBook) ? 'projects' : wantBook

  const go = (key: string) => {
    if (key === 'board') goUp()
    else if (key === 'projects') {
      if (firstProjectId) openBook(isProject(wantBook) ? wantBook! : firstProjectId)
    } else openBook(key)
  }

  return (
    <nav className="taskbar" aria-label="Điều hướng">
      <svg className="taskbar-shape" viewBox="0 0 1000 80" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 0 C 22 0 32 8 40 22 L 60 58 Q 70 76 92 76 L 908 76 Q 930 76 940 58 L 960 22 C 968 8 978 0 1000 0 Z" />
      </svg>
      <ul>
        {ITEMS.map((it) => (
          <li key={it.key}>
            <button type="button" className={active === it.key ? 'on' : ''} aria-current={active === it.key ? 'page' : undefined} onClick={() => go(it.key)}>
              {it.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
