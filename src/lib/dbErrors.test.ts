import { describe, it, expect } from 'vitest'
import { friendlyDbMessage } from './dbErrors'

describe('friendlyDbMessage', () => {
  it('passes through the plain-English refusals the database raises', () => {
    expect(friendlyDbMessage({ code: 'P0001', message: 'This professional has no referral slots left this month' })).toBe('This professional has no referral slots left this month')
    expect(friendlyDbMessage({ code: 'P0001', message: 'You are doing that too often. Please try again in 12 minutes.' })).toBe('You are doing that too often. Please try again in 12 minutes.')
    expect(friendlyDbMessage({ code: 'P0001', message: 'You already have an open request with this professional for this role' })).toBe('You already have an open request with this professional for this role')
  })

  it('passes through the paused-feature refusals', () => {
    for (const message of [
      'New referral requests are paused for now. Your existing requests are unaffected.',
      'Posting new jobs is paused for now. Your existing jobs stay live.',
      'Messaging is paused for now. You can still read your conversations.',
      'DirectRefer is under maintenance. Please try again shortly.',
    ]) {
      expect(friendlyDbMessage({ code: 'P0001', message })).toBe(message)
    }
  })

  it('explains a duplicate-key conflict in plain words', () => {
    expect(friendlyDbMessage({ code: '23505', message: 'duplicate key value violates unique constraint "x"' })).toBe('You already have an open request with this professional for this role')
  })

  it('hides technical or unknown messages', () => {
    expect(friendlyDbMessage({ code: 'P0001', message: 'This referral cannot move from pending to closed' })).toBeNull()
    expect(friendlyDbMessage({ code: '42703', message: 'column "x" does not exist' })).toBeNull()
    expect(friendlyDbMessage({ message: 'Failed to fetch' })).toBeNull()
    expect(friendlyDbMessage(null)).toBeNull()
  })
})
