import type { EducationEntry, ParsedProfile } from '@/lib/profileParser'
import type { ExperienceGuess } from '@/lib/resumeSections'

const HEADINGS: Record<string, string> = {
  about: 'about',
  experience: 'experience',
  education: 'education',
  skills: 'skills',
  'top skills': 'topSkills',
  'licenses & certifications': 'certifications',
  'licenses and certifications': 'certifications',
  certifications: 'certifications',
  languages: 'languages',
}

const OTHER_HEADINGS = new Set([
  'activity', 'featured', 'projects', 'honors & awards', 'recommendations', 'interests', 'volunteering',
  'volunteer experience', 'courses', 'publications', 'organizations', 'test scores', 'patents', 'causes',
  'services', 'analytics', 'resources', 'highlights', 'people you may know', 'people also viewed',
  'you might like', 'more profiles for you', 'suggested for you', 'pages for you', 'groups', 'newsletters',
  'explore premium profiles', 'explore collaborative articles', 'promoted', 'similar profiles',
])

const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?'
const POINT = `(?:${MONTH}\\s+)?(?:19|20)\\d{2}`
const DATE_RE = new RegExp(`^(${POINT})\\s*(?:-|–|—|to)\\s*(present|${POINT})(?:\\s*·.*)?$`, 'i')
const DURATION = '\\d+\\s*(?:yrs?|mos?|years?|months?)'
const TYPE = '(?:full-time|part-time|internship|contract|freelance|self-employed|apprenticeship|trainee|seasonal|temporary)'
const GROUP_RE = new RegExp(`^(?:${TYPE}\\s*·\\s*)?${DURATION}(?:\\s+${DURATION})?$`, 'i')
const TYPE_ONLY_RE = new RegExp(`^${TYPE}$`, 'i')
const PLACE_MODE_RE = /(?:^|·\s*)(?:remote|hybrid|on-site|onsite)$/i

const NOISE: RegExp[] = [
  / logo$/i,
  /^show (?:all|more|less|credential|project|publication)\b/i,
  /^…?\s*see (?:more|less)$/i,
  /^\.\.\.\s*see (?:more|less)$/i,
  /\bendorsements?\b/i,
  /^endorsed by\b/i,
  /^[\d,]+\+?\s+(?:followers?|connections?)\b/i,
  /^\d+ mutual connections?\b/i,
  /^(?:he\/him|she\/her|they\/them)$/i,
  /^(?:·\s*)?(?:1st|2nd|3rd\+?)$/i,
  /^(?:open to|add profile section|enhance profile|create a post|message|connect|follow|following|more|contact info|visit my website|edit|save|send|private to you|add section|add custom button|get started|show details|report this profile)$/i,
  /\band \+\d+ skills?$/i,
  /^skills:/i,
  /^\d+ experiences? (?:across|at)\b/i,
  /^passed linkedin skill assessment$/i,
  /^credential id\b/i,
  /^verified$/i,
]

function clean(text: string): string[] {
  const out: string[] = []
  let last = ''
  for (const raw of text.replace(/\u00a0/g, ' ').split(/\r?\n/)) {
    const line = raw.replace(/\s+/g, ' ').trim()
    if (!line) continue
    const key = line.toLowerCase().replace(/\s+to\s+/g, ' - ').replace(/[–—]/g, '-')
    if (key === last) continue
    last = key
    if (NOISE.some((re) => re.test(line))) continue
    out.push(line)
  }
  return out
}

function headingOf(line: string): string | null {
  const key = line.toLowerCase()
  if (HEADINGS[key]) return HEADINGS[key]
  return OTHER_HEADINGS.has(key) ? 'other' : null
}

