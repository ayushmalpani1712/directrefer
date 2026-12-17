export interface ExperienceEntry {
  title: string
  org: string
  period: string
  desc: string
}

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

export function normalizeExperience(raw: unknown): ExperienceEntry[] {
  if (!Array.isArray(raw)) return []
  const out: ExperienceEntry[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const e = item as Record<string, unknown>
    const entry = { title: text(e.title), org: text(e.org), period: text(e.period), desc: text(e.desc) }
    if (entry.title || entry.org) out.push(entry)
  }
  return out
}
