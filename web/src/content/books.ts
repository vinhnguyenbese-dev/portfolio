import { CONTENT_BOTTOM, type Block } from '../three/pageCanvas'
import { wrapUnits } from '../three/words'
import { contact, contentVersion, experience, profile, projects, skills, type Project } from './portfolio'

export type Spread = { L: Block[]; R: Block[] }
export type BookSpec = { id: string; title: string; color: string; spreads: Spread[] }

export const ABOUT = 'about'
export const SKILLS = 'skills'
export const EXPERIENCE = 'exp'
export const CONTACT = 'contact'

export const featuredProjects = projects.filter((p) => p.featured).slice(0, 4)
export const firstProjectId = (featuredProjects[0] ?? projects[0])?.id

export function isProject(id: string | null) {
  return !!id && projects.some((p) => p.id === id)
}

// The content may leave fields empty (a CV rarely gives team size or lessons learned): such a field
// is left off the page rather than printed as a bare label or a link to nowhere.

/** Table rows that have a value. */
function filled(rows: [string, string | undefined][]): [string, string][] {
  return rows.filter((r): r is [string, string] => !!r[1]?.trim())
}

function caseNo(p: Project) {
  return String(projects.indexOf(p) + 1).padStart(2, '0')
}

// Page heights in canvas pixels, mirroring the sizes in pageCanvas.ts (text scaled by 1.24). The page
// font is monospace (every glyph 0.6 em wide), so a line holds a fixed number of characters: 22 in a
// heading (62 px font, 820 px column), 31 in a list item (41 px font, 765 px after the bullet).
const PAGE_TOP = 96

/** Lines that wrapText's greedy word wrap gives for this text. */
function wrapLines(text: string, perLine: number) {
  let lines = 1
  let len = 0
  for (const word of wrapUnits(text.normalize('NFC'))) {
    if (!len) len = word.length
    else if (len + 1 + word.length <= perLine) len += 1 + word.length
    else {
      lines++
      len = word.length
    }
  }
  return lines
}
const headingHeight = (text: string) => wrapLines(text, 22) * 77 + 50
const LABEL_HEIGHT = 82
const itemHeight = (text: string) => wrapLines(text, 31) * 60 + 15

type Section = { label?: string; items: string[] }

/**
 * Lays out headed lists over as many pages as they need. Pages after the first repeat the heading
 * with "(TIẾP)"; a section that breaks across pages keeps its items in order and its label on the first.
 */
function flowPages(heading: string, sections: Section[]): Block[][] {
  const pages: Block[][] = []
  let page: Block[] = []
  let y = 0
  const newPage = () => {
    const h = pages.length ? `${heading} (TIẾP)` : heading
    page = [{ t: 'h', text: h }]
    pages.push(page)
    y = PAGE_TOP + headingHeight(h)
  }
  newPage()
  for (const sec of sections) {
    if (!sec.items.length) continue
    let list: string[] | null = null
    if (sec.label) {
      if (y + LABEL_HEIGHT + itemHeight(sec.items[0]) > CONTENT_BOTTOM && page.length > 1) newPage()
      page.push({ t: 'label', text: sec.label })
      y += LABEL_HEIGHT
    }
    for (const item of sec.items) {
      const h = itemHeight(item)
      if (y + h > CONTENT_BOTTOM && page.length > 1) {
        newPage()
        list = null
      }
      if (!list) {
        list = []
        page.push({ t: 'list', items: list })
      }
      list.push(item)
      y += h
    }
  }
  return pages
}

/** Pairs pages into spreads; an odd count gets the closing stamp on a page of its own. */
function toSpreads(pages: Block[][]): Spread[] {
  const spreads: Spread[] = []
  for (let i = 0; i < pages.length; i += 2) spreads.push({ L: pages[i], R: pages[i + 1] })
  return spreads
}

function projectBook(p: Project): BookSpec {
  const no = caseNo(p)
  const gallery = p.images && p.images.length ? p.images : [undefined, undefined, undefined, undefined]
  const stamp: Block = { t: 'stamp', text: 'HẾT HỒ SƠ' }
  const tech: Block[] = [
    { t: 'h', text: 'CÔNG NGHỆ' },
    { t: 'chips', items: p.tech },
    ...(p.links.length ? [{ t: 'label', text: 'Đường dẫn' } as Block, { t: 'links', items: p.links } as Block] : []),
  ]
  const pages: Block[][] = [
    [{ t: 'img', src: p.cover, caption: 'Ảnh chụp màn hình chính' }],
    [
      { t: 'kicker', text: `VỤ #${no}` },
      { t: 'h', text: p.title.toUpperCase() },
      { t: 'kv', rows: filled([['Vai trò', p.role], ['Thời gian', p.duration], ['Nhóm', p.team]]) },
      { t: 'label', text: 'Tóm tắt' },
      { t: 'p', text: p.summary },
    ],
    [{ t: 'h', text: 'VẤN ĐỀ' }, { t: 'p', text: p.problem }],
    [{ t: 'h', text: 'KIẾN TRÚC' }, { t: 'arch', nodes: p.architecture }],
    ...flowPages('TÔI ĐÃ LÀM GÌ', [{ items: p.work }]),
    [{ t: 'h', text: 'HÌNH ẢNH' }, { t: 'gallery', srcs: gallery }],
    ...flowPages('KẾT QUẢ', [{ items: p.results }, { label: 'Bài học', items: p.lessons }]),
  ]
  // The stamp shares the technology page, unless that would leave the last spread half empty.
  if (pages.length % 2) pages.push([...tech, stamp])
  else pages.push(tech, [stamp])
  return {
    id: p.id,
    title: `VỤ #${no}\n${p.title.toUpperCase()}`,
    color: p.color,
    spreads: toSpreads(pages),
  }
}

