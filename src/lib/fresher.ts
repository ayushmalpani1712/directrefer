export const TOP_PROJECTS = 3

export interface CandidateFacts {
  experience?: { title: string; org: string }[]
  experienceYears?: number | null
  qualification?: string
  graduationYear?: number | null
  college?: string
  projects?: string[]
  hasCertificate?: boolean
  githubUrl?: string
  portfolioUrl?: string
  noticePeriod?: string
}

export function isFresher(c: CandidateFacts | undefined | null): boolean {
  if (!c) return false
  if ((c.experience?.length ?? 0) > 0) return false
  if ((c.experienceYears ?? 0) >= 1) return false
  return Boolean(c.qualification || c.college || c.graduationYear || (c.projects?.length ?? 0) > 0)
}

export function asList<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[]
  if (typeof raw !== 'string') return []
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    return []
  }
}

export function topProjects(raw: unknown, max: number = TOP_PROJECTS): string[] {
  let list: unknown = raw
  if (typeof raw === 'string') {
    try { list = JSON.parse(raw) } catch { return [] }
  }
  if (!Array.isArray(list)) return []
  const names: string[] = []
  for (const item of list) {
    const name = typeof item === 'string' ? item : item && typeof item === 'object' ? (item as { name?: unknown }).name : null
    if (typeof name === 'string' && name.trim() && !names.includes(name.trim())) names.push(name.trim())
    if (names.length === max) break
  }
  return names
}

export function studyLine(c: CandidateFacts): string {
  const degree = [c.qualification, c.graduationYear ? String(c.graduationYear) : ''].filter(Boolean).join(', ')
  return [degree, c.college].filter(Boolean).join(' · ')
}

export function candidateStrip(c: CandidateFacts | undefined | null, hasResume: boolean): string[] {
  const out: string[] = []
  if (hasResume) out.push('Resume attached')
  if (!c) return out
  if (isFresher(c)) {
    if (c.hasCertificate) out.push('Has a certificate')
    if (c.githubUrl) out.push('GitHub')
    if (c.portfolioUrl) out.push('Portfolio')
  } else if (c.noticePeriod) {
    out.push(`Notice: ${c.noticePeriod}`)
  }
  return out
}
