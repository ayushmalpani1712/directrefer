import { describe, it, expect } from 'vitest'
import { adminQueueCount } from '@/lib/admin/queue'

describe('adminQueueCount', () => {
  const queue = { verifications: 2, roleChanges: 1, reports: 4 }
  it('adds work verifications and role changes for approvals', () => {
    expect(adminQueueCount(queue, '/admin/approvals')).toBe(3)
  })
  it('uses open reports for moderation', () => {
    expect(adminQueueCount(queue, '/admin/moderation')).toBe(4)
  })
  it('gives zero for sections without a queue', () => {
    expect(adminQueueCount(queue, '/admin/users')).toBe(0)
  })
})
