import type { ParsedProfile } from '@/lib/profileParser'

export type ImportMode = 'pdf' | 'text' | 'linkedin' | 'line'

export interface ImportDraft {
  savedAt: number
  mode: ImportMode
  parsed: ParsedProfile
  fields: Array<{ key: string; value: string; choice: 'keep' | 'replace' | 'new' }>
}

export const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000

const IMPORT_MODES: readonly ImportMode[] = ['pdf', 'text', 'linkedin', 'line']
const key = (userId: string) => `dr_import_draft_${userId}`

function isDraft(v: unknown): v is ImportDraft {
  if (typeof v !== 'object' || v === null) return false
  const d = v as Record<string, unknown>
  return (
    typeof d.savedAt === 'number' &&
    IMPORT_MODES.includes(d.mode as ImportMode) &&
    typeof d.parsed === 'object' &&
    d.parsed !== null &&
    !Array.isArray(d.parsed) &&
    Array.isArray(d.fields)
  )
}

export function saveDraft(userId: string, d: ImportDraft): void {
  try {
    localStorage.setItem(key(userId), JSON.stringify(d))
  } catch {
    return
  }
}

export function loadDraft(userId: string, now: number): ImportDraft | null {
  try {
    const raw = localStorage.getItem(key(userId))
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isDraft(parsed)) return null
    if (parsed.savedAt > now || now - parsed.savedAt > DRAFT_TTL_MS) {
      clearDraft(userId)
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function clearDraft(userId: string): void {
  try {
    localStorage.removeItem(key(userId))
  } catch {
    return
  }
}
