import { describe, expect, it, vi } from 'vitest'
import { essentialsMissing, readWelcomeState, shouldShowWelcome, snooze, SNOOZE_MS, writeWelcomeState } from './welcomePanel'

const incomplete = { headline: '', skills: [], experienceCount: 0, hasResume: false }
const complete = { headline: 'SWE', skills: ['a', 'b', 'c'], experienceCount: 1, hasResume: true }
const fresh = { snoozedUntil: 0, shownCount: 0 }
const base = { realRole: 'individual' as const, role: 'individual' as const, kind: 'student' as const, loaded: true, now: 1_000 }

describe('welcomePanel', () => {
  it('shows for an incomplete job seeker', () => expect(shouldShowWelcome({ ...base, data: incomplete, state: fresh })).toBe(true))
  it('hides when essentials are complete even if first request is missing', () =>
    expect(shouldShowWelcome({ ...base, data: { ...complete, requestCount: 0 }, state: fresh })).toBe(false))
  it('hides until loaded', () => expect(shouldShowWelcome({ ...base, loaded: false, data: incomplete, state: fresh })).toBe(false))
  it('hides for recruiters', () => expect(shouldShowWelcome({ ...base, realRole: 'recruiter', role: 'recruiter', kind: 'recruiter', data: {}, state: fresh })).toBe(false))
  it('admins never see the panel', () => expect(shouldShowWelcome({ ...base, realRole: 'admin', role: 'individual', data: incomplete, state: fresh })).toBe(false))
  it('respects snooze', () => expect(shouldShowWelcome({ ...base, data: incomplete, state: snooze(fresh, 1_000) })).toBe(false))
  it('returns after snooze ends', () => expect(shouldShowWelcome({ ...base, now: 1_000 + SNOOZE_MS + 1, data: incomplete, state: { snoozedUntil: 1_000 + SNOOZE_MS, shownCount: 1 } })).toBe(true))
  it('stops after MAX_SHOWS', () => expect(shouldShowWelcome({ ...base, data: incomplete, state: { snoozedUntil: 0, shownCount: 2 } })).toBe(false))
  it('professional with openForReferrals off but essentials done is complete', () =>
    expect(essentialsMissing('professional', { company: 'X', jobTitle: 'Engineer', bio: 'b'.repeat(50), skills: ['a', 'b', 'c'], openPositions: ['SWE'], referralPolicy: 'p', openForReferrals: false })).toEqual([]))
  it('storage failures fall back safely', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('denied') })
    expect(readWelcomeState('u1')).toEqual({ snoozedUntil: 0, shownCount: 0 })
    expect(() => writeWelcomeState('u1', fresh)).not.toThrow()
  })
})
