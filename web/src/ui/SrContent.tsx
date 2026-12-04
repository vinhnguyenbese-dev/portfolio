import { contact, experience, profile, projects, skills } from '../content/portfolio'

/**
 * The same content as plain HTML. Hidden from sight, read by search engines and screen readers,
 * which cannot see inside the 3D canvas.
 */
export function SrContent() {
  return (
    <main className="sr-only">
      <h1>
        {profile.name}, {profile.role}
      </h1>
      <p>{profile.intro}</p>
      <p>
        Kinh nghiệm: {profile.years}. Đang tìm: {profile.seeking}. Nơi ở: {profile.location}.
      </p>
      <h2>Dự án</h2>
      {projects.map((p) => (
        <article key={p.id}>
          <h3>{p.title}</h3>
          <p>
            {p.role}, {p.duration}, nhóm {p.team}.
          </p>
          <p>{p.summary}</p>
          <p>Vấn đề: {p.problem}</p>
          <ul>
            {p.work.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
          <p>Công nghệ: {p.tech.join(', ')}</p>
          <ul>
            {p.links.map((l) => (
              <li key={l.url}>
                <a href={l.url}>{l.label}</a>
              </li>
            ))}
          </ul>
        </article>
      ))}
      <h2>Kỹ năng</h2>
      <ul>
        {skills.groups.map((g) => (
          <li key={g.name}>
            {g.name}: {g.items.join(', ')}
          </li>
        ))}
      </ul>
      <h2>Kinh nghiệm</h2>
      <ul>
        {experience.map((e) => (
          <li key={e.when}>
            {e.when}: {e.company}, {e.role}
          </li>
        ))}
      </ul>
      <h2>Liên hệ</h2>
      <ul>
        <li>
          <a href={`mailto:${contact.email}`}>{contact.email}</a>
        </li>
        <li>
          <a href={contact.github}>GitHub</a>
        </li>
        <li>
          <a href={contact.linkedin}>LinkedIn</a>
        </li>
        <li>
          <a href={contact.cv}>Tải CV (PDF)</a>
        </li>
      </ul>
    </main>
  )
}
