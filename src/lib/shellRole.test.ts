import { describe, it, expect } from 'vitest'
import { shellRole } from './shellRole'

describe('shellRole', () => {
  it('uses the signed-in role, not the URL, for non-admins on shared routes', () => {
    expect(shellRole('individual', 'individual', '/app/help')).toBe('individual')
    expect(shellRole('recruiter', 'recruiter', '/recruiter/messages')).toBe('recruiter')
  })

  it('shows the admin shell on admin routes', () => {
    expect(shellRole('admin', 'individual', '/admin/users')).toBe('admin')
  })

  it('shows the viewed-as role for an admin outside admin routes', () => {
    expect(shellRole('admin', 'individual', '/app/dashboard')).toBe('individual')
    expect(shellRole('admin', 'admin', '/app/help')).toBe('admin')
  })
})