export function isLinkedInPage(text: string): boolean {
  const head = text.slice(0, 20000)
  const lines = head.split(/\r?\n/).map((l) => l.trim().toLowerCase()).filter(Boolean)
  const headings = new Set(lines.filter((l) => l === 'experience' || l === 'education' || l === 'skills' || l === 'about'))
  if (headings.size < 2 || !headings.has('experience')) return false
  let marks = 0
  if (/\bcontact info\b/i.test(head)) marks += 1
  if (/^[\d,]+\+?\s+connections?\b/im.test(head)) marks += 1
  if (/^show all \d+ (?:experiences|skills|educations?|posts)\b/im.test(head)) marks += 1
  if (new RegExp(`·\\s*${DURATION}`, 'i').test(head)) marks += 1
  let doubled = 0
  for (let i = 1; i < lines.length; i++) if (lines[i] === lines[i - 1]) doubled += 1
  if (doubled >= 5) marks += 1
  return marks >= 2
}

function period(line: string): string {
  const m = DATE_RE.exec(line)
  if (!m) return ''
  const end = /present/i.test(m[2]) ? 'Present' : m[2]
  return `${m[1]} - ${end}`
}

function looksLikePlace(line: string): boolean {
  if (PLACE_MODE_RE.test(line)) return true
  return line.length <= 60 && /^[A-Z][^.!?]*,\s*[A-Z][^.!?]*$/.test(line)
}

function parseExperience(lines: string[]): ExperienceGuess[] {
  const dates = lines.map((l, i) => (DATE_RE.test(l) ? i : -1)).filter((i) => i >= 0)
  const groupAt = new Map<number, string>()
  lines.forEach((l, i) => { if (i > 0 && GROUP_RE.test(l)) groupAt.set(i, lines[i - 1]) })

  const entries: { title: string; org: string; start: number; date: number }[] = []
  let group = ''
  let groupIndex = -1
  for (const d of dates) {
    for (const [i, name] of groupAt) if (i < d && i > groupIndex) { group = name; groupIndex = i }
    const prev = lines[d - 1] ?? ''
    const prev2 = lines[d - 2] ?? ''
    const dotted = prev.includes(' · ') || TYPE_ONLY_RE.test(prev)
    if (dotted && prev2 && d - 2 > groupIndex) {
      group = ''
      entries.push({ title: prev2, org: prev.split(' · ')[0].trim(), start: d - 2, date: d })
    } else if (group && d - 1 > groupIndex) {
      entries.push({ title: prev, org: group, start: d - 1, date: d })
    } else if (prev2 && d - 2 >= 0 && !DATE_RE.test(prev2)) {
      entries.push({ title: prev2, org: prev, start: d - 2, date: d })
    } else if (prev) {
      entries.push({ title: prev, org: '', start: d - 1, date: d })
    }
  }

  return entries.map((e, n) => {
    const next = entries[n + 1]
    let stop = next ? next.start : lines.length
    for (const i of groupAt.keys()) if (i - 1 > e.date && i - 1 < stop) stop = i - 1
    const body = lines.slice(e.date + 1, stop)
    if (body.length && looksLikePlace(body[0])) body.shift()
    if (next && body.length && body[body.length - 1] === next.org) body.pop()
    return { title: e.title, org: TYPE_ONLY_RE.test(e.org) ? '' : e.org, period: period(lines[e.date]), desc: body.join(' ').trim() }
  }).filter((e) => e.title && !GROUP_RE.test(e.title))
}

const YEARS_RE = new RegExp(`^(?:${MONTH}\\s+)?((?:19|20)\\d{2})(?:\\s*(?:-|–|—|to)\\s*(?:${MONTH}\\s+)?((?:19|20)\\d{2}))?$`, 'i')

function parseEducation(lines: string[]): EducationEntry[] {
  const out: EducationEntry[] = []
  const years = lines.map((l, i) => (YEARS_RE.test(l) ? i : -1)).filter((i) => i >= 0)
  if (years.length === 0) {
    if (lines[0]) out.push({ school: lines[0], ...(lines[1] ? { degree: lines[1] } : {}) })
    return out
  }
  let floor = 0
  for (const y of years) {
    const m = YEARS_RE.exec(lines[y])
    const span = lines.slice(floor, y)
    const school = span.length >= 2 ? span[span.length - 2] : span[span.length - 1]
    const degree = span.length >= 2 ? span[span.length - 1] : undefined
    if (school && m) {
      out.push({ school, ...(degree ? { degree } : {}), startYear: Number(m[1]), ...(m[2] ? { endYear: Number(m[2]) } : {}) })
    }
    floor = y + 1
    while (floor < lines.length && !YEARS_RE.test(lines[floor]) && /^(?:grade|activities and societies)\b/i.test(lines[floor])) floor += 1
  }
  return out
}

