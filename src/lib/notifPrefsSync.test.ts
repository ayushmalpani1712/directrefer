import { describe, it, expect, vi, beforeEach } from 'vitest'

let rows: { type: string; channel: string; enabled: boolean }[] | null = []

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: async () => ({ data: rows, error: rows ? null : { message: 'denied' } }),
      }),
    }),
  },
}))

import { syncNotifPrefs } from './notifPrefsSync'
import { localNotifPref, setLocalNotifPref } from './notifPrefs'

beforeEach(() => { localStorage.clear(); rows = [] })

describe('syncNotifPrefs', () => {
  it('applies the stored in-app choices on this device', async () => {
    rows = [
      { type: 'message', channel: 'in_app', enabled: false },
      { type: 'referral_update', channel: 'in_app', enabled: false },
    ]
    await syncNotifPrefs('u1')
    expect(localNotifPref('new_messages')).toBe(false)
    expect(localNotifPref('referral_updates')).toBe(false)
  })
  it('ignores email choices', async () => {
    rows = [{ type: 'referral_update', channel: 'email', enabled: false }]
    await syncNotifPrefs('u1')
    expect(localNotifPref('referral_updates')).toBe(true)
  })
  it('keeps the device setting when the read fails', async () => {
    setLocalNotifPref('new_messages', false)
    rows = null
    await syncNotifPrefs('u1')
    expect(localNotifPref('new_messages')).toBe(false)
  })
})
