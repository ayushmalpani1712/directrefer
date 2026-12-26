import { describe, it, expect } from 'vitest'
import { toDbRole, fromDbRole } from './constants'

describe('role names between the app and the database', () => {
  it('reads both personal database roles as one personal account', () => {
    expect(fromDbRole('job_seeker')).toBe('individual')
    expect(fromDbRole('professional')).toBe('individual')
  })
  it('stores a new personal account as job_seeker, so no stored role is rewritten', () => {
    expect(toDbRole('individual')).toBe('job_seeker')
  })
  it('passes recruiter and admin through unchanged', () => {
    for (const r of ['recruiter', 'admin']) {
      expect(toDbRole(r)).toBe(r)
      expect(fromDbRole(r)).toBe(r)
    }
  })
})
