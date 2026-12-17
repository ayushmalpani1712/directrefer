import { describe, it, expect, vi } from 'vitest'

vi.mock('../../api/_shared/db.js', () => ({
  getServiceClient: () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }) },
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { id: 'u1', status: 'suspended' }, error: null }) }) }) }),
  }),
}))

import { authenticate } from '../../api/_shared/auth.js'

const req = { headers: { authorization: 'Bearer t' } }

describe('authenticate', () => {
  it('refuses a suspended account by default', async () => {
    expect((await authenticate(req)).status).toBe(403)
  })

  it('lets a suspended account through when the endpoint allows it', async () => {
    const r = await authenticate(req, { allowInactive: true })
    expect(r.error).toBeUndefined()
    expect(r.user.id).toBe('u1')
  })
})
