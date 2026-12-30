import { describe, expect, it } from 'vitest'
import { AWAY_AFTER_DAYS, findable, hiddenReason, isAway, isListed, listedOnly } from '@/lib/listing'

describe('listing', () => {
  it('trusts the flag from the database when it is there', () => {
    expect(isListed({ company: '', designation: 'Engineer', listed: true })).toBe(true)
    expect(isListed({ company: 'Acme', designation: 'Engineer', listed: false })).toBe(false)
  })
  it('needs both company and job title when there is no flag', () => {
    expect(isListed({ company: 'Acme', designation: 'Engineer' })).toBe(true)
    expect(isListed({ company: 'Acme', designation: '  ' })).toBe(false)
    expect(isListed({ company: null, designation: 'Engineer' })).toBe(false)
  })
  it('drops only people marked as not listed', () => {
    expect(listedOnly([{ id: 1, listed: true }, { id: 2, listed: false }, { id: 3 }], true).map((p) => p.id)).toEqual([1, 3])
  })
  it('keeps everyone while hiding is switched off', () => {
    expect(listedOnly([{ id: 1, listed: true }, { id: 2, listed: false }], false).map((p) => p.id)).toEqual([1, 2])
  })
})

describe('who shows in Get a referral', () => {
  const full = { company: 'Acme', designation: 'Engineer', listed: true }
  it('hides people who have not visited for more than two weeks', () => {
    expect(isAway({ lastActiveDays: AWAY_AFTER_DAYS })).toBe(false)
    expect(isAway({ lastActiveDays: AWAY_AFTER_DAYS + 1 })).toBe(true)
    expect(isAway({ lastActiveDays: null })).toBe(false)
    expect(isAway({})).toBe(false)
  })
  it('hides people who leave requests unanswered, even when they visit', () => {
    expect(isAway({ lastActiveDays: 0, notAnswering: true })).toBe(true)
    expect(hiddenReason({ ...full, lastActiveDays: 0, notAnswering: true })).toBe('not_answering')
  })
  it('says why someone is hidden, profile first', () => {
    expect(hiddenReason({ ...full, lastActiveDays: 1 })).toBeNull()
    expect(hiddenReason({ listed: false, lastActiveDays: 100 })).toBe('incomplete')
    expect(hiddenReason({ company: 'Acme', designation: '', lastActiveDays: 1 })).toBe('incomplete')
    expect(hiddenReason({ ...full, lastActiveDays: 40 })).toBe('away')
  })
  it('keeps only complete, active, answering people', () => {
    const people = [
      { id: 1, ...full, lastActiveDays: 2 },
      { id: 2, listed: false, lastActiveDays: 2 },
      { id: 3, ...full, lastActiveDays: 30 },
      { id: 4, ...full, lastActiveDays: 1, notAnswering: true },
      { id: 5, ...full },
    ]
    expect(findable(people).map((p) => p.id)).toEqual([1, 5])
  })
})
