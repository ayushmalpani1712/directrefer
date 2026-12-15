import { describe, it, expect, vi, beforeEach } from 'vitest'

let rows: { id: string }[] = []
let inserted = false

vi.mock('@/lib/supabase', () => {
  const lookup = () => {
    const c = {
      select: () => c,
      or: () => c,
      order: () => c,
      limit: () => Promise.resolve({ data: rows, error: null }),
      maybeSingle: () => Promise.resolve(rows.length > 1 ? { data: null, error: { message: 'multiple rows' } } : { data: rows[0] ?? null, error: null }),
      insert: () => { inserted = true; return { select: () => ({ single: () => Promise.resolve({ data: null, error: { code: '23505' } }) }) } },
    }
    return c
  }
  return { supabase: { from: () => lookup(), rpc: vi.fn() } }
})

import { findOrCreateConversation } from './db'

beforeEach(() => { rows = []; inserted = false })

describe('findOrCreateConversation', () => {
  it('reuses the oldest thread when legacy data has both (A,B) and (B,A) rows', async () => {
    rows = [{ id: 'old' }, { id: 'newer' }]
    expect(await findOrCreateConversation('a', 'b')).toBe('old')
    expect(inserted).toBe(false)
  })

  it('reuses the single existing thread', async () => {
    rows = [{ id: 'only' }]
    expect(await findOrCreateConversation('a', 'b')).toBe('only')
  })
})
