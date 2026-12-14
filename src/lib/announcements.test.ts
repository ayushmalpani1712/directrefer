import { describe, it, expect } from 'vitest'
import { visibleAnnouncements } from './announcements'

const now = new Date('2026-12-15T10:00:00Z')
const base = { title: 't', content: 'c', type: 'info', is_active: true, created_by: null, created_at: '2026-12-14T00:00:00Z', expires_at: null }

describe('visibleAnnouncements', () => {
  it('shows announcements for everyone and for the user’s role only', () => {
    const list = [
      { ...base, id: 'a', target_role: 'all' },
      { ...base, id: 's', target_role: 'student' },
      { ...base, id: 'r', target_role: 'recruiter' },
      { ...base, id: 'n' },
    ]
    expect(visibleAnnouncements(list, 'student', new Set(), now).map((a) => a.id)).toEqual(['a', 's', 'n'])
  })
  it('admins see everything so they can check what they published', () => {
    expect(visibleAnnouncements([{ ...base, id: 'r', target_role: 'recruiter' }], 'admin', new Set(), now)).toHaveLength(1)
  })
  it('drops dismissed and expired ones', () => {
    const list = [{ ...base, id: 'd' }, { ...base, id: 'e', expires_at: '2026-12-15T09:00:00Z' }]
    expect(visibleAnnouncements(list, 'student', new Set(['d']), now)).toEqual([])
  })
})
