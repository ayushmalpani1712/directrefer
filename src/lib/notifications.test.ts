import { describe, it, expect, vi, beforeEach } from 'vitest'

const { rpcMock, insertMock } = vi.hoisted(() => ({ rpcMock: vi.fn(), insertMock: vi.fn() }))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getUser: vi.fn(async () => ({ data: { user: { id: 'recruiter-1' } } })) },
    from: vi.fn(() => ({ insert: insertMock })),
    rpc: rpcMock,
  },
}))

import { notifyScreeningUpdate } from './notifications'

describe('notifyScreeningUpdate', () => {
  beforeEach(() => {
    rpcMock.mockReset()
    insertMock.mockReset()
    rpcMock.mockResolvedValue({ data: 'n1', error: null })
  })

  it('delivers to the candidate, not the reviewer, with the real job title and a deep link', async () => {
    const res = await notifyScreeningUpdate({ candidateId: 'cand-1', jobId: 'job-9', jobTitle: 'Backend Engineer', passed: true })
    expect(res.error).toBeNull()
    expect(insertMock).not.toHaveBeenCalled()
    expect(rpcMock).toHaveBeenCalledWith('notify_user', expect.objectContaining({
      p_user_id: 'cand-1',
      p_type: 'screening_update',
      p_entity_type: 'screening',
      p_entity_id: 'job-9',
    }))
    expect(rpcMock.mock.calls[0][1].p_description).toContain('Backend Engineer')
    expect(rpcMock.mock.calls[0][1].p_title).toMatch(/passed/i)
  })

  it('uses neutral wording when the candidate did not pass', async () => {
    await notifyScreeningUpdate({ candidateId: 'cand-1', jobId: 'job-9', jobTitle: 'Backend Engineer', passed: false })
    expect(rpcMock.mock.calls[0][1].p_title).not.toMatch(/fail/i)
  })

  it('reports a delivery error', async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: 'denied' } })
    const res = await notifyScreeningUpdate({ candidateId: 'cand-1', jobId: 'job-9', jobTitle: 'X', passed: true })
    expect(res.error).toBe('denied')
  })
})
