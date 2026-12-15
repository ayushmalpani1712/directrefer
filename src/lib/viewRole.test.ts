import { describe, it, expect } from 'vitest'
import { pageRole } from './viewRole'

describe('pageRole', () => {
  it('uses the role in the address first', () => {
    expect(pageRole('/job-seeker/analytics', 'admin', 'recruiter')).toBe('student')
    expect(pageRole('/professional/analytics', 'admin', 'student')).toBe('professional')
  })
  it('uses the role an admin is viewing as on pages without a role in the address', () => {
    expect(pageRole('/analytics', 'admin', 'recruiter')).toBe('recruiter')
    expect(pageRole('/analytics', 'admin', 'student')).toBe('student')
  })
  it('uses the person’s own role otherwise', () => {
    expect(pageRole('/analytics', 'recruiter', 'student')).toBe('recruiter')
    expect(pageRole('/analytics', 'student', 'admin')).toBe('student')
  })
})
