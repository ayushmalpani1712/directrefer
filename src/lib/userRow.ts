type AuthUserLike = {
  id: string
  email?: string | null
  email_confirmed_at?: string | null
  user_metadata?: Record<string, unknown> | null
}

const SIGNUP_ROLES = ['job_seeker', 'professional', 'recruiter'] as const

function pickRole(...candidates: unknown[]): string {
  for (const c of candidates) {
    if (typeof c === 'string' && (SIGNUP_ROLES as readonly string[]).includes(c)) return c
  }
  return 'job_seeker'
}

export function userRowPayloads(user: AuthUserLike, storedRole: string | null) {
  const meta = user.user_metadata ?? {}
  const email = user.email || ''
  const fullName = String(meta.full_name || meta.name || email.split('@')[0] || 'User')
  const photo = typeof meta.avatar_url === 'string' && meta.avatar_url
    ? meta.avatar_url
    : typeof meta.picture === 'string' && meta.picture ? meta.picture : ''
  const update: { email: string; last_login_at: string; email_verified?: true } = { email, last_login_at: new Date().toISOString() }
  if (user.email_confirmed_at) update.email_verified = true
  const insert = {
    id: user.id,
    email,
    last_login_at: update.last_login_at,
    full_name: fullName,
    role: pickRole(meta.role, storedRole),
    ...(photo ? { avatar_url: photo } : {}),
  }
  return { update, insert, photo }
}

const SIGNUP_ROLE_MAP: Record<string, string> = { individual: 'job_seeker', student: 'job_seeker', job_seeker: 'job_seeker', professional: 'job_seeker', recruiter: 'recruiter' }

export function signupMeta(meta?: { full_name?: string; role?: string; acceptedTerms?: boolean }): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (meta?.full_name) out.full_name = meta.full_name
  out.role = SIGNUP_ROLE_MAP[meta?.role || ''] || 'job_seeker'
  if (meta?.acceptedTerms === true) out.terms_accepted = true
  return out
}