function parseSkills(top: string[], lines: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  const add = (raw: string) => {
    const s = raw.trim()
    if (!s || s.length > 40 || /^\d/.test(s) || /[.!?]$/.test(s) || /\bat\b.+/i.test(s)) return
    const key = s.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    out.push(s)
  }
  top.flatMap((l) => l.split(/\s*[•·|]\s*/)).forEach(add)
  lines.forEach(add)
  return out.slice(0, 30)
}

function parseCertifications(lines: string[]): string[] {
  const out: string[] = []
  const issued = lines.map((l, i) => (/^issued\b/i.test(l) ? i : -1)).filter((i) => i >= 0)
  if (issued.length === 0) return lines.filter((_, i) => i % 2 === 0).slice(0, 15)
  let floor = 0
  for (const i of issued) {
    const span = lines.slice(floor, i)
    const name = span.length >= 2 ? span[span.length - 2] : span[0]
    if (name) out.push(name)
    floor = i + 1
  }
  return out
}

function yearOf(point: string): number | null {
  const m = /((?:19|20)\d{2})/.exec(point)
  return m ? Number(m[1]) : null
}

export function parseLinkedInPage(text: string, now: Date = new Date()): ParsedProfile {
  const lines = clean(text)
  const sections: Record<string, string[]> = { header: [] }
  let current = 'header'
  for (const line of lines) {
    const h = headingOf(line)
    if (h) {
      current = h
      if (h !== 'other' && !sections[h]) sections[h] = []
      continue
    }
    if (current !== 'other') sections[current].push(line)
  }

  const profile: ParsedProfile = { source: 'linkedin-page' }
  const header = sections.header
  const name = header[0]
  if (name && name.length <= 80) profile.fullName = { value: name, confidence: 'high' }
  const headline = header[1]
  if (headline && !/contact info/i.test(headline)) profile.headline = { value: headline, confidence: 'high' }
  const placeLine = header.find((l) => /contact info/i.test(l)) ?? header.slice(2).find((l) => looksLikePlace(l))
  const place = placeLine?.replace(/\s*·?\s*contact info\s*$/i, '').trim()
  if (place) profile.location = { value: place, confidence: 'high' }

  const about = (sections.about ?? []).join(' ').replace(/\s*(?:…|\.\.\.)\s*see more$/i, '').trim()
  if (about) profile.summary = { value: about, confidence: 'high' }

  const experiences = parseExperience(sections.experience ?? [])
  if (experiences.length) {
    profile.experiences = { value: experiences, confidence: 'high' }
    const currentJob = experiences.find((e) => /present$/i.test(e.period)) ?? experiences[0]
    if (currentJob.title) profile.jobTitle = { value: currentJob.title, confidence: 'high' }
    if (currentJob.org) profile.company = { value: currentJob.org, confidence: 'high' }
    const starts = experiences.map((e) => yearOf(e.period.split(' - ')[0] ?? '')).filter((y): y is number => y !== null)
    if (starts.length) {
      const years = now.getUTCFullYear() - Math.min(...starts)
      if (years > 0 && years < 60) profile.yearsExperience = { value: years, confidence: 'low' }
    }
  }

  const education = parseEducation(sections.education ?? [])
  if (education.length) profile.education = { value: education, confidence: 'high' }

  const skills = parseSkills(sections.topSkills ?? [], sections.skills ?? [])
  if (skills.length) profile.skills = { value: skills, confidence: 'high' }

  const certifications = parseCertifications(sections.certifications ?? [])
  if (certifications.length) profile.certifications = { value: certifications, confidence: 'high' }

  const languages = (sections.languages ?? []).filter((l) => !/proficiency/i.test(l) && l.length <= 30)
  if (languages.length) profile.languages = { value: languages.map((n) => ({ name: n })), confidence: 'high' }

  return profile
}
