import { describe, it, expect, vi } from 'vitest'

const queries: { table: string; filter: string }[] = []
const failTable = 'job_alerts'

vi.mock('@/lib/supabase', () => {
  const make = (table: string) => {
    const q = {
      select: () => q,
      eq: (c: string, v: string) => { queries.push({ table, filter: `${c}=${v}` }); return q },
      or: (f: string) => { queries.push({ table, filter: f }); return q },
      in: (c: string, v: string[]) => { queries.push({ table, filter: `${c} in ${v.join(',')}` }); return q },
      limit: () => q,
      then: (res: (r: { data: unknown; error: unknown }) => void) =>
        res(table === failTable
          ? { data: null, error: { message: 'denied' } }
          : { data: table === 'conversations' ? [{ id: 'c1' }] : [{ table }], error: null }),
    }
    return q
  }
  return { supabase: { from: (t: string) => make(t) } }
})

import { collectMyData, EXPORT_SOURCES } from './exportMyData'

describe('collectMyData', () => {
  it('reads only rows owned by the signed-in user', async () => {
    queries.length = 0
    const out = await collectMyData('u1')
    for (const q of queries) {
      if (q.table === 'messages') expect(q.filter).toBe('conversation_id in c1')
      else expect(q.filter).toMatch(/u1/)
    }
    expect(out.userId).toBe('u1')
    expect(Object.keys(out.data)).toEqual(expect.arrayContaining(EXPORT_SOURCES.map((s) => s.key)))
  })

  it('lists tables it could not read instead of failing', async () => {
    const out = await collectMyData('u1')
    expect(out.unavailable).toContain('job_alerts')
    expect(out.data.job_alerts).toEqual([])
  })
})
