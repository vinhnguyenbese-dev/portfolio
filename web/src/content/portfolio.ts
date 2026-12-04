// Content types and the loaded content. The content itself lives in content/portfolio.json at the
// repo root: the Go server sends it from /api/portfolio, and main.tsx calls setContent() with it
// before the page renders. Images go in content/media/ and are referenced as '/media/name.png'.

export type Link = { label: string; url: string }

export type Project = {
  id: string
  /** Full name, shown on the book cover and title page. */
  title: string
  /** Short caption under the polaroid on the board. */
  short: string
  role: string
  duration: string
  team: string
  summary: string
  problem: string
  /** Architecture boxes, drawn top to bottom with arrows between them. */
  architecture: { name: string; tech: string }[]
  work: string[]
  results: string[]
  lessons: string[]
  tech: string[]
  links: Link[]
  /** Main screenshot, used on the polaroid and the first page. */
  cover?: string
  /** Up to 4 extra screenshots for the gallery page. */
  images?: string[]
  /** Book cover color. */
  color: string
  /** Pinned on the board. The board has room for 4 featured projects. */
  featured?: boolean
}

export type Profile = {
  name: string
  role: string
  years: string
  seeking: string
  location: string
  photo?: string
  intro: string
  outside: string
}

export type Skills = {
  groups: { name: string; items: string[] }[]
  /** Sticky notes pinned on the board, at most 4. */
  onBoard: string[]
}

export type Experience = { when: string; company: string; role: string; notes: string[] }

export type Contact = { email: string; github: string; linkedin: string; cv: string }

export type Portfolio = {
  profile: Profile
  projects: Project[]
  skills: Skills
  experience: Experience[]
  contact: Contact
}

// Live bindings: modules that import these see the values set below. They are read only after
// setContent() has run, because main.tsx imports the rest of the app afterwards.
export let profile!: Profile
export let projects!: Project[]
export let skills!: Skills
export let experience!: Experience[]
export let contact!: Contact

/** Bumped by every setContent, so anything built from the content knows to rebuild. */
export let contentVersion = 0

export function setContent(p: Portfolio) {
  contentVersion++
  profile = p.profile
  projects = p.projects
  skills = p.skills
  experience = p.experience
  contact = p.contact
}

// The content is set once at startup and a hot update of this module would lose it: reload instead.
import.meta.hot?.accept(() => location.reload())
