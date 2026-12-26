import { describe, it, expect } from 'vitest'
import { signupMeta, userRowPayloads } from './userRow'

const base = { id: 'u1', email: 'a@b.com', app_metadata: { provider: 'google' }, user_metadata: { full_name: 'Google Name', picture: 'https://img/x.png' } }

describe('userRowPayloads', () => {
  it('never sends verification flags, name or role when refreshing an existing row', () => {
    const { update } = userRowPayloads(base, null)
    expect(Object.keys(update).sort()).toEqual(['email', 'last_login_at'])
    expect(update).not.toHaveProperty('verified')
  })

  it('marks the email verified only once the sign-in provider has confirmed it', () => {
    expect(userRowPayloads({ ...base, email_confirmed_at: '2026-12-01T00:00:00Z' }, null).update).toHaveProperty('email_verified', true)
    expect(userRowPayloads(base, null).update).not.toHaveProperty('email_verified')
  })

  it('fills name, role and photo only when creating the row', () => {
    const { insert } = userRowPayloads(base, 'professional')
    expect(insert).toMatchObject({ id: 'u1', email: 'a@b.com', full_name: 'Google Name', role: 'professional', avatar_url: 'https://img/x.png' })
    expect(insert).not.toHaveProperty('verified')
    expect(insert).not.toHaveProperty('email_verified')
  })

  it('never creates an admin, whatever the stored or requested role says', () => {
    expect(userRowPayloads({ ...base, user_metadata: { role: 'admin' } }, null).insert.role).toBe('job_seeker')
    expect(userRowPayloads(base, 'admin').insert.role).toBe('job_seeker')
    expect(userRowPayloads(base, 'recruiter').insert.role).toBe('recruiter')
  })

  it('falls back to the email name when there is no profile name', () => {
    expect(userRowPayloads({ ...base, user_metadata: {} }, null).insert.full_name).toBe('a')
  })
})

describe('signupMeta', () => {
  it('records that the terms box was ticked', () => {
    expect(signupMeta({ full_name: 'A', role: 'individual', acceptedTerms: true })).toEqual({ full_name: 'A', role: 'job_seeker', terms_accepted: true })
  })
  it('never creates a professional account from the sign-up form, because that needs opt-in and verification', () => {
    expect(signupMeta({ role: 'professional' })).toEqual({ role: 'job_seeker' })
    expect(signupMeta({ role: 'recruiter' })).toEqual({ role: 'recruiter' })
  })
  it('does not claim acceptance that was not given', () => {
    expect(signupMeta({ full_name: 'A', role: 'student' })).toEqual({ full_name: 'A', role: 'job_seeker' })
    expect(signupMeta(undefined)).toEqual({ role: 'job_seeker' })
  })
  it('falls back to job seeker for an unknown role', () => {
    expect(signupMeta({ role: 'admin' })).toEqual({ role: 'job_seeker' })
  })
})
