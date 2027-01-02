const KEY = 'dr_return_to'
const MAX_AGE_MS = 60 * 60 * 1000
const ALLOWED = /^\/app\/(professionals|request-referral\/[0-9a-f-]{36})(\?[^#]*)?$/i

export function isReturnPath(path: string): boolean {
  return ALLOWED.test(path)
}

export function rememberReturnTo(path: string, now = Date.now()): void {
  if (!isReturnPath(path)) return
  try {
    localStorage.setItem(KEY, JSON.stringify({ path, at: now }))
  } catch {
    return
  }
}

export function readReturnTo(now = Date.now()): string | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const saved = JSON.parse(raw)
    if (typeof saved?.path !== 'string' || typeof saved?.at !== 'number') return null
    if (now - saved.at > MAX_AGE_MS || !isReturnPath(saved.path)) return null
    return saved.path
  } catch {
    return null
  }
}

export function clearReturnTo(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    return
  }
}

export function takeReturnTo(now = Date.now()): string | null {
  const path = readReturnTo(now)
  clearReturnTo()
  return path
}

export function returnSearchTerm(path: string | null): string {
  if (!path) return ''
  const at = path.indexOf('?')
  if (at < 0) return ''
  return (new URLSearchParams(path.slice(at)).get('q') ?? '').trim().slice(0, 60)
}
