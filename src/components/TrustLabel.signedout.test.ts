import { describe, it, expect, vi, beforeEach } from 'vitest'

const db = vi.hoisted(() => ({ getSession: vi.fn(), from: vi.fn() }))
vi.mock('@/lib/supabase', () => ({ supabase: { auth: { getSession: db.getSession }, from: db.from } }))
vi.mock('@/lib/db', () => ({ canVouch: vi.fn(), createVouch: vi.fn() }))

import { fetchCheckDates } from '@/components/TrustLabel'

beforeEach(() => vi.clearAllMocks())

describe('fetchCheckDates', () => {
  it('does not ask for account dates when nobody is signed in', async () => {
    db.getSession.mockResolvedValue({ data: { session: null } })
    expect(await fetchCheckDates('p1')).toBeNull()
    expect(db.from).not.toHaveBeenCalled()
  })

  it('reads the dates for a signed-in viewer', async () => {
    db.getSession.mockResolvedValue({ data: { session: { user: { id: 'me' } } } })
    const maybeSingle = vi.fn().mockResolvedValue({ data: { work_email_verified: true, work_verified_at: '2026-12-01T00:00:00Z', profile_reviewed_at: null }, error: null })
    db.from.mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle }) }) })
    expect(await fetchCheckDates('p1')).toEqual({ workEmailVerified: true, workVerifiedAt: '2026-12-01T00:00:00Z', profileReviewedAt: null })
  })
})
