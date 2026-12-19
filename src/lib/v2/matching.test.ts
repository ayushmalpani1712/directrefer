import { describe, it, expect, vi, beforeEach } from 'vitest'

const calls: string[] = []

vi.mock('@/lib/supabase', () => {
  const builder = (table: string) => {
    const b: Record<string, unknown> = {}
    const chain = () => b
    b.select = chain
    b.eq = chain
    b.in = chain
    b.single = () => {
      calls.push(`${table}.single`)
      return Promise.resolve({ data: null, error: { code: 'PGRST116' } })
    }
    b.maybeSingle = () => {
      calls.push(`${table}.maybeSingle`)
      return Promise.resolve({ data: null, error: null })
    }
    b.then = (resolve: (v: { data: never[]; error: null }) => unknown) => resolve({ data: [], error: null })
    return b
  }
  return { supabase: { from: (table: string) => builder(table) } }
})

import { findMatchesForJobSeeker } from './matching'

describe('findMatchesForJobSeeker without a job seeker profile', () => {
  beforeEach(() => { calls.length = 0 })

  it('returns no matches instead of failing', async () => {
    await expect(findMatchesForJobSeeker('user-1', '00000000-0000-0000-0000-000000000000', 50)).resolves.toEqual([])
  })

  it('looks the profile up in a way that tolerates zero rows', async () => {
    await findMatchesForJobSeeker('user-1', '00000000-0000-0000-0000-000000000000', 50)
    expect(calls).toEqual(['profiles_job_seeker.maybeSingle'])
  })
})
