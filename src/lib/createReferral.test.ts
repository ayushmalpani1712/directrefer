import { describe, it, expect, vi } from 'vitest'

const { singleMock, insertMock } = vi.hoisted(() => ({ singleMock: vi.fn(), insertMock: vi.fn() }))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({ insert: (row: unknown) => { insertMock(row); return { select: () => ({ single: singleMock }) } } })),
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

  const saved = { id: 'r1', professional_id: 'b', job_title: 'SDE', status: 'pending', created_at: '2026-12-20T00:00:00Z', note: null, progress: 15, requester: [] }

  it('saves the job link with the request and returns it', async () => {
    singleMock.mockResolvedValueOnce({ data: { ...saved, job_url: 'https://careers.example.com/jobs/1' }, error: null })
    const created = await createReferral({ ...params, job_url: 'https://careers.example.com/jobs/1' })
    expect(insertMock.mock.calls.at(-1)?.[0]).toMatchObject({ job_url: 'https://careers.example.com/jobs/1' })
    expect(created?.jobUrl).toBe('https://careers.example.com/jobs/1')
  })

  it('saves no job link when none was given', async () => {
    singleMock.mockResolvedValueOnce({ data: { ...saved, job_url: null }, error: null })
    const created = await createReferral(params)
    expect(insertMock.mock.calls.at(-1)?.[0]).toMatchObject({ job_url: null })
    expect(created?.jobUrl).toBeUndefined()
  })

  it('saves the job ID with the request and returns it', async () => {
    singleMock.mockResolvedValueOnce({ data: { ...saved, job_ref: 'REQ-12345' }, error: null })
    const created = await createReferral({ ...params, job_ref: 'REQ-12345' })
    expect(insertMock.mock.calls.at(-1)?.[0]).toMatchObject({ job_ref: 'REQ-12345' })
    expect(created?.jobRef).toBe('REQ-12345')
  })

  it('saves no job ID when none was given', async () => {
    singleMock.mockResolvedValueOnce({ data: { ...saved, job_ref: null }, error: null })
    const created = await createReferral(params)
    expect(insertMock.mock.calls.at(-1)?.[0]).toMatchObject({ job_ref: null })
    expect(created?.jobRef).toBeUndefined()
  })
})
