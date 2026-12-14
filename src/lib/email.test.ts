import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/supabase', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'tok' } } }) } },
}))

import { sendReferralEmail } from '@/lib/email'

describe('sendReferralEmail', () => {
  beforeEach(() => { vi.unstubAllGlobals() })

  it('sends only the template and referral id, with the user’s token', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ status: 200, ok: true })
    vi.stubGlobal('fetch', fetchMock)
    expect(await sendReferralEmail('referral_status', 'r1')).toBe('sent')
    expect(fetchMock).toHaveBeenCalledWith('/api/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok' },
      body: JSON.stringify({ template: 'referral_status', referral_id: 'r1' }),
    })
  })

  it('reports skipped when the recipient opted out or it was already sent', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 204, ok: true }))
    expect(await sendReferralEmail('referral_reminder', 'r1')).toBe('skipped')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 409, ok: false }))
    expect(await sendReferralEmail('referral_reminder', 'r1')).toBe('skipped')
  })

  it('reports failed on other errors and network failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 503, ok: false }))
    expect(await sendReferralEmail('referral_status', 'r1')).toBe('failed')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    expect(await sendReferralEmail('referral_status', 'r1')).toBe('failed')
  })
})