function aboutBook(): BookSpec {
  return {
    id: ABOUT,
    title: 'HỒ SƠ\nĐỐI TƯỢNG',
    color: '#3b2a1a',
    spreads: [
      {
        L: [{ t: 'img', src: profile.photo, portrait: true, caption: 'Ảnh chân dung' }],
        R: [
          { t: 'h', text: 'HỒ SƠ ĐỐI TƯỢNG' },
          {
            t: 'kv',
            rows: filled([
              ['Tên', profile.name],
              ['Vai trò', profile.role],
              ['Kinh nghiệm', profile.years],
              ['Đang tìm', profile.seeking],
              ['Nơi ở', profile.location],
            ]),
          },
        ],
      },
      {
        L: [{ t: 'h', text: 'GIỚI THIỆU' }, { t: 'p', text: profile.intro }],
        R: [{ t: 'h', text: 'NGOÀI GIỜ CODE' }, { t: 'p', text: profile.outside }],
      },
    ],
  }
}

/** Skill groups per page: a fourth group of long chips runs off the bottom of the page. */
const GROUPS_PER_PAGE = 3

function skillsBook(): BookSpec {
  const groupPages: Block[][] = []
  for (let i = 0; i < Math.max(1, skills.groups.length); i += GROUPS_PER_PAGE) {
    groupPages.push([
      { t: 'h', text: i === 0 ? 'KỸ NĂNG' : 'KỸ NĂNG (TIẾP)' },
      ...skills.groups.slice(i, i + GROUPS_PER_PAGE).flatMap((g): Block[] => [
        { t: 'label', text: g.name },
        { t: 'chips', items: g.items },
      ]),
    ])
  }
  const clues: Block[] = skills.onBoard.flatMap((s): Block[] => {
    const used = projects.filter((p) => p.tech.includes(s)).map((p) => p.short)
    return [
      { t: 'label', text: s },
      { t: 'p', text: used.length ? used.join(', ') : 'Chưa có dự án trên bàn' },
    ]
  })
  const pages: Block[][] = [
    ...groupPages,
    [{ t: 'h', text: 'MANH MỐI' }, { t: 'p', text: 'Mỗi kỹ năng dẫn tới những dự án đã dùng nó.' }, ...clues],
  ]
  if (pages.length % 2) pages.push([{ t: 'stamp', text: 'HẾT HỒ SƠ' }])
  return { id: SKILLS, title: 'KỸ NĂNG', color: '#2a2a2a', spreads: toSpreads(pages) }
}

function experienceBook(): BookSpec {
  return {
    id: EXPERIENCE,
    title: 'KINH NGHIỆM',
    color: '#33261a',
    spreads: [
      {
        L: [
          { t: 'h', text: 'KINH NGHIỆM' },
          { t: 'timeline', items: experience.map((e) => ({ when: e.when, what: `${e.company}, ${e.role}` })) },
        ],
        R: [
          { t: 'h', text: 'GHI CHÉP' },
          ...experience.flatMap((e): Block[] => [
            { t: 'label', text: e.company },
            { t: 'list', items: e.notes },
          ]),
        ],
      },
    ],
  }
}

function contactBook(): BookSpec {
  return {
    id: CONTACT,
    title: 'LIÊN HỆ',
    color: '#4a1717',
    spreads: [
      {
        L: [{ t: 'img', src: profile.photo, portrait: true, caption: 'Liên hệ trực tiếp' }],
        R: [
          { t: 'h', text: 'LIÊN HỆ' },
          {
            t: 'links',
            items: [
              { label: 'Email', url: contact.email ? `mailto:${contact.email}` : '' },
              { label: 'GitHub', url: contact.github },
              { label: 'LinkedIn', url: contact.linkedin },
            ].filter((l) => l.url),
          },
          ...(contact.cv ? [{ t: 'stamp', text: 'TẢI CV (PDF)', url: contact.cv } as Block] : []),
        ],
      },
    ],
  }
}

const cache = new Map<string, BookSpec>()
let cacheVersion = -1

export function getBook(id: string): BookSpec {
  if (cacheVersion !== contentVersion) {
    cache.clear()
    cacheVersion = contentVersion
  }
  let b = cache.get(id)
  if (b) return b
  const p = projects.find((x) => x.id === id)
  if (p) b = projectBook(p)
  else if (id === ABOUT) b = aboutBook()
  else if (id === SKILLS) b = skillsBook()
  else if (id === EXPERIENCE) b = experienceBook()
  else if (id === CONTACT) b = contactBook()
  else throw new Error(`Unknown book: ${id}`)
  cache.set(id, b)
  return b
}
