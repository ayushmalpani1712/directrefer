import { describe, it, expect, vi, beforeEach } from 'vitest'

const inserts: Record<string, unknown>[] = []

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      insert: async (row: Record<string, unknown>) => {
        inserts.push(row)
        return { error: null }
      },
    }),
  },
}))

import { storeUTMParams, trackPageVisit, persistUTMEvent, getStoredUTMParams } from './analytics'
import { setCookieConsent } from './cookie-consent'

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); inserts.length = 0 })

describe('campaign and visit tracking waits for consent', () => {
  it('stores nothing before the visitor chooses', async () => {
    storeUTMParams({ source: 'linkedin' })
    trackPageVisit('/')
    await persistUTMEvent()
    expect(sessionStorage.length).toBe(0)
    expect(inserts).toEqual([])
  })
  it('stores nothing after Reject', async () => {
    setCookieConsent(false)
    storeUTMParams({ source: 'linkedin' })
    trackPageVisit('/')
    await persistUTMEvent()
    expect(sessionStorage.length).toBe(0)
    expect(inserts).toEqual([])
  })
  it('tracks after Accept', async () => {
    setCookieConsent(true)
    storeUTMParams({ source: 'linkedin' })
    trackPageVisit('/')
    await persistUTMEvent('u1')
    expect(getStoredUTMParams()).toEqual({ source: 'linkedin' })
    expect(JSON.parse(sessionStorage.getItem('page_visits') || '[]')).toHaveLength(1)
    expect(inserts).toHaveLength(1)
    expect(inserts[0].utm_source).toBe('linkedin')
    expect(inserts[0].user_id).toBe('u1')
  })
  it('sends nothing for a visitor who is not signed in, even after Accept', async () => {
    setCookieConsent(true)
    storeUTMParams({ source: 'linkedin' })
    await persistUTMEvent()
    await persistUTMEvent(null)
    expect(inserts).toEqual([])
  })
})
