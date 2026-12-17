import { describe, it, expect } from 'vitest'
import { nextState, fromDb, toDb, dbFromStatuses, allowedActions, canTransition } from './referralFlow'

describe('nextState', () => {
  it('lets the professional review, accept, decline and submit in order', () => {
    expect(nextState('requested', 'review', 'professional')).toEqual({ status: 'under_review', pipelineStage: 'under_review', progress: 35 })
    expect(nextState('under_review', 'accept', 'professional')).toEqual({ status: 'accepted', pipelineStage: 'accepted', progress: 75 })
    expect(nextState('requested', 'accept', 'professional')).toEqual({ status: 'accepted', pipelineStage: 'accepted', progress: 75 })
    expect(nextState('requested', 'decline', 'professional')).toEqual({ status: 'declined', pipelineStage: 'closed', progress: 0 })
    expect(nextState('accepted', 'submit', 'professional')).toEqual({ status: 'referral_submitted', pipelineStage: 'referral_submitted', progress: 85 })
  })

  it('lets the requester withdraw, mark applied and close', () => {
    expect(nextState('requested', 'cancel', 'requester')).toEqual({ status: 'withdrawn', pipelineStage: 'closed', progress: 0 })
    expect(nextState('under_review', 'cancel', 'requester')).toEqual({ status: 'withdrawn', pipelineStage: 'closed', progress: 0 })
    expect(nextState('referral_submitted', 'mark_applied', 'requester')).toEqual({ status: 'application_submitted', pipelineStage: 'application_submitted', progress: 95 })
    expect(nextState('application_submitted', 'close', 'requester')).toEqual({ status: 'closed', pipelineStage: 'closed', progress: 100 })
  })

  it('refuses actions by the wrong party', () => {
    expect(nextState('requested', 'accept', 'requester')).toBeNull()
    expect(nextState('requested', 'cancel', 'professional')).toBeNull()
    expect(nextState('referral_submitted', 'mark_applied', 'professional')).toBeNull()
  })

  it('refuses out-of-order or late actions', () => {
    expect(nextState('accepted', 'cancel', 'requester')).toBeNull()
    expect(nextState('withdrawn', 'accept', 'professional')).toBeNull()
    expect(nextState('declined', 'accept', 'professional')).toBeNull()
    expect(nextState('requested', 'submit', 'professional')).toBeNull()
    expect(nextState('accepted', 'mark_applied', 'requester')).toBeNull()
  })
})

describe('allowedActions', () => {
  it('lists what each party can do now', () => {
    expect(allowedActions('requested', 'professional').sort()).toEqual(['accept', 'decline', 'review'])
    expect(allowedActions('under_review', 'requester')).toEqual(['cancel'])
    expect(allowedActions('closed', 'requester')).toEqual([])
  })
})

describe('database mapping', () => {
  it('reads the v1 database shape into UI statuses', () => {
    expect(fromDb('pending', 'requested')).toBe('requested')
    expect(fromDb('pending', 'under_review')).toBe('under_review')
    expect(fromDb('rejected', null)).toBe('declined')
    expect(fromDb('expired', 'closed')).toBe('withdrawn')
    expect(fromDb('expired', 'expired')).toBe('expired')
    expect(fromDb('application_submitted', 'closed')).toBe('closed')
    expect(fromDb('application_submitted', 'application_submitted')).toBe('application_submitted')
  })

  it('writes UI statuses as v1 database values', () => {
    expect(toDb('requested')).toBe('pending')
    expect(toDb('under_review')).toBe('pending')
    expect(toDb('declined')).toBe('rejected')
    expect(toDb('withdrawn')).toBe('expired')
    expect(toDb('expired')).toBe('expired')
    expect(toDb('closed')).toBe('application_submitted')
    expect(toDb('accepted')).toBe('accepted')
  })

  it('computes the database statuses a transition may start from', () => {
    expect(dbFromStatuses('accept').sort()).toEqual(['pending'])
    expect(dbFromStatuses('mark_applied')).toEqual(['referral_submitted'])
  })
})

describe('canTransition (single source for the history log)', () => {
  it('allows exactly the moves the referral flow allows', () => {
    expect(canTransition('requested', 'accepted')).toBe(true)
    expect(canTransition('requested', 'withdrawn')).toBe(true)
    expect(canTransition('under_review', 'declined')).toBe(true)
    expect(canTransition('application_submitted', 'closed')).toBe(true)
  })
  it('rejects moves the flow does not offer', () => {
    expect(canTransition('accepted', 'declined')).toBe(false)
    expect(canTransition('referral_submitted', 'closed')).toBe(false)
    expect(canTransition('closed', 'requested')).toBe(false)
  })
})

describe('expired requests', () => {
  it('allows no further actions on an expired request', () => {
    expect(allowedActions('expired', 'requester')).toEqual([])
    expect(allowedActions('expired', 'professional')).toEqual([])
  })
})
