import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/supabase', () => {
  const failing = {
    select: () => failing,
    or: () => failing,
    order: () => Promise.resolve({ data: null, error: { message: 'timeout', code: '57014' } }),
  }
  return { supabase: { from: () => failing } }
})

import { fetchReferrals, fetchConversations } from './db'

describe('list fetches surface errors instead of returning an empty list', () => {
  it('fetchReferrals rejects on a database error', async () => {
    await expect(fetchReferrals('u1')).rejects.toBeTruthy()
  })

  it('fetchConversations rejects on a database error', async () => {
    await expect(fetchConversations('u1')).rejects.toBeTruthy()
  })
})
