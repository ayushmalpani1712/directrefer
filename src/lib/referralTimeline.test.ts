import { describe, it, expect } from 'vitest'
import { referralTimeline } from './referralTimeline'

const states = (steps: { key: string; state: string }[]) => steps.map((s) => `${s.key}:${s.state}`)

describe('referralTimeline', () => {
  it('marks earlier steps done, the current one current, and later ones upcoming', () => {
    expect(states(referralTimeline({ status: 'accepted' }))).toEqual([
      'requested:done', 'accepted:current', 'referral_submitted:upcoming', 'application_submitted:upcoming', 'closed:upcoming',
    ])
  })

  it('shows under review only when the request reached it', () => {
    expect(states(referralTimeline({ status: 'under_review' })).slice(0, 2)).toEqual(['requested:done', 'under_review:current'])
  })

  it('ends with a failed step for declined and withdrawn', () => {
    expect(states(referralTimeline({ status: 'declined' }))).toEqual(['requested:done', 'declined:failed'])
    expect(states(referralTimeline({ status: 'withdrawn' }))).toEqual(['requested:done', 'withdrawn:failed'])
  })

  it('marks every step done once closed', () => {
    expect(referralTimeline({ status: 'closed' }).every((s) => s.state === 'done')).toBe(true)
  })

  it('puts the request time and history times on their steps', () => {
    const steps = referralTimeline({
      status: 'referral_submitted',
      createdAt: '2026-12-01T10:00:00Z',
      history: [
        { new_value: 'accepted', created_at: '2026-12-02T10:00:00Z' },
        { new_value: 'referral_submitted', created_at: '2026-12-03T10:00:00Z' },
      ],
    })
    expect(steps.find((s) => s.key === 'requested')?.at).toBe('2026-12-01T10:00:00Z')
    expect(steps.find((s) => s.key === 'accepted')?.at).toBe('2026-12-02T10:00:00Z')
    expect(steps.find((s) => s.key === 'referral_submitted')?.at).toBe('2026-12-03T10:00:00Z')
    expect(steps.find((s) => s.key === 'closed')?.at).toBeUndefined()
  })

  it('attaches the next-step line to the current step', () => {
    const steps = referralTimeline({ status: 'requested', actor: 'requester', ctx: { name: 'Priya' } })
    expect(steps[0].detail).toBe('Waiting for Priya to review.')
  })
})

describe('expired referral timeline', () => {
  it('ends an expired request on a failed Expired step', () => {
    const steps = referralTimeline({ status: 'expired', createdAt: '2026-12-01T10:00:00Z' })
    expect(steps.map((s) => s.key)).toEqual(['requested', 'expired'])
    expect(steps[1]).toMatchObject({ label: 'Expired', state: 'failed' })
  })
})
