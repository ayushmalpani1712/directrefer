import { describe, it, expect, vi, beforeEach } from 'vitest'

const calls: string[] = []
let rows: { candidate_id: string }[] = []
let fail = false

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({
        eq: async (c: string, v: string) => {
          calls.push(`select ${table} ${c}=${v}`)
          return fail ? { data: null, error: { message: 'denied' } } : { data: rows, error: null }
        },
      }),
      upsert: async (row: Record<string, string>, opts?: { ignoreDuplicates?: boolean }) => {
        calls.push(`upsert ${table} ${row.recruiter_id}>${row.candidate_id}${opts?.ignoreDuplicates ? ' insert-only' : ''}`)
        return { error: fail ? { message: 'denied' } : null }
      },
      delete: () => ({
        eq: (c1: string, v1: string) => ({
          eq: async (c2: string, v2: string) => {
            calls.push(`delete ${table} ${c1}=${v1} ${c2}=${v2}`)
            return { error: fail ? { message: 'denied' } : null }
          },
        }),
      }),
    }),
  },
}))

import { fetchSavedCandidates, setCandidateSaved } from './savedCandidates'

beforeEach(() => { calls.length = 0; rows = []; fail = false })

describe('saved candidates', () => {
  it('loads the ids a recruiter saved', async () => {
    rows = [{ candidate_id: 'c1' }, { candidate_id: 'c2' }]
    expect(await fetchSavedCandidates('r1')).toEqual(['c1', 'c2'])
    expect(calls).toEqual(['select saved_candidates recruiter_id=r1'])
  })
  it('returns an empty list when the read fails', async () => {
    fail = true
    expect(await fetchSavedCandidates('r1')).toEqual([])
  })
  it('stores a save without needing update rights', async () => {
    expect(await setCandidateSaved('r1', 'c1', true)).toBe(true)
    expect(calls).toEqual(['upsert saved_candidates r1>c1 insert-only'])
  })
  it('removes a save', async () => {
    expect(await setCandidateSaved('r1', 'c1', false)).toBe(true)
    expect(calls).toEqual(['delete saved_candidates recruiter_id=r1 candidate_id=c1'])
  })
  it('reports failure so the page can undo', async () => {
    fail = true
    expect(await setCandidateSaved('r1', 'c1', true)).toBe(false)
    expect(await setCandidateSaved('r1', 'c1', false)).toBe(false)
  })
})
