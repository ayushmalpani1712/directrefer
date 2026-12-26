import { beforeEach, describe, expect, it } from 'vitest'
import { forgetCapabilities, readCapabilities, rememberCapabilities } from './capabilityMemory'

describe('capability memory', () => {
  beforeEach(() => window.localStorage.clear())

  it('returns what was remembered for the same person', () => {
    rememberCapabilities('u1', { approved: true, candidates: true, reviewed: false })
    expect(readCapabilities('u1')).toEqual({ approved: true, candidates: true, reviewed: false })
  })
  it('never hands one person the answer saved for another', () => {
    rememberCapabilities('u1', { approved: true, candidates: true, reviewed: true })
    expect(readCapabilities('u2')).toBeNull()
    expect(readCapabilities(undefined)).toBeNull()
  })
  it('treats damaged or missing data as unknown', () => {
    window.localStorage.setItem('dr_caps_v1', '{bad')
    expect(readCapabilities('u1')).toBeNull()
    rememberCapabilities('u1', { approved: true, candidates: true, reviewed: true })
    forgetCapabilities()
    expect(readCapabilities('u1')).toBeNull()
  })
})
