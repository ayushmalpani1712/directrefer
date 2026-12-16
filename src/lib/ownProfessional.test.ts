import { describe, it, expect, vi, beforeEach } from 'vitest'

type Call = { method: string; args: unknown[] }
type Result = { data: unknown; error: unknown }

const state = vi.hoisted(() => ({
  respond: (() => ({ data: null, error: null })) as (table: string, calls: { method: string; args: unknown[] }[]) => { data: unknown; error: unknown },
  queries: [] as { table: string; calls: { method: string; args: unknown[] }[] }[],
}))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      const calls: Call[] = []
      state.queries.push({ table, calls })
      const builder: Record<string, unknown> = {}
      for (const method of ['select', 'eq', 'in', 'order', 'range', 'limit', 'maybeSingle']) {
        builder[method] = (...args: unknown[]) => {
          calls.push({ method, args })
          return builder
        }
      }
      builder.then = (ok: (r: Result) => unknown, fail?: (e: unknown) => unknown) =>
        Promise.resolve(state.respond(table, calls)).then(ok, fail)
      return builder
    },
  },
}))

vi.mock('@/lib/v2/api', () => ({ fetchTrustScores: async () => new Map() }))

import { fetchOwnProfessional, fetchProfessionals } from '@/lib/db'

const USER = {
  id: 'pro-1', full_name: 'Grace Hopper', city: 'Pune', state: null, country: 'IN', verified: false,
  professional_verified: false, work_email_verified: false, created_at: '2026-01-01T00:00:00Z', linkedin: null, slug: 'grace',
}
const ROW = {
  user_id: 'pro-1', company_name: 'Acme', job_title: 'Staff engineer', department: 'Engineering', years_experience: 9,
  open_for_referrals: true, is_open_to_work: false, referral_capacity: 5, referrals_used: 1, referral_policy: 'Ask me first',
  bio: 'I build compilers.', skills: ['Go', 'Rust', 'SQL'], open_positions: '["SRE"]', response_rate: 0, avg_reply_hours: 0,
  success_rate: 0, rating: 0, review_count: 0, github_url: null, avatar_color: null, college: null,
  show_on_find: false, hide_company: true, users: USER,
}

const isOwnRead = (calls: Call[]) => calls.some((c) => c.method === 'eq' && c.args[0] === 'user_id')

beforeEach(() => {
  sessionStorage.clear()
  sessionStorage.setItem('dr_col_profiles_professional:college', '1')
  sessionStorage.setItem('dr_col_profiles_professional:show_on_find', '1')
  sessionStorage.setItem('dr_col_profiles_professional:hide_company', '1')
  state.queries.length = 0
})

describe('fetchOwnProfessional', () => {
  it('reads the signed-in professional directly, even when hidden from Find', async () => {
    state.respond = (table, calls) => {
      if (table === 'referrals') return { data: [], error: null }
      if (isOwnRead(calls)) return { data: ROW, error: null }
      return { data: [ROW], error: null }
    }
    expect(await fetchProfessionals('someone-else')).toEqual([])
    const own = await fetchOwnProfessional('pro-1')
    expect(own.ok).toBe(true)
    expect(own.professional).toMatchObject({
      id: 'pro-1',
      name: 'Grace Hopper',
      company: 'Acme',
      designation: 'Staff engineer',
      bio: 'I build compilers.',
      skills: ['Go', 'Rust', 'SQL'],
      openPositions: ['SRE'],
      referralPolicy: 'Ask me first',
      yearsExp: 9,
    })
    const q = state.queries.find((x) => x.table === 'profiles_professional' && isOwnRead(x.calls))
    expect(q?.calls).toContainEqual({ method: 'eq', args: ['user_id', 'pro-1'] })
  })

  it('maps the same way as the Find list', async () => {
    const visible = { ...ROW, show_on_find: true, hide_company: false }
    state.respond = (table, calls) => {
      if (table === 'referrals') return { data: [], error: null }
      if (isOwnRead(calls)) return { data: visible, error: null }
      return { data: [visible], error: null }
    }
    const [fromList] = await fetchProfessionals('pro-1')
    const own = await fetchOwnProfessional('pro-1')
    expect(own.professional).toEqual(fromList)
  })

  it('shows a hidden company only to its owner in the Find list', async () => {
    const hidden = { ...ROW, show_on_find: true, hide_company: true }
    state.respond = (table) => (table === 'referrals' ? { data: [], error: null } : { data: [hidden], error: null })
    expect((await fetchProfessionals('someone-else'))[0].company).toBe('')
    expect((await fetchProfessionals('pro-1'))[0].company).toBe('Acme')
  })

  it('reports a confirmed missing row', async () => {
    state.respond = () => ({ data: null, error: null })
    expect(await fetchOwnProfessional('pro-1')).toEqual({ ok: true, professional: null })
  })

  it('reports a read error as not loaded', async () => {
    state.respond = () => ({ data: null, error: { message: 'boom' } })
    expect(await fetchOwnProfessional('pro-1')).toEqual({ ok: false, professional: null })
  })
})
