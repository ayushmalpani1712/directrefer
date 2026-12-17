import { beforeEach, describe, expect, it, vi } from 'vitest'

const rpc = vi.fn()
const from = vi.fn()
vi.mock('@/lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a), from: (...a: unknown[]) => from(...a) } }))

import { recordInviteUse, validateInviteCode } from './invites'
import { onReferralAccepted, onReferralRejected, onScreeningPassed } from './v2/behaviorScore'
import { getActiveCriteria } from './v2/screening'

const sql = import.meta.glob('../../database/8[01]-*.sql', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const sqlOf = (name: string) => (Object.entries(sql).find(([k]) => k.endsWith(name))?.[1] ?? '').replace(/\r\n/g, '\n')

beforeEach(() => { rpc.mockReset(); from.mockReset() })

describe('invite codes', () => {
  it('checks one code on the server and never reads the invites table', async () => {
    rpc.mockResolvedValue({ data: [{ valid: true, target_role: 'student' }], error: null })
    expect(await validateInviteCode('dr-abc')).toEqual({ valid: true, targetRole: 'student' })
    expect(rpc).toHaveBeenCalledWith('check_invite_code', { p_code: 'dr-abc' })
    expect(from).not.toHaveBeenCalled()
  })

  it('treats an unknown, full or failing code as invalid', async () => {
    rpc.mockResolvedValue({ data: [], error: null })
    expect((await validateInviteCode('x')).valid).toBe(false)
    rpc.mockResolvedValue({ data: [{ valid: false, target_role: null }], error: null })
    expect((await validateInviteCode('x')).valid).toBe(false)
    rpc.mockResolvedValue({ data: null, error: { code: '42501' } })
    expect((await validateInviteCode('x')).valid).toBe(false)
  })

  it('redeems through redeem_invite with no direct fallback', async () => {
    rpc.mockResolvedValue({ data: false, error: { code: '42501' } })
    expect(await recordInviteUse('dr-abc')).toBe(false)
    expect(rpc).toHaveBeenCalledWith('redeem_invite', { p_code: 'dr-abc' })
    expect(from).not.toHaveBeenCalled()
    rpc.mockResolvedValue({ data: true, error: null })
    expect(await recordInviteUse('dr-abc')).toBe(true)
  })
})

describe('trust points', () => {
  it('send the event and its referral or attempt id, never an amount or a user id', async () => {
    rpc.mockResolvedValue({ data: true, error: null })
    await onReferralAccepted('ref-1')
    await onReferralRejected('ref-2')
    await onScreeningPassed('att-3')
    expect(rpc.mock.calls).toEqual([
      ['record_trust_event', { p_kind: 'referral_accepted', p_ref: 'ref-1' }],
      ['record_trust_event', { p_kind: 'referral_rejected', p_ref: 'ref-2' }],
      ['record_trust_event', { p_kind: 'screening_passed', p_ref: 'att-3' }],
    ])
    expect(from).not.toHaveBeenCalled()
  })

  it('the server fixes the amounts and counts each event once', () => {
    const m = sqlOf('80-server-checks.sql')
    expect(m).toMatch(/v_amount := 2; v_reason := 'Referral accepted'/)
    expect(m).toMatch(/v_amount := -1; v_reason := 'Referral rejected'/)
    expect(m).toMatch(/v_amount := 5; v_reason := 'Passed screening'/)
    expect(m).toMatch(/ON CONFLICT \(user_id, reason, ref_id\) WHERE ref_id IS NOT NULL DO NOTHING/)
  })
})

describe('screening rules', () => {
  it('the screening runner loads rules through screening_rules', async () => {
    rpc.mockResolvedValue({ data: [{ id: 'c1' }], error: null })
    expect(await getActiveCriteria()).toEqual([{ id: 'c1' }])
    expect(rpc).toHaveBeenCalledWith('screening_rules')
    expect(from).not.toHaveBeenCalled()
  })

  it('migration 81 hides only the scoring columns from signed-in users', () => {
    const grant = sqlOf('81-lock-direct-access.sql').match(/GRANT SELECT \(([^)]*)\) ON public\.screening_criteria TO authenticated/)
    expect(grant).not.toBeNull()
    const cols = grant![1].split(',').map((c) => c.trim())
    for (const hidden of ['criterion_key', 'criterion_value', 'validation_rules']) expect(cols).not.toContain(hidden)
    for (const shown of ['id', 'name', 'description', 'category', 'weight', 'is_active']) expect(cols).toContain(shown)
  })
})
