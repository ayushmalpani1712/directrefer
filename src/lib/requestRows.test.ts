import { describe, expect, it } from 'vitest'
import type { ReferralRequest, ReferralStatus } from '@/data/constants'
import { daysLeftToReply, isConfirmed, isFinished, requestRow } from './requestRows'

const NOW = new Date('2026-12-30T12:00:00Z').getTime()
const make = (status: ReferralStatus, extra: Partial<ReferralRequest> = {}): ReferralRequest => ({
  id: 'r1', student: 'Ishaan Rao', professionalId: 'p1', role: 'Backend Engineer', status, pipelineStage: 'requested', date: '', note: '', progress: 0,
  createdAt: '2026-12-21T12:00:00Z', ...extra,
})
const ctx = { other: 'Priya', company: 'Northwind', now: NOW }
const ALL: ReferralStatus[] = ['requested', 'under_review', 'accepted', 'referral_submitted', 'application_submitted', 'interviewing', 'hired', 'not_selected', 'closed', 'declined', 'withdrawn', 'expired']

describe('requestRow', () => {
  it('gives every status a state, a sentence and a tab on both sides', () => {
    for (const status of ALL) {
      for (const side of ['asked', 'received'] as const) {
        const row = requestRow(make(status), side, ctx)
        expect(row.state.length).toBeGreaterThan(0)
        expect(row.line.length).toBeGreaterThan(0)
        expect(row.tab).toBe(isFinished(status) ? 'done' : 'active')
      }
    }
  })

  it('walks the five steps in order', () => {
    const steps = (['requested', 'accepted', 'referral_submitted', 'interviewing', 'hired'] as const).map((s) => requestRow(make(s), 'asked', ctx).step)
    expect(steps).toEqual([1, 2, 3, 4, 5])
  })

  it('keeps withdrawn and expired apart', () => {
    const withdrawn = requestRow(make('withdrawn'), 'received', ctx)
    const expired = requestRow(make('expired'), 'received', ctx)
    expect(withdrawn.state).toBe('Withdrawn')
    expect(withdrawn.line).toContain('does not count against you')
    expect(withdrawn.warn).toBe(false)
    expect(expired.state).toBe('Expired')
    expect(expired.warn).toBe(true)
  })

  it('asks the asker to confirm after the referrer submits', () => {
    expect(requestRow(make('referral_submitted'), 'asked', ctx).line).toBe('Priya says your referral is submitted. Did Northwind contact you?')
    expect(requestRow(make('referral_submitted'), 'received', ctx).line).toBe('Waiting for Priya to confirm the referral reached them.')
  })

  it('warns when a waiting request is close to closing', () => {
    expect(requestRow(make('requested'), 'asked', ctx)).toMatchObject({ line: 'No reply yet. Closes in 5 days.', warn: true })
    expect(requestRow(make('requested', { createdAt: '2026-12-29T12:00:00Z' }), 'asked', ctx)).toMatchObject({ line: 'No reply yet. Closes in 13 days.', warn: false })
  })

  it('lists what the asker attached for the referrer', () => {
    const row = requestRow(make('requested', { jobUrl: 'https://x.co/j', jobRef: 'R-1', studentResumeUrl: 'u', createdAt: '2026-12-28T12:00:00Z' }), 'received', ctx)
    expect(row.line).toBe('Job link, job ID and resume are attached. Reply within 12 days.')
  })
})

describe('helpers', () => {
  it('counts days left and never goes below zero', () => {
    expect(daysLeftToReply('2026-12-30T12:00:00Z', NOW)).toBe(14)
    expect(daysLeftToReply('2026-11-01T12:00:00Z', NOW)).toBe(0)
    expect(daysLeftToReply(undefined, NOW)).toBeNull()
  })

  it('counts a referral as confirmed only after the asker says so', () => {
    expect(ALL.filter(isConfirmed)).toEqual(['application_submitted', 'interviewing', 'hired', 'not_selected', 'closed'])
  })
})
