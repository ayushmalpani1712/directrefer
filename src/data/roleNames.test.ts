import { describe, it, expect } from 'vitest'
import { toDbRole, fromDbRole } from './constants'

describe('role names between the app and the database', () => {
  it('stores the app role student as job_seeker and reads it back', () => {
    expect(toDbRole('student')).toBe('job_seeker')
    expect(fromDbRole('job_seeker')).toBe('student')
  })
  it('passes every other role through unchanged', () => {
    for (const r of ['professional', 'recruiter', 'admin']) {
      expect(toDbRole(r)).toBe(r)
      expect(fromDbRole(r)).toBe(r)
    }
  })
})
