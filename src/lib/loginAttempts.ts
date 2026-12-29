const KEY = 'dr_login_attempts'
export const MAX_LOGIN_ATTEMPTS = 5
export const LOCKOUT_MS = 15 * 60 * 1000

export interface LoginAttempts {
  count: number
  lockedUntil: number
}

const keyFor = (email: string) => `${KEY}:${email.toLowerCase()}`

export function getLoginAttempts(email: string): LoginAttempts {
  try {
    const raw = localStorage.getItem(keyFor(email))
    if (!raw) return { count: 0, lockedUntil: 0 }
    const v = JSON.parse(raw) as LoginAttempts
    return { count: Number(v.count) || 0, lockedUntil: Number(v.lockedUntil) || 0 }
  } catch {
    return { count: 0, lockedUntil: 0 }
  }
}

export function recordFailedLogin(email: string, now: number = Date.now()): { count: number; locked: boolean } {
  const count = getLoginAttempts(email).count + 1
  const locked = count >= MAX_LOGIN_ATTEMPTS
  try {
    localStorage.setItem(keyFor(email), JSON.stringify({ count, lockedUntil: locked ? now + LOCKOUT_MS : 0 }))
  } catch {
    void 0
  }
  return { count, locked }
}

export function clearLoginAttempts(email: string): void {
  try {
    localStorage.removeItem(keyFor(email))
  } catch {
    void 0
  }
}

export function lockoutRemaining(lockedUntil: number, now: number = Date.now()): number {
  return Math.max(0, lockedUntil - now)
}

export function formatTimeRemaining(ms: number): string {
  const total = Math.ceil(ms / 1000)
  const min = Math.floor(total / 60)
  const sec = total % 60
  return min > 0 ? `${min}m ${sec}s` : `${sec}s`
}
