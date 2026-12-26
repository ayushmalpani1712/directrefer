import type { Announcement } from '@/lib/db'

export const ANNOUNCEMENT_TARGETS = ['all', 'student', 'professional', 'recruiter'] as const

export function visibleAnnouncements(list: Announcement[], role: string | undefined, dismissed: Set<string>, now = new Date()): Announcement[] {
  return list.filter((a) => {
    if (dismissed.has(a.id)) return false
    if (a.expires_at && new Date(a.expires_at) < now) return false
    const target = a.target_role ?? 'all'
    if (role === 'individual') return target === 'all' || target === 'individual' || target === 'student' || target === 'professional'
    return target === 'all' || role === 'admin' || target === role
  })
}
