const LABELS: Record<string, string> = {
  name: 'Name',
  company: 'Company',
  industry: 'Industry',
  location: 'Location',
  designation: 'Job title',
  college: 'College',
  yearsExp: 'Years of experience',
  linkedinUrl: 'LinkedIn',
  githubUrl: 'GitHub',
  bio: 'About',
  skills: 'Skills',
}

const MAX_VALUE = 40

function toWords(key: string): string {
  const words = key.replace(/[_-]+/g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2').trim().toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export interface HistoryEntry { key: string; label: string; value: string }

export function historyEntries(snapshot: Record<string, unknown>): HistoryEntry[] {
  return Object.keys(snapshot).flatMap((key) => {
    const raw = snapshot[key]
    if (raw === undefined || raw === null || raw === '') return []
    const text = Array.isArray(raw) ? raw.join(', ') : String(raw)
    if (!text) return []
    const value = text.length > MAX_VALUE ? `${text.slice(0, MAX_VALUE)}…` : text
    return [{ key, label: LABELS[key] ?? toWords(key), value }]
  })
}

export function formatHistoryDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}
