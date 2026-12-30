import { describe, expect, it } from 'vitest'
import { hasEnoughSamples, skillFit } from './honesty'
import { replyFact } from '@/pages/v3/feedText'
import { toBlockState } from './blocks'
import { uncoveredCompanies, buildCompanyDirectory } from './companyDirectory'
import { requestRow } from './requestRows'
import type { ReferralRequest } from '@/data/constants'

describe('honesty rules', () => {
  it('needs three samples before an average counts', () => {
    expect(hasEnoughSamples(2)).toBe(false)
    expect(hasEnoughSamples(3)).toBe(true)
    expect(hasEnoughSamples(null)).toBe(false)
  })
  it('shows a raw fact for one or two replies and nothing for none', () => {
    expect(replyFact({ avgReplyHours: null, replyCount: 0, requestCount: 4 })).toBe('')
    expect(replyFact({ avgReplyHours: null, replyCount: 2, requestCount: 2 })).toBe('replied to 2 of 2 requests')
    expect(replyFact({ avgReplyHours: null, replyCount: 1, requestCount: 3 })).toBe('replied to 1 of 3 requests')
    expect(replyFact({ avgReplyHours: 5, replyCount: 3, requestCount: 3 })).toBe('replies in 5 hours')
  })
  it('shows exact skill overlap and nothing when there is none', () => {
    expect(skillFit(['React', 'SQL', 'Go', 'Rust'], ['react', 'sql', 'go'])).toBe('3/4 listed skills')
    expect(skillFit(['React'], [])).toBe('')
    expect(skillFit(['React'], ['Java'])).toBe('')
  })
})

describe('blocks', () => {
  it('hides both directions and lists only my own blocks', () => {
    const s = toBlockState([{ user_id: 'a', mine: true, full_name: 'Asha' }, { user_id: 'b', mine: false, full_name: null }])
    expect([...s.hidden].sort()).toEqual(['a', 'b'])
    expect(s.mine).toEqual([{ id: 'a', name: 'Asha' }])
  })
})

describe('company coverage', () => {
  const pros = [{ id: '1', company: 'TCS', industry: 'IT', location: 'Pune', verified: false, openForReferrals: true, referralsCompleted: 0, openPositions: [], openToFreshers: true }]
  it('keeps covered companies out of the request list', () => {
    const covered = buildCompanyDirectory(pros)
    expect(covered[0].freshers).toBe(1)
    const rest = uncoveredCompanies([{ name: 'TCS', industry: 'IT Services' }, { name: 'Google India', industry: 'Technology' }], covered)
    expect(rest).toEqual([{ name: 'Google', industry: 'Technology' }])
  })
  it('filters the request list by search', () => {
    expect(uncoveredCompanies([{ name: 'Infosys', industry: 'IT Services' }, { name: 'Zoho', industry: 'SaaS' }], [], 'saas')).toEqual([{ name: 'Zoho', industry: 'SaaS' }])
  })
})

describe('applied step', () => {
  const r = { id: 'r', status: 'application_submitted', createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString() } as unknown as ReferralRequest
  it('asks the candidate to mark it applied', () => {
    expect(requestRow(r, 'asked', { other: 'Ravi', company: 'TCS', appliedAt: null }).line).toContain('Mark it applied')
  })
  it('nudges gently after a week', () => {
    const old = { ...r, createdAt: new Date(Date.now() - 9 * 86_400_000).toISOString() } as ReferralRequest
    expect(requestRow(old, 'asked', { other: 'Ravi', company: 'TCS', appliedAt: null }).line).toBe('Mark it applied when you do.')
  })
  it('shows the date to both sides once applied', () => {
    const at = '2026-12-20T10:00:00Z'
    expect(requestRow(r, 'asked', { other: 'Ravi', company: 'TCS', appliedAt: at }).state).toBe('Applied')
    expect(requestRow(r, 'received', { other: 'Meera', company: 'TCS', appliedAt: at }).line).toContain('Meera applied on 20 Dec')
  })
  it('keeps the old wording when the stamp is not available', () => {
    expect(requestRow(r, 'asked', { other: 'Ravi', company: 'TCS' }).line).toContain('Tell us when interviews start')
  })
  it('freezes a request between blocked people', () => {
    const row = requestRow(r, 'asked', { other: 'Ravi', company: 'TCS', blocked: true })
    expect(row).toMatchObject({ tab: 'done', state: 'Closed', line: 'This request is closed.' })
  })
})
