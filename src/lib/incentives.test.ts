import { describe, it, expect, vi, beforeEach } from 'vitest'

let rows: unknown[] = [{ id: 'i1' }]
const logged: unknown[][] = []
vi.mock('@/lib/supabase', () => {
  const q = { update: () => q, eq: () => q, select: () => Promise.resolve({ data: rows, error: null }) }
  return { supabase: { from: () => q } }
})
vi.mock('@/lib/log', () => ({ logAdminAction: (...a: unknown[]) => { logged.push(a); return Promise.resolve(true) } }))

import { decideIncentive } from './incentives'

describe('decideIncentive', () => {
  beforeEach(() => { logged.length = 0; rows = [{ id: 'i1' }] })

  it('writes an audit entry for every approval', async () => {
    expect(await decideIncentive('i1', 'approved')).toBe(true)
    expect(logged).toEqual([['incentive_approved', 'i1', { status: 'approved' }]])
  })

  it('fails and logs nothing when no row changed', async () => {
    rows = []
    expect(await decideIncentive('i1', 'rejected')).toBe(false)
    expect(logged).toHaveLength(0)
  })
})
