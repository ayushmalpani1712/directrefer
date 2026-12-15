import { describe, it, expect } from 'vitest'
import { referralStatusUpdate, REFERRAL_STATUS_VALUES } from '../../api/_shared/referralStatus.js'
import { UpdateReferralStatusSchema } from '../../api/_shared/validation.js'

describe('referralStatusUpdate', () => {
  it('writes the same status, stage and progress the app writes', () => {
    expect(referralStatusUpdate('accepted', 'pending')).toEqual({ ok: true, update: { status: 'accepted', pipeline_stage: 'accepted', progress: 75 }, notificationType: 'referral_accepted' })
    expect(referralStatusUpdate('rejected', 'pending')).toEqual({ ok: true, update: { status: 'rejected', pipeline_stage: 'closed', progress: 0 }, notificationType: 'referral_declined' })
    expect(referralStatusUpdate('under_review', 'pending')).toEqual({ ok: true, update: { status: 'pending', pipeline_stage: 'under_review', progress: 35 }, notificationType: 'referral_under_review' })
    expect(referralStatusUpdate('referral_submitted', 'accepted')).toEqual({ ok: true, update: { status: 'referral_submitted', pipeline_stage: 'referral_submitted', progress: 85 }, notificationType: 'referral_submitted' })
  })
  it('refuses changes the referral flow does not allow', () => {
    expect(referralStatusUpdate('referral_submitted', 'pending').ok).toBe(false)
    expect(referralStatusUpdate('accepted', 'rejected').ok).toBe(false)
  })
})

describe('UpdateReferralStatusSchema', () => {
  it('only accepts statuses the database can store', () => {
    expect(REFERRAL_STATUS_VALUES).toEqual(['under_review', 'accepted', 'rejected', 'referral_submitted'])
    expect(UpdateReferralStatusSchema.safeParse({ status: 'accepted' }).success).toBe(true)
    expect(UpdateReferralStatusSchema.safeParse({ status: 'hired' }).success).toBe(false)
    expect(UpdateReferralStatusSchema.safeParse({ status: 'offered' }).success).toBe(false)
  })
})
