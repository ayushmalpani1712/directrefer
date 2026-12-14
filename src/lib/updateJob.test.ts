import { describe, it, expect, vi } from 'vitest'

let result: { data: unknown; error: unknown } = { data: [], error: null }
const seen: { update?: Record<string, unknown> } = {}

vi.mock('@/lib/supabase', () => {
  const chain = {
    update: (u: Record<string, unknown>) => { seen.update = u; return chain },
    eq: () => chain,
    select: () => Promise.resolve(result),
  }
  return { supabase: { from: () => chain, rpc: vi.fn() } }
})

import { updateJob } from './db'

describe('updateJob', () => {
  it('reports failure when no row was changed (e.g. blocked by row-level security)', async () => {
    result = { data: [], error: null }
    expect(await updateJob('j1', { title: 'X' })).toBe(false)
  })

  it('reports success when the row changed', async () => {
    result = { data: [{ id: 'j1' }], error: null }
    expect(await updateJob('j1', { title: 'X', description: 'D', application_url: 'https://a.co' })).toBe(true)
    expect(seen.update).toEqual({ title: 'X', description: 'D', application_url: 'https://a.co' })
  })

  it('reports failure on error', async () => {
    result = { data: null, error: { message: 'boom' } }
    expect(await updateJob('j1', { title: 'X' })).toBe(false)
  })
})
