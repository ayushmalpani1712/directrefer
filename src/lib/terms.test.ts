import { describe, it, expect, vi, beforeEach } from 'vitest'

const state = vi.hoisted(() => ({
  row: null as { terms_accepted_at: string | null } | null,
  readError: null as { message: string } | null,
  rpc: { data: null as string | null, error: null as { message: string } | null },
  rpcCalls: [] as string[],
}))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: state.row, error: state.readError }) }) }) }),
    rpc: (name: string) => { state.rpcCalls.push(name); return Promise.resolve(state.rpc) },
  },
}))

import { fetchTermsStatus, acceptTerms } from './terms'

beforeEach(() => {
  state.row = null
  state.readError = null
  state.rpc = { data: null, error: null }
  state.rpcCalls = []
})

describe('fetchTermsStatus', () => {
  it('asks for acceptance when the account has none recorded', async () => {
    state.row = { terms_accepted_at: null }
    expect(await fetchTermsStatus('u1')).toBe('needed')
  })
  it('lets an account with a recorded acceptance through', async () => {
    state.row = { terms_accepted_at: '2026-12-01T00:00:00Z' }
    expect(await fetchTermsStatus('u1')).toBe('accepted')
  })
  it('does not lock people out when the check itself fails', async () => {
    state.readError = { message: 'network' }
    expect(await fetchTermsStatus('u1')).toBe('unknown')
  })
  it('does not ask before the account row exists', async () => {
    expect(await fetchTermsStatus('u1')).toBe('unknown')
  })
})

describe('acceptTerms', () => {
  it('records acceptance through the server function', async () => {
    state.rpc = { data: '2026-12-19T10:00:00Z', error: null }
    expect(await acceptTerms()).toBe(true)
    expect(state.rpcCalls).toEqual(['accept_terms'])
  })
  it('reports a failure', async () => {
    state.rpc = { data: null, error: { message: 'nope' } }
    expect(await acceptTerms()).toBe(false)
  })
})
