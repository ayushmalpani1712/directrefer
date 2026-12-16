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
  const rpc = (name: string) => {
    queries.push({ table: `rpc:${name}`, filter: 'u1 (auth.uid)' })
    return Promise.resolve({ data: { account: { id: 'u1', email: 'me@example.com' }, job_seeker_profile: null }, error: null })
  }
  return { supabase: { from: (t: string) => make(t), rpc } }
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
  it('takes the account and job seeker rows from my_private_profile, not the tables', async () => {
    queries.length = 0
    const out = await collectMyData('u1')
    expect(queries.some((q) => q.table === 'rpc:my_private_profile')).toBe(true)
    expect(queries.some((q) => q.table === 'users' || q.table === 'profiles_job_seeker')).toBe(false)
    expect(out.data.account).toEqual([{ id: 'u1', email: 'me@example.com' }])
    expect(out.data.job_seeker_profile).toEqual([])
  })
})
