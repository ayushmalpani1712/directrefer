import { describe, it, expect, beforeEach } from 'vitest'
import { localNotifPref, setLocalNotifPref } from './notifPrefs'

describe('local notification preferences', () => {
  beforeEach(() => localStorage.clear())

  it('defaults to on', () => {
    expect(localNotifPref('notification_sound')).toBe(true)
    expect(localNotifPref('referral_updates')).toBe(true)
    expect(localNotifPref('new_messages')).toBe(true)
  })

  it('remembers a switch turned off and back on', () => {
    setLocalNotifPref('new_messages', false)
    expect(localNotifPref('new_messages')).toBe(false)
    expect(localNotifPref('referral_updates')).toBe(true)
    setLocalNotifPref('new_messages', true)
    expect(localNotifPref('new_messages')).toBe(true)
  })

  it('honours the old sound setting key', () => {
    localStorage.setItem('dr_notif_prefs_sound', 'false')
    expect(localNotifPref('notification_sound')).toBe(false)
  })

  it('survives a corrupted stored value', () => {
    localStorage.setItem('dr_notif_prefs', '{not json')
    expect(localNotifPref('referral_updates')).toBe(true)
  })
})
