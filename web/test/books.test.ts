import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setContent, type Portfolio, type Project } from '../src/content/portfolio.ts'

function project(over: Partial<Project>): Project {
  return {
    id: 'p', title: 'Dự án', short: 'Dự án', role: 'Backend', duration: '2026', team: '', summary: 'Tóm tắt',
    problem: 'Vấn đề', architecture: [], work: ['Việc'], results: ['Kết quả'], lessons: [], tech: ['Go'],
    links: [], color: '#333333', ...over,
  }
}

function content(over: Partial<Portfolio> = {}): Portfolio {
  return {
    profile: { name: 'Tên', role: 'Backend', years: '1 năm', seeking: '', location: 'Bảo Lộc', intro: 'Giới thiệu', outside: 'Ngoài giờ' },
    projects: [project({})],
    skills: { groups: [], onBoard: [] },
    experience: [],
    contact: { email: 'a@example.com', github: 'https://github.com/a', linkedin: '', cv: '' },
    ...over,
  }
}

// As in main.tsx: content is set before the books module loads, since it reads the content on load.
setContent(content())
const { ABOUT, CONTACT, SKILLS, getBook } = await import('../src/content/books.ts')

const blocks = (id: string) => getBook(id).spreads.flatMap((s) => [...s.L, ...s.R])
const labels = (id: string) => blocks(id).flatMap((b) => (b.t === 'label' ? [b.text] : []))
const rows = (id: string) => blocks(id).flatMap((b) => (b.t === 'kv' ? b.rows : []))
const linkUrls = (id: string) => blocks(id).flatMap((b) => (b.t === 'links' ? b.items.map((l) => l.url) : []))

test('empty project fields leave no blank rows or empty headings', () => {
  setContent(content({ projects: [project({ id: 'empty', team: '', lessons: [], links: [] })] }))
  assert.ok(!rows('empty').some(([, v]) => !v), `blank row in ${JSON.stringify(rows('empty'))}`)
  assert.ok(!labels('empty').includes('Bài học'))
  assert.ok(!labels('empty').includes('Đường dẫn'))
})

test('filled project fields still show', () => {
  const links = [{ label: 'GitHub', url: 'https://github.com/a/x' }]
  setContent(content({ projects: [project({ id: 'full', team: '1 người', lessons: ['Bài'], links })] }))
  assert.ok(rows('full').some(([k, v]) => k === 'Nhóm' && v === '1 người'))
  assert.ok(labels('full').includes('Bài học'))
  assert.deepEqual(linkUrls('full'), ['https://github.com/a/x'])
})

test('contact links without an address are left out instead of opening a blank tab', () => {
  setContent(content())
  assert.deepEqual(linkUrls(CONTACT), ['mailto:a@example.com', 'https://github.com/a'])
  assert.ok(!blocks(CONTACT).some((b) => b.t === 'stamp'), 'no CV, so no download stamp')
})

test('the profile leaves out rows it has no value for', () => {
  setContent(content())
  assert.ok(!rows(ABOUT).some(([k]) => k === 'Đang tìm'))
})

test('books follow newly loaded content', () => {
  setContent(content())
  getBook(CONTACT)
  setContent(content({ contact: { email: 'b@example.com', github: '', linkedin: 'https://linkedin.com/in/b', cv: '/media/cv.pdf' } }))
  assert.deepEqual(linkUrls(CONTACT), ['mailto:b@example.com', 'https://linkedin.com/in/b'])
  assert.ok(blocks(CONTACT).some((b) => b.t === 'stamp'))
})

const group = (name: string) => ({ name, items: ['Go', 'C#', 'SQL Server', 'Docker Compose', 'Azure Blob Storage'] })
const groupsPerPage = (id: string) =>
  getBook(id).spreads.flatMap((s) => [s.L, s.R]).map((page) => page.filter((b) => b.t === 'chips').length)

test('a long skill list flows over several pages instead of running off the first one', () => {
  setContent(content({ skills: { groups: ['A', 'B', 'C', 'D', 'E'].map(group), onBoard: ['Go'] } }))
  const counts = groupsPerPage(SKILLS)
  assert.ok(Math.max(...counts) <= 3, `groups per page: ${counts}`)
  assert.equal(counts.reduce((a, b) => a + b, 0), 5, 'every group is shown')
  assert.ok(labels(SKILLS).includes('Go'), 'the clues page is still there')
})

test('a short skill list keeps groups and clues on one spread', () => {
  setContent(content({ skills: { groups: ['A', 'B'].map(group), onBoard: ['Go'] } }))
  assert.equal(getBook(SKILLS).spreads.length, 1)
})

const pages = (id: string) => getBook(id).spreads.flatMap((s) => [s.L, s.R])
const headings = (page: { t: string; text?: string }[]) => page.flatMap((b) => (b.t === 'h' ? [b.text] : []))
const longItem = (n: number) => `Việc số ${n}: đồng bộ đơn hàng từ nhiều nguồn, tách lỗi theo từng cửa hàng, chạy nền và ghi log đầy đủ`

test('a long work list continues on the next page instead of running off the bottom', () => {
  const work = [1, 2, 3, 4, 5, 6, 7, 8].map(longItem)
  setContent(content({ projects: [project({ id: 'long', work })] }))
  const workPages = pages('long').filter((p) => headings(p).some((h) => h?.startsWith('TÔI ĐÃ LÀM GÌ')))
  assert.ok(workPages.length > 1, `work fits on ${workPages.length} page`)
  const shown = workPages.flatMap((p) => p.flatMap((b) => (b.t === 'list' ? b.items : [])))
  assert.deepEqual(shown, work, 'every item, in order')
})

test('a book always has whole spreads and ends on the closing stamp', () => {
  const work = [1, 2, 3, 4, 5, 6, 7, 8].map(longItem)
  setContent(content({ projects: [project({ id: 'long', work })] }))
  const spreads = getBook('long').spreads
  assert.ok(spreads.every((s) => Array.isArray(s.L) && Array.isArray(s.R)))
  assert.ok(spreads.at(-1)!.R.some((b) => b.t === 'stamp'), 'stamp on the last page')
})

test('a short project keeps its four-spread layout', () => {
  setContent(content({ projects: [project({ id: 'short' })] }))
  const s = getBook('short').spreads
  assert.equal(s.length, 4)
  assert.deepEqual(headings(s[2].L), ['TÔI ĐÃ LÀM GÌ'])
  assert.deepEqual(headings(s[2].R), ['HÌNH ẢNH'])
  assert.deepEqual(headings(s[3].R), ['CÔNG NGHỆ'])
})

test('a list that fits on one page stays on one page', () => {
  // Twelve four-letter words: two lines at the page's 31 characters per line.
  const twoLines = Array(12).fill('abcd').join(' ')
  setContent(content({ projects: [project({ id: 'fits', work: Array(6).fill(twoLines) })] }))
  const workPages = pages('fits').filter((p) => headings(p).some((h) => h?.startsWith('TÔI ĐÃ LÀM GÌ')))
  assert.equal(workPages.length, 1)
})
