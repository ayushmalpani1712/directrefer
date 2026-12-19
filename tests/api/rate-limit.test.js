// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { durableLimit, hashKey } from '../../api/_shared/rateLimit.js'

const tick = (ms) => new Promise((r) => setTimeout(r, ms))

function fakeClient({ missing = false, slow = false } = {}) {
  const rows = []
  let nextId = 1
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
          const read = () => resolve({ count: rows.filter((r) => r.bucket === filters.bucket && r.key_hash === filters.key_hash && r.created_at >= filters.since).length, error: null })
          return slow ? tick(5).then(read) : read()
        },
        insert: (row) => ({
          select: () => ({
            single: async () => {
              if (missing) return { data: null, error: { message: 'missing' } }
              if (slow) await tick(5)
              const saved = { id: nextId++, ...row, created_at: new Date().toISOString() }
              rows.push(saved)
              return { data: { id: saved.id }, error: null }
            },
          }),
        }),
        delete: () => ({
          lt: async () => ({ error: null }),
          eq: async (c, v) => { const i = rows.findIndex((r) => r[c] === v); if (i >= 0) rows.splice(i, 1); return { error: null } },
        }),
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

  it('allows no more than the limit when many requests arrive at the same moment', async () => {
    const db = fakeClient({ slow: true })
    const results = await Promise.all(Array.from({ length: 30 }, () => durableLimit(db, 'forgot-email', 'a@b.com', 3, 3_600_000)))
    expect(results.filter((r) => r.allowed === true).length).toBeLessThanOrEqual(3)
    expect(results.filter((r) => r.allowed === null)).toHaveLength(0)
  })

  it('does not let refused requests keep the key blocked', async () => {
    const db = fakeClient()
    for (let i = 0; i < 10; i++) await durableLimit(db, 'forgot-email', 'a@b.com', 3, 3_600_000)
    expect(db.rows).toHaveLength(3)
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
