import { beforeEach, describe, expect, it } from 'vitest'
import { clearReturnTo, isReturnPath, readReturnLabel, readReturnTo, rememberReturnTo, returnSearchTerm, takeReturnTo } from './returnTo'

describe('returnTo', () => {
  beforeEach(() => clearReturnTo())

  it('keeps a search on the find page', () => {
    rememberReturnTo('/app/professionals?q=Google', 1000)
    expect(readReturnTo(2000)).toBe('/app/professionals?q=Google')
    expect(returnSearchTerm('/app/professionals?q=Google')).toBe('Google')
  })

  it('keeps a request form link', () => {
    expect(isReturnPath('/app/request-referral/1993e9ad-934f-4a0e-b0f8-1bc9cbdd85ac')).toBe(true)
  })

  it('ignores other pages and outside links', () => {
    rememberReturnTo('/admin/users', 1000)
    rememberReturnTo('https://evil.example/app/professionals', 1000)
    rememberReturnTo('//evil.example', 1000)
    expect(readReturnTo(2000)).toBeNull()
  })

  it('forgets after a day, so a sign-up that waits for the email link still comes back', () => {
    rememberReturnTo('/app/professionals?q=TCS', 0)
    expect(readReturnTo(2 * 60 * 60 * 1000)).toBe('/app/professionals?q=TCS')
    expect(readReturnTo(24 * 60 * 60 * 1000 + 1)).toBeNull()
  })

  it('keeps the name of the person who was picked', () => {
    rememberReturnTo('/app/request-referral/1993e9ad-934f-4a0e-b0f8-1bc9cbdd85ac', 1000, ' Asha Rao ')
    expect(readReturnLabel(2000)).toBe('Asha Rao')
    rememberReturnTo('/app/professionals', 1000)
    expect(readReturnLabel(2000)).toBe('')
    clearReturnTo()
    expect(readReturnLabel(2000)).toBe('')
  })

  it('is used once', () => {
    rememberReturnTo('/app/professionals', 1000)
    expect(takeReturnTo(2000)).toBe('/app/professionals')
    expect(readReturnTo(2000)).toBeNull()
  })

  it('has no search term without a query', () => {
    expect(returnSearchTerm('/app/professionals')).toBe('')
    expect(returnSearchTerm(null)).toBe('')
  })
})
