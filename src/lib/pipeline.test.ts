import { describe, expect, it } from 'vitest'
import { activityText, stageOf } from './pipeline'
import { kpisFor } from './kpis'

describe('pipeline stages', () => {
  it('maps every real status to one stage', () => {
    expect(stageOf('requested')).toBe('requested')
    expect(stageOf('under_review')).toBe('requested')
    expect(stageOf('accepted')).toBe('connected')
    expect(stageOf('referral_submitted')).toBe('referred')
    expect(stageOf('application_submitted', null)).toBe('referred')
    expect(stageOf('application_submitted', '2026-12-20T00:00:00Z')).toBe('applied')
    expect(stageOf('interviewing')).toBe('applied')
    expect(stageOf('hired')).toBe('applied')
    expect(stageOf('declined')).toBe('closed')
    expect(stageOf('expired')).toBe('closed')
  })
  it('closes any request between blocked people', () => {
    expect(stageOf('accepted', null, true)).toBe('closed')
  })
  it('describes last activity from real dates only', () => {
    const now = new Date('2026-12-31T12:00:00Z').getTime()
    expect(activityText('2026-12-31T08:00:00Z', undefined, now)).toBe('active today')
    expect(activityText('2026-12-28T08:00:00Z', undefined, now)).toBe('active 3 days ago')
    expect(activityText(undefined, undefined, now)).toBe('')
  })
})

describe('kpi strip', () => {
  const requests = [
    { status: 'requested', requesterId: 'me', professionalId: 'p1' },
    { status: 'hired', requesterId: 'me', professionalId: 'p2' },
    { status: 'requested', requesterId: 'x', professionalId: 'me' },
  ] as never[]
  it('shows a member their own counts, and anyone waiting on them', () => {
    expect(kpisFor({ requests, userId: 'me' }).map((k) => `${k.value} ${k.label}`)).toEqual(['1 waiting on you', '1 pending requests', '1 referred'])
    expect(kpisFor({ requests: requests.slice(0, 2), userId: 'me' }).map((k) => k.key)).toEqual(['pending', 'referred'])
  })
  it('adds referrer numbers only for open referrers and never an average without data', () => {
    const me = { openForReferrals: true, maxPerMonth: 5, usedThisMonth: 2, avgReplyHours: null }
    expect(kpisFor({ requests, userId: 'me', me }).map((k) => k.key)).toEqual(['on_me', 'slots', 'pending', 'referred'])
  })
  it('leads with missing fields and caps at four', () => {
    const me = { openForReferrals: true, maxPerMonth: 5, usedThisMonth: 2, avgReplyHours: 4 }
    const out = kpisFor({ requests, userId: 'me', me, fields: { done: 3, total: 5 } })
    expect(out).toHaveLength(4)
    expect(out[0]).toMatchObject({ value: '3 of 5', label: 'fields complete' })
  })
})
