import { describe, it, expect } from 'vitest'
import { shellRole } from './shellRole'

describe('shellRole', () => {
  it('uses the signed-in role, not the URL, for non-admins on shared routes', () => {
    expect(shellRole('student', 'student', '/professional/help')).toBe('student')
    expect(shellRole('professional', 'professional', '/job-seeker/settings')).toBe('professional')
    expect(shellRole('recruiter', 'recruiter', '/job-seeker/messages')).toBe('recruiter')
  })

  it('shows the admin shell on admin routes', () => {
    expect(shellRole('admin', 'student', '/admin/users')).toBe('admin')
  })

  it('shows the viewed-as role for an admin outside admin routes', () => {
    expect(shellRole('admin', 'professional', '/professional/dashboard')).toBe('professional')
    expect(shellRole('admin', 'admin', '/job-seeker/help')).toBe('admin')
  })
})
