import { describe, it, expect, vi } from 'vitest'

const { singleMock } = vi.hoisted(() => ({ singleMock: vi.fn() }))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({ insert: () => ({ select: () => ({ single: singleMock }) }) })),
  },
}))

import { createReferral } from './db'
import { FriendlyDbError } from './dbErrors'

const params = { requester_id: 'a', professional_id: 'b', job_title: 'SDE' }

describe('createReferral', () => {
  it('passes a refusal the person can act on up to the caller', async () => {
    singleMock.mockResolvedValueOnce({ data: null, error: { code: '23505', message: 'duplicate key' } })
    await expect(createReferral(params)).rejects.toBeInstanceOf(FriendlyDbError)
  })

  it('returns null for other errors', async () => {
    singleMock.mockResolvedValueOnce({ data: null, error: { code: '08006', message: 'connection lost' } })
    await expect(createReferral(params)).resolves.toBeNull()
  })
})
