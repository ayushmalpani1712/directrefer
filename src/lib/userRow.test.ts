import { describe, it, expect } from 'vitest'
import { userRowPayloads } from './userRow'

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
