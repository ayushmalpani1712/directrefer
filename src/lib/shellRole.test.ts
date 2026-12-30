import { describe, it, expect } from 'vitest'
import { effectiveRole, shellRole } from './shellRole'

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

describe('effectiveRole', () => {
  it('sends an admin who is viewing as a member to the member pages', () => {
    expect(effectiveRole('admin', 'individual')).toBe('individual')
    expect(effectiveRole('admin', 'admin')).toBe('admin')
  })
  it('never changes a normal member', () => {
    expect(effectiveRole('individual', 'admin')).toBe('individual')
    expect(effectiveRole('recruiter', 'individual')).toBe('recruiter')
  })
})
