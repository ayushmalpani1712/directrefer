import type { FieldGuess, ParsedProfile } from '@/lib/profileParser'

export const MAX_PARSE_CHARS = 50_000

export interface ExperienceGuess {
  title: string
  org: string
  period: string
  desc: string
}

export interface ProjectGuess {
  name: string
  desc: string
  tags: string[]
}

type SectionKey = 'experience' | 'certifications' | 'projects' | 'achievements'

const HEADINGS: Record<SectionKey, string[]> = {
  experience: ['experience', 'work experience', 'employment', 'professional experience'],
  certifications: ['certifications', 'licenses & certifications', 'certificates'],
  projects: ['projects'],
  achievements: ['achievements', 'awards', 'honors & awards', 'accomplishments'],
}

const OTHER_HEADINGS = [
  'education', 'skills', 'top skills', 'summary', 'about', 'contact', 'languages',
  'courses', 'publications', 'volunteer experience', 'recommendations', 'interests',
  'references', 'objective', 'profile',
]

const HEADING_LOOKUP = new Map<string, SectionKey | 'other'>()
for (const key of Object.keys(HEADINGS) as SectionKey[]) {
  for (const h of HEADINGS[key]) HEADING_LOOKUP.set(h, key)
}
for (const h of OTHER_HEADINGS) {
  if (!HEADING_LOOKUP.has(h)) HEADING_LOOKUP.set(h, 'other')
}

const DATE_PART = '(?:[A-Za-z]{3,9}\\.?\\s+)?'
const RANGE_RE = new RegExp(
  `${DATE_PART}(?:19|20)\\d{2}\\s*[-–—]\\s*(?:${DATE_PART}(?:19|20)\\d{2}|present|current|now)`,
  'i',
)
const DURATION_PAREN_RE = /\(\s*\d+\s*(?:yrs?|years?|mos?|months?)\b[^)]*\)/gi
const DURATION_RE = /\b\d+\s*(?:yrs?|years?)(?:\s+\d+\s*(?:mos?|months?))?\b|\b\d+\s*(?:mos?|months?)\b/gi
const BULLET_RE = /^\s*[-•*·▪●◦]\s+/
const PHONE_RE = /\+?\d[\d\s-]{8,14}\d/g

function headingOf(line: string): SectionKey | 'other' | null {
  const key = line.trim().replace(/[:]+$/, '').trim().toLowerCase()
  return HEADING_LOOKUP.get(key) ?? null
}

function splitSections(lines: string[]): Partial<Record<SectionKey, string[]>> {
  const out: Partial<Record<SectionKey, string[]>> = {}
  let current: SectionKey | null = null
  for (const line of lines) {
    const h = headingOf(line)
    if (h) {
      if (h === 'other') {
        current = null
      } else {
        current = h
        out[h] = out[h] ?? []
      }
      continue
    }
    if (current) out[current]!.push(line)
  }
  return out
}

function stripBullet(line: string): string {
  return line.replace(BULLET_RE, '').trim()
}

function nonEmpty(lines: string[]): string[] {
  return lines.map((l) => l.trim()).filter(Boolean)
}

function parseJobs(lines: string[], linkedin: boolean): ExperienceGuess[] {
  const rows = nonEmpty(lines)
  const jobs: ExperienceGuess[] = []
  let current: ExperienceGuess | null = null
  let descParts: string[] = []
  const flush = () => {
    if (current) {
      current.desc = descParts.join(' ').trim()
      jobs.push(current)
    }
    current = null
    descParts = []
  }
  for (let i = 0; i < rows.length; i++) {
    const line = rows[i]
    const m = BULLET_RE.test(line) ? null : line.match(RANGE_RE)
    if (!m) {
      if (current) descParts.push(stripBullet(line))
      continue
    }
    const period = m[0].trim()
    const rest = line
      .replace(m[0], ' ')
      .replace(DURATION_PAREN_RE, ' ')
      .replace(DURATION_RE, ' ')
    let parts = rest
      .split(/\s+[—–|-]\s+|\s*[—–|,]\s*/)
      .map((s) => s.replace(/^[\s\-—–,|(]+|[\s\-—–,|)]+$/g, ''))
      .filter(Boolean)
    if (parts.length === 0 && i > 0) {
      const prev = rows.slice(Math.max(0, i - 2), i).filter((l) => !BULLET_RE.test(l) && !RANGE_RE.test(l))
      if (prev.length) {
        descParts.splice(Math.max(0, descParts.length - prev.length))
        parts = linkedin && prev.length === 2 ? [prev[1], prev[0]] : prev
      }
    }
    flush()
    current = { title: parts[0] ?? '', org: parts[1] ?? '', period, desc: '' }
  }
  flush()
  return jobs.filter((j) => j.title || j.org)
}

