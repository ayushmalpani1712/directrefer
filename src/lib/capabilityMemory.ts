const KEY = 'dr_caps_v1'

export interface RememberedCapabilities {
  approved: boolean
  candidates: boolean
  reviewed: boolean
}

export function readCapabilities(userId: string | undefined): RememberedCapabilities | null {
  if (!userId) return null
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { id?: string; approved?: unknown; candidates?: unknown; reviewed?: unknown }
    if (parsed.id !== userId) return null
    return { approved: parsed.approved === true, candidates: parsed.candidates === true, reviewed: parsed.reviewed === true }
  } catch {
    return null
  }
}

export function rememberCapabilities(userId: string, value: RememberedCapabilities): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ id: userId, ...value }))
  } catch {
    return
  }
}

export function forgetCapabilities(): void {
  try {
    window.localStorage.removeItem(KEY)
  } catch {
    return
  }
}
