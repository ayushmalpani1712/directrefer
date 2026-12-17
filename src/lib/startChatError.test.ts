import { describe, it, expect, vi } from 'vitest'

const { insertSingle } = vi.hoisted(() => ({ insertSingle: vi.fn() }))

vi.mock('@/lib/supabase', () => {
  const pair = { or: () => pair, order: () => pair, limit: async () => ({ data: [] }) }
  return {
    supabase: {
      from: vi.fn(() => ({
        select: () => pair,
        insert: () => ({ select: () => ({ single: insertSingle }) }),
      })),
    },
  }
})

import { findOrCreateConversation } from './db'
import { FriendlyDbError, friendlyDbMessage } from './dbErrors'

const REFUSAL = 'You can message a job seeker once they ask you for a referral.'

describe('starting a chat', () => {
  it('treats the chat refusal as safe to show', () => {
    expect(friendlyDbMessage({ code: 'P0001', message: REFUSAL })).toBe(REFUSAL)
  })

  it('passes the refusal up to the caller', async () => {
    insertSingle.mockResolvedValueOnce({ data: null, error: { code: 'P0001', message: REFUSAL } })
    await expect(findOrCreateConversation('a', 'b', 'professional')).rejects.toBeInstanceOf(FriendlyDbError)
  })
})
