import { describe, it, expect } from 'vitest'
import { renderWaitingEmail, stuckByAsker, stuckReason, waitingDedupeKey } from '../../api/_shared/waitingEmail.js'

const now = new Date('2026-12-30T12:00:00Z').getTime()
const ago = (days) => new Date(now - days * 86_400_000).toISOString()
const active = { user_id: 'p1', company_name: 'Acme', job_title: 'Engineer', last_login_at: ago(1) }
const request = (extra = {}) => ({ id: 'r1', requester_id: 'a1', professional_id: 'p1', status: 'pending', created_at: ago(1), job_title: 'SDE', ...extra })

describe('stuckReason', () => {
  it('leaves a fresh request to an active, complete referrer alone', () => {
    expect(stuckReason(request(), active, now)).toBeNull()
  })
  it('flags a referrer with no company or job title', () => {
    expect(stuckReason(request(), { ...active, company_name: ' ' }, now)).toBe('incomplete')
    expect(stuckReason(request(), undefined, now)).toBe('incomplete')
  })
  it('flags a referrer who has not visited for more than two weeks', () => {
    expect(stuckReason(request(), { ...active, last_login_at: ago(15) }, now)).toBe('away')
    expect(stuckReason(request(), { ...active, last_login_at: ago(14) }, now)).toBeNull()
  })
  it('flags a request with no reply after five days', () => {
    expect(stuckReason(request({ created_at: ago(5) }), active, now)).toBe('slow')
  })
  it('ignores requests that are no longer waiting', () => {
    expect(stuckReason(request({ status: 'accepted', created_at: ago(9) }), { ...active, company_name: '' }, now)).toBeNull()
  })
})

describe('stuckByAsker', () => {
  it('groups stuck requests so each asker gets one email', () => {
    const referrers = [active, { user_id: 'p2', company_name: '', job_title: '', last_login_at: ago(120) }]
    const map = stuckByAsker([
      request({ id: 'r1' }),
      request({ id: 'r2', professional_id: 'p2' }),
      request({ id: 'r3', professional_id: 'p2', requester_id: 'a2' }),
      request({ id: 'r4', professional_id: 'p2' }),
    ], referrers, now)
    expect([...map.keys()]).toEqual(['a1', 'a2'])
    expect(map.get('a1').map((r) => r.id)).toEqual(['r2', 'r4'])
  })
  it('gives the same key all week, so nobody is emailed twice', () => {
    expect(waitingDedupeKey('a1', now)).toBe(waitingDedupeKey('a1', now + 3_600_000))
    expect(waitingDedupeKey('a1', now)).not.toBe(waitingDedupeKey('a2', now))
  })
})

describe('renderWaitingEmail', () => {
  it('writes for one request and for several, and escapes the job title', () => {
    const one = renderWaitingEmail({ recipientName: 'Asha', count: 1, jobTitle: 'SDE <2>', siteUrl: 'https://www.directrefer.in' })
    expect(one.subject).toBe('Your referral request is still waiting')
    expect(one.html).toContain('SDE &lt;2&gt;')
    expect(one.html).toContain('https://www.directrefer.in/app/referrals')
    const many = renderWaitingEmail({ recipientName: 'Asha', count: 3, jobTitle: 'SDE', siteUrl: 'https://www.directrefer.in' })
    expect(many.subject).toBe('3 of your referral requests are still waiting')
    expect(many.html).toContain('Move my requests')
    expect(many.html).toContain('settings?tab=notifications')
  })
})
