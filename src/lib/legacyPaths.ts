const RENAMED: Record<string, string> = {
  '/professional/referrals': '/app/requests',
}

export function legacyToAppPath(pathname: string): string | null {
  const match = pathname.match(/^\/(job-seeker|professional)(\/.*)?$/)
  if (!match) return null
  const clean = pathname.replace(/\/+$/, '')
  if (RENAMED[clean]) return RENAMED[clean]
  const rest = (match[2] ?? '').replace(/\/+$/, '')
  return rest ? `/app${rest}` : '/app/dashboard'
}
