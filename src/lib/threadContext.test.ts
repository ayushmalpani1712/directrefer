import { describe, expect, it } from 'vitest'
import type { ReferralRequest } from '@/data/constants'
import { threadContext } from './threadContext'

const req = (over: Partial<ReferralRequest>): ReferralRequest => ({
  id: 'r', student: 'Asha', requesterId: 'me', professionalId: 'sid', role: 'Analyst', status: 'requested', pipelineStage: 'requested', date: '', note: '', progress: 0, ...over,
} as ReferralRequest)

describe('threadContext', () => {
  it('is empty when the two people only exchanged messages', () => {
    expect(threadContext([req({ professionalId: 'someone-else' })], 'me', 'sid')).toBeNull()
    expect(threadContext([], 'me', 'sid')).toBeNull()
    expect(threadContext([req({})], undefined, 'sid')).toBeNull()
  })
  it('finds the request I sent to this person', () => {
    const found = threadContext([req({ id: 'a', jobRef: 'JR-42' })], 'me', 'sid')
    expect(found?.request.id).toBe('a')
    expect(found?.side).toBe('asked')
    expect(found?.more).toBe(0)
  })
  it('finds the request this person sent to me', () => {
    const found = threadContext([req({ id: 'b', requesterId: 'sid', professionalId: 'me' })], 'me', 'sid')
    expect(found?.side).toBe('received')
  })
  it('prefers an open request over a finished one, then the newest', () => {
    const found = threadContext([
      req({ id: 'old-done', status: 'declined', createdAt: '2026-12-29T00:00:00Z' }),
      req({ id: 'open-old', createdAt: '2026-12-01T00:00:00Z' }),
      req({ id: 'open-new', createdAt: '2026-12-20T00:00:00Z' }),
    ], 'me', 'sid')
    expect(found?.request.id).toBe('open-new')
    expect(found?.more).toBe(2)
  })
})
