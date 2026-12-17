import { describe, it, expect } from 'vitest'
import { statValue, responseLabel, replySpeed, replyPromise } from './proStats'

describe('statValue', () => {
  it('keeps real numbers, including zero, and returns null when there is no data', () => {
    expect(statValue(87)).toBe(87)
    expect(statValue('42.5')).toBe(42.5)
    expect(statValue(0)).toBe(0)
    expect(statValue(null)).toBeNull()
    expect(statValue(undefined)).toBeNull()
    expect(statValue('x')).toBeNull()
  })
})

describe('responseLabel', () => {
  it('shows a real percentage, or New when there is not enough history', () => {
    expect(responseLabel(83)).toBe('83%')
    expect(responseLabel(0)).toBe('0%')
    expect(responseLabel(null)).toBe('New')
  })
})

describe('replySpeed', () => {
  it('describes measured reply times and says nothing when unmeasured', () => {
    expect(replySpeed(3)).toBe('Typically replies same day')
    expect(replySpeed(14)).toBe('Typically replies within a day')
    expect(replySpeed(40)).toBe('Typically replies within 2 days')
    expect(replySpeed(90)).toBe('Typically replies within a week')
    expect(replySpeed(null)).toBeNull()
  })
})

describe('replyPromise', () => {
  it('only promises a reply time that was measured', () => {
    expect(replyPromise('Ravi', 5.4)).toBe('Ravi typically replies within about 5 hours.')
    expect(replyPromise('Ravi', 0.2)).toBe('Ravi typically replies within about 1 hour.')
    expect(replyPromise('Ravi', null)).toBe('Ravi will see your request in their inbox.')
  })
})
