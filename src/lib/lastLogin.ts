const KEY = 'dr_last_login'

export type LoginMethod = 'google' | 'linkedin' | 'password'

export interface LastLogin {
  method: LoginMethod
  name?: string
  email?: string
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@')
  if (!local || !domain) return ''
  const shown = local.length <= 2 ? local[0] : `${local[0]}${'•'.repeat(Math.min(3, local.length - 2))}${local[local.length - 1]}`
  return `${shown}@${domain}`
}

export function readLastLogin(): LastLogin | null {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as LastLogin
    if (v?.method !== 'google' && v?.method !== 'linkedin' && v?.method !== 'password') return null
    return { method: v.method, name: typeof v.name === 'string' ? v.name : undefined, email: typeof v.email === 'string' ? v.email : undefined }
  } catch {
    return null
  }
}

export function rememberLoginMethod(method: LoginMethod): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ method }))
  } catch {
    void 0
  }
}

export function rememberLoginIdentity(name: string | undefined, email: string | undefined): void {
  const last = readLastLogin()
  if (!last) return
  const first = name?.trim().split(/\s+/)[0]
  const masked = email ? maskEmail(email) : undefined
  if (last.name === first && last.email === masked) return
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ method: last.method, name: first, email: masked }))
  } catch {
    void 0
  }
}

export function forgetLastLogin(): void {
  try {
    window.localStorage.removeItem(KEY)
  } catch {
    void 0
  }
}
