import { describe, it, expect } from 'vitest'
import { buildPushPayload, deliverPush, notificationFromBody, secretMatches } from '../../api/_shared/push.js'

describe('buildPushPayload', () => {
  it('uses the notification title and description and opens the notifications page', () => {
    const p = buildPushPayload({ id: 'n1', title: 'Referral accepted', description: 'Ravi accepted your request.', type: 'referral_update' })
    expect(p).toEqual({ title: 'Referral accepted', body: 'Ravi accepted your request.', url: '/notifications', tag: 'n1' })
  })
  it('trims long bodies', () => {
    expect(buildPushPayload({ id: 'n', title: 't', description: 'x'.repeat(300) }).body.length).toBe(180)
  })
})

describe('notificationFromBody', () => {
  it('accepts a database webhook INSERT on notifications', () => {
    expect(notificationFromBody({ type: 'INSERT', table: 'notifications', record: { id: 'n', user_id: 'u', title: 't' } })).toEqual({ id: 'n', user_id: 'u', title: 't' })
  })
  it('ignores other tables, other events and rows without a user', () => {
    expect(notificationFromBody({ type: 'UPDATE', table: 'notifications', record: { id: 'n', user_id: 'u' } })).toBeNull()
    expect(notificationFromBody({ type: 'INSERT', table: 'messages', record: { id: 'n', user_id: 'u' } })).toBeNull()
    expect(notificationFromBody({ type: 'INSERT', table: 'notifications', record: { id: 'n' } })).toBeNull()
  })
})

describe('deliverPush', () => {
  const subs = [
    { id: 'a', endpoint: 'https://push/a', p256dh: 'k', auth: 's' },
    { id: 'b', endpoint: 'https://push/b', p256dh: 'k', auth: 's' },
    { id: 'c', endpoint: 'https://push/c', p256dh: 'k', auth: 's' },
  ]
  it('sends to every device and marks gone ones (404/410) for removal', async () => {
    const send = async (sub) => {
      if (sub.endpoint.endsWith('/b')) throw Object.assign(new Error('gone'), { statusCode: 410 })
      if (sub.endpoint.endsWith('/c')) throw Object.assign(new Error('busy'), { statusCode: 500 })
    }
    expect(await deliverPush(subs, { title: 't' }, send)).toEqual({ sent: 1, failed: 1, expired: ['b'] })
  })
})

describe('secretMatches', () => {
  it('needs the exact bearer secret', () => {
    expect(secretMatches('Bearer s3cret-value', 's3cret-value')).toBe(true)
    expect(secretMatches('Bearer wrong', 's3cret-value')).toBe(false)
    expect(secretMatches(undefined, 's3cret-value')).toBe(false)
    expect(secretMatches('Bearer ', '')).toBe(false)
  })
})
