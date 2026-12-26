import { describe, it, expect } from 'vitest'
import { pageRole } from './viewRole'

describe('pageRole', () => {
  it('uses the role in the address first', () => {
    expect(pageRole('/app/analytics', 'admin', 'recruiter')).toBe('individual')
    expect(pageRole('/recruiter/analytics', 'admin', 'individual')).toBe('recruiter')
  })
  it('uses the role an admin is viewing as on pages without a role in the address', () => {
    expect(pageRole('/analytics', 'admin', 'recruiter')).toBe('recruiter')
    expect(pageRole('/analytics', 'admin', 'individual')).toBe('individual')
  })
  it('uses the person’s own role otherwise', () => {
    expect(pageRole('/analytics', 'recruiter', 'individual')).toBe('recruiter')
    expect(pageRole('/analytics', 'individual', 'admin')).toBe('individual')
  })
})