function parseProjects(lines: string[]): ProjectGuess[] {
  const projects: ProjectGuess[] = []
  for (const raw of nonEmpty(lines)) {
    if (BULLET_RE.test(raw) && projects.length) {
      const last = projects[projects.length - 1]
      last.desc = `${last.desc} ${stripBullet(raw)}`.trim()
      continue
    }
    const line = stripBullet(raw)
    let tags: string[] = []
    let body = line
    const paren = body.match(/\(([^()]+)\)\s*$/)
    if (paren) {
      tags = paren[1].split(/[,;|]/).map((t) => t.trim()).filter(Boolean)
      body = body.slice(0, paren.index).trim()
    }
    const sep = body.match(/\s*(?::|\s[—–-]\s)\s*/)
    let name = body
    let desc = ''
    if (sep && sep.index !== undefined && sep.index > 0) {
      name = body.slice(0, sep.index).trim()
      desc = body.slice(sep.index + sep[0].length).trim()
    }
    if (name) projects.push({ name: name.slice(0, 120), desc, tags })
  }
  return projects.slice(0, 20)
}

function parseList(lines: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of nonEmpty(lines)) {
    const v = stripBullet(raw)
    if (v.length < 2 || v.length > 160) continue
    const k = v.toLowerCase()
    if (seen.has(k)) continue
    seen.add(k)
    out.push(v)
  }
  return out.slice(0, 30)
}

function findPhone(text: string): FieldGuess | undefined {
  PHONE_RE.lastIndex = 0
  let m: RegExpExecArray | null
  while ((m = PHONE_RE.exec(text)) !== null) {
    const value = m[0].trim()
    const digits = value.replace(/\D/g, '')
    if (digits.length < 10 || digits.length > 15) continue
    const groups = value.split(/[\s-]+/).filter(Boolean)
    if (groups.every((g) => /^(?:19|20)\d{2}$/.test(g))) continue
    const lineStart = text.lastIndexOf('\n', m.index) + 1
    const lineEndRaw = text.indexOf('\n', m.index)
    const line = text.slice(lineStart, lineEndRaw < 0 ? undefined : lineEndRaw).trim()
    return { value, confidence: line === value ? 'high' : 'low' }
  }
  return undefined
}

export type ResumeSections = Pick<
  ParsedProfile,
  'experiences' | 'certifications' | 'projects' | 'achievements' | 'phone'
>

export function parseResumeSections(text: string, opts?: { layout?: 'linkedin' | 'plain' }): ResumeSections {
  const out: ResumeSections = {}
  const lines = text.slice(0, MAX_PARSE_CHARS).replace(/\r/g, '').split('\n')
  const sections = splitSections(lines)

  if (sections.experience) {
    const jobs = parseJobs(sections.experience, opts?.layout === 'linkedin')
    if (jobs.length) out.experiences = { value: jobs.slice(0, 15), confidence: 'high' }
  }
  if (sections.certifications) {
    const v = parseList(sections.certifications)
    if (v.length) out.certifications = { value: v, confidence: 'high' }
  }
  if (sections.projects) {
    const v = parseProjects(sections.projects)
    if (v.length) out.projects = { value: v, confidence: 'high' }
  }
  if (sections.achievements) {
    const v = parseList(sections.achievements)
    if (v.length) out.achievements = { value: v, confidence: 'high' }
  }
  const phone = findPhone(lines.join('\n'))
  if (phone) out.phone = phone
  return out
}

export function mergeExperience(existing: ExperienceGuess[], incoming: ExperienceGuess[]): ExperienceGuess[] {
  const key = (e: ExperienceGuess) => `${(e.title ?? '').trim().toLowerCase()}|${(e.org ?? '').trim().toLowerCase()}`
  const seen = new Set(existing.map(key))
  const out = [...existing]
  for (const e of incoming) {
    const k = key(e)
    if (seen.has(k)) continue
    seen.add(k)
    out.push(e)
  }
  return out
}

export function mergeStrings(existing: string[], incoming: string[]): string[] {
  const seen = new Set(existing.map((s) => s.trim().toLowerCase()))
  const out = [...existing]
  for (const s of incoming) {
    const k = s.trim().toLowerCase()
    if (!k || seen.has(k)) continue
    seen.add(k)
    out.push(s)
  }
  return out
}
