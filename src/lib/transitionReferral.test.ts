import { describe, it, expect, vi, beforeEach } from 'vitest'

const calls: { update?: Record<string, unknown>; eq?: [string, unknown]; in?: [string, unknown[]] } = {}
let result: { data: unknown; error: unknown } = { data: [], error: null }

vi.mock('@/lib/supabase', () => {
  const chain = {
    update: (u: Record<string, unknown>) => { calls.update = u; return chain },
    eq: (c: string, v: unknown) => { calls.eq = [c, v]; return chain },
    in: (c: string, v: unknown[]) => { calls.in = [c, v]; return chain },
    select: () => Promise.resolve(result),
  }
  return { supabase: { from: () => chain, rpc: vi.fn() } }
})

import { transitionReferral } from './db'

describe('transitionReferral', () => {
  beforeEach(() => {
    delete calls.update
    delete calls.eq
    delete calls.in
  })

  it('writes the v1 database values and guards on the allowed starting statuses', async () => {
    result = { data: [{ id: 'r1', status: 'accepted', pipeline_stage: 'accepted', progress: 75 }], error: null }
    const res = await transitionReferral('r1', 'accept')
    expect(res).toEqual({ ok: true, state: { status: 'accepted', pipelineStage: 'accepted', progress: 75 } })
    expect(calls.update).toMatchObject({ status: 'accepted', pipeline_stage: 'accepted', progress: 75 })
    expect(calls.eq).toEqual(['id', 'r1'])
    expect(calls.in).toEqual(['status', ['pending']])
  })

  it('stores the decline reason', async () => {
    result = { data: [{ id: 'r1', status: 'rejected', pipeline_stage: 'closed', progress: 0 }], error: null }
    await transitionReferral('r1', 'decline', 'not_fit')
    expect(calls.update).toMatchObject({ status: 'rejected', pass_reason: 'not_fit' })
  })

  it('reports a conflict when no row was updated', async () => {
    result = { data: [], error: null }
    expect(await transitionReferral('r1', 'cancel')).toEqual({ ok: false, error: 'conflict' })
  })

  it('reports a network error when the request fails', async () => {
    result = { data: null, error: { message: 'boom', code: '500' } }
    expect(await transitionReferral('r1', 'submit')).toEqual({ ok: false, error: 'network' })
  })
})
