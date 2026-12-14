import { describe, it, expect, beforeEach } from 'vitest'
import { shouldAskNps, markNpsSubmitted } from './nps'

describe('NPS gate', () => {
  beforeEach(() => localStorage.clear())

  it('asks a user who has not answered', () => {
    expect(shouldAskNps()).toBe(true)
  })

  it('never asks again after an answer', () => {
    markNpsSubmitted()
    expect(shouldAskNps()).toBe(false)
  })
})
