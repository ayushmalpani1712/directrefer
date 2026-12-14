import { describe, it, expect, vi } from 'vitest'

const { insertMock } = vi.hoisted(() => ({ insertMock: vi.fn() }))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getUser: vi.fn(async () => ({ data: { user: { id: 'recruiter-1' } } })),
    },
    from: vi.fn(() => ({ insert: insertMock })),
  },
}))

import { notifyScreeningUpdate } from './notifications'

describe('notifyScreeningUpdate (BUG-020)', () => {
  it('writes the screening entity fields so notification deep-links can resolve', async () => {
    insertMock.mockResolvedValue({ error: null })

    await notifyScreeningUpdate('Ada Lovelace', 'Backend Engineer', 'pass', {
      jobId: '48e21b05-b898-4d30-a85e-0d65a27d6927',
    })

    expect(insertMock).toHaveBeenCalledTimes(1)
    expect(insertMock.mock.calls[0][0]).toMatchObject({
      user_id: 'recruiter-1',
      type: 'screening_update',
      entity_type: 'screening',
      entity_id: '48e21b05-b898-4d30-a85e-0d65a27d6927',
    })
  })

  it('omits entity fields when no job is known', async () => {
    insertMock.mockClear()
    insertMock.mockResolvedValue({ error: null })

    await notifyScreeningUpdate('Ada Lovelace', 'Backend Engineer', 'fail')

    expect(insertMock).toHaveBeenCalledTimes(1)
    const payload = insertMock.mock.calls[0][0]
    expect(payload.entity_type ?? null).toBeNull()
    expect(payload.entity_id ?? null).toBeNull()
  })
})
