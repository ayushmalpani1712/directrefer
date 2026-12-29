import { describe, it, expect } from 'vitest'
import { statusLabel } from './statusLabels'
import { REFERRAL_STEPS } from './referralFlow'
import { referralTimeline } from './referralTimeline'
import { PIPELINE_STAGES } from '@/data/constants'

describe('status labels have one source', () => {
  it('uses sentence-case labels for referral steps', () => {
    expect(statusLabel('under_review')).toBe('Under review')
    expect(statusLabel('referral_submitted')).toBe('Referral submitted')
    expect(statusLabel('application_submitted')).toBe('Confirmed')
    expect(statusLabel('rejected')).toBe('Not selected')
    expect(statusLabel('paid')).toBe('Paid')
    expect(statusLabel('some_new_state')).toBe('Some new state')
  })
  it('gives the same label in the referral steps, the progress list and the timeline', () => {
    for (const s of REFERRAL_STEPS) expect(s.label).toBe(statusLabel(s.status))
    for (const s of PIPELINE_STAGES) expect(s.label).toBe(statusLabel(s.key))
    for (const step of referralTimeline({ status: 'closed' })) {
      expect(REFERRAL_STEPS.map((s) => s.label)).toContain(step.label)
    }
  })
})
