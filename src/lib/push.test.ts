import { describe, it, expect } from 'vitest'
import { urlBase64ToUint8Array, subscriptionRow, pushSupport } from './push'

describe('urlBase64ToUint8Array', () => {
  it('decodes url-safe base64 without padding', () => {
    expect(Array.from(urlBase64ToUint8Array('AQID_-8'))).toEqual([1, 2, 3, 255, 239])
  })
})

describe('subscriptionRow', () => {
  it('stores endpoint and keys for the signed-in user', () => {
    const json = { endpoint: 'https://push/x', keys: { p256dh: 'P', auth: 'A' } }
    expect(subscriptionRow(json, 'u1')).toEqual({ user_id: 'u1', endpoint: 'https://push/x', p256dh: 'P', auth: 'A' })
  })
  it('rejects a subscription without keys', () => {
    expect(subscriptionRow({ endpoint: 'https://push/x' }, 'u1')).toBeNull()
  })
})

describe('pushSupport', () => {
  const ok = { hasSW: true, hasPush: true, hasNotification: true, permission: 'default' as NotificationPermission, key: 'K', ios: false, standalone: false }
  it('is ready when the browser, permission and key allow it', () => {
    expect(pushSupport(ok)).toBe('ready')
  })
  it('explains each blocker', () => {
    expect(pushSupport({ ...ok, hasPush: false })).toBe('unsupported')
    expect(pushSupport({ ...ok, ios: true })).toBe('install-first')
    expect(pushSupport({ ...ok, ios: true, standalone: true })).toBe('ready')
    expect(pushSupport({ ...ok, permission: 'denied' })).toBe('blocked')
    expect(pushSupport({ ...ok, key: '' })).toBe('not-configured')
  })
})
