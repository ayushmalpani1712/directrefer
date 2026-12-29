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
    expect(nextState('requested', 'cancel', 'requester')).toEqual({ status: 'withdrawn', pipelineStage: 'withdrawn', progress: 0 })
    expect(nextState('under_review', 'cancel', 'requester')).toEqual({ status: 'withdrawn', pipelineStage: 'withdrawn', progress: 0 })
    expect(nextState('referral_submitted', 'mark_applied', 'requester')).toEqual({ status: 'application_submitted', pipelineStage: 'application_submitted', progress: 95 })
    expect(nextState('application_submitted', 'close', 'requester')).toEqual({ status: 'closed', pipelineStage: 'closed', progress: 100 })
  })

  it('lets the requester report interviews and the result, and nobody else', () => {
    expect(nextState('application_submitted', 'interview', 'requester')).toEqual({ status: 'interviewing', pipelineStage: 'interviewing', progress: 97 })
    expect(nextState('interviewing', 'hired', 'requester')).toEqual({ status: 'hired', pipelineStage: 'hired', progress: 100 })
    expect(nextState('application_submitted', 'not_selected', 'requester')).toEqual({ status: 'not_selected', pipelineStage: 'not_selected', progress: 100 })
    expect(nextState('interviewing', 'hired', 'professional')).toBeNull()
    expect(nextState('referral_submitted', 'hired', 'requester')).toBeNull()
    expect(nextState('hired', 'not_selected', 'requester')).toBeNull()
    expect(nextState('hired', 'close', 'requester')).toBeNull()
  })

  it('keeps withdrawn and expired apart when reading the database', () => {
    expect(fromDb('expired', 'withdrawn')).toBe('withdrawn')
    expect(fromDb('expired', 'closed')).toBe('withdrawn')
    expect(fromDb('expired', 'expired')).toBe('expired')
    expect(fromDb('application_submitted', 'interviewing')).toBe('interviewing')
    expect(fromDb('application_submitted', 'hired')).toBe('hired')
    expect(fromDb('application_submitted', 'not_selected')).toBe('not_selected')
    expect(toDb('interviewing')).toBe('application_submitted')
    expect(toDb('hired')).toBe('application_submitted')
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
