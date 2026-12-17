// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { durableLimit, hashKey } from '../../api/_shared/rateLimit.js'

function fakeClient({ missing = false } = {}) {
  const rows = []
  return {
    rows,
    from(table) {
      expect(table).toBe('api_rate_events')
      const filters = {}
      const q = {
        select: () => q,
        eq: (c, v) => { filters[c] = v; return q },
        gte: (c, v) => { filters.since = v; return q },
        then: (resolve) => {
          if (missing) return resolve({ count: null, error: { message: 'relation "api_rate_events" does not exist' } })
          const count = rows.filter((r) => r.bucket === filters.bucket && r.key_hash === filters.key_hash && r.created_at >= filters.since).length
          return resolve({ count, error: null })
        },
        insert: async (row) => {
          if (missing) return { error: { message: 'missing' } }
          rows.push({ ...row, created_at: new Date().toISOString() })
          return { error: null }
        },
        delete: () => ({ lt: async () => ({ error: null }) }),
      }
      return q
    },
  }
}

describe('durableLimit', () => {
  it('allows up to the limit and then refuses', async () => {
    const db = fakeClient()
    const results = []
    for (let i = 0; i < 4; i++) results.push((await durableLimit(db, 'forgot-email', 'a@b.com', 3, 3_600_000)).allowed)
    expect(results).toEqual([true, true, true, false])
  })

  it('counts each key separately', async () => {
    const db = fakeClient()
    for (let i = 0; i < 3; i++) await durableLimit(db, 'forgot-email', 'a@b.com', 3, 3_600_000)
    expect((await durableLimit(db, 'forgot-email', 'c@d.com', 3, 3_600_000)).allowed).toBe(true)
  })

  it('never stores the raw key', async () => {
    const db = fakeClient()
    await durableLimit(db, 'forgot-email', 'a@b.com', 3, 3_600_000)
    expect(JSON.stringify(db.rows)).not.toContain('a@b.com')
    expect(db.rows[0].key_hash).toBe(hashKey('a@b.com'))
  })

  it('reports unknown when the table is not there yet', async () => {
    expect((await durableLimit(fakeClient({ missing: true }), 'forgot-email', 'a@b.com', 3, 3_600_000)).allowed).toBeNull()
  })
})
