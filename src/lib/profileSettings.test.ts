import { describe, it, expect, vi, beforeEach } from 'vitest'

const writes: { table: string; patch: Record<string, unknown>; filter: string }[] = []
let fail = false
let rows: { user_id: string }[] = [{ user_id: 'u1' }]

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => ({
      update: (patch: Record<string, unknown>) => ({
        eq: (c: string, v: string) => ({
          select: async () => {
            writes.push({ table, patch, filter: `${c}=${v}` })
            return fail ? { data: null, error: { message: 'denied' } } : { data: rows, error: null }
          },
        }),
      }),
    }),
  },
}))

import { saveShowOnFind } from './profileSettings'

beforeEach(() => { writes.length = 0; fail = false; rows = [{ user_id: 'u1' }] })

describe('profile settings writes', () => {
  it('saves the find-page visibility on the professional profile', async () => {
    expect(await saveShowOnFind('u1', false)).toBe(true)
    expect(writes).toEqual([{ table: 'profiles_professional', patch: { show_on_find: false }, filter: 'user_id=u1' }])
  })
  it('reports failure so the page can undo and tell the user', async () => {
    fail = true
    expect(await saveShowOnFind('u1', true)).toBe(false)
  })
  it('reports failure when there is no professional profile to change', async () => {
    rows = []
    expect(await saveShowOnFind('u1', false)).toBe(false)
  })
})
