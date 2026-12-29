const PREFIX = 'dr_request_draft'

export interface SavedRequestDraft<T> {
  step: number
  draft: T
}

function keyFor(userId: string | undefined, professionalId: string | undefined): string | null {
  if (!userId) return null
  return `${PREFIX}:${userId}:${professionalId || 'any'}`
}

export function readRequestDraft<T extends { professionalId: string }>(userId: string | undefined, professionalId: string | undefined): SavedRequestDraft<T> | null {
  const key = keyFor(userId, professionalId)
  if (!key) return null
  try {
    const raw = window.sessionStorage.getItem(key)
    if (!raw) return null
    const saved = JSON.parse(raw) as SavedRequestDraft<T>
    if (!saved || typeof saved !== 'object' || !saved.draft || typeof saved.draft !== 'object') return null
    if (professionalId && saved.draft.professionalId !== professionalId) return null
    const step = Number.isInteger(saved.step) && saved.step >= 1 && saved.step <= 6 ? saved.step : 1
    return { step, draft: saved.draft }
  } catch {
    return null
  }
}

export function writeRequestDraft<T>(userId: string | undefined, professionalId: string | undefined, value: SavedRequestDraft<T>): void {
  const key = keyFor(userId, professionalId)
  if (!key) return
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value))
  } catch {
    void 0
  }
}

export function clearRequestDraft(userId: string | undefined, professionalId: string | undefined): void {
  const key = keyFor(userId, professionalId)
  if (!key) return
  try {
    window.sessionStorage.removeItem(key)
  } catch {
    void 0
  }
}
