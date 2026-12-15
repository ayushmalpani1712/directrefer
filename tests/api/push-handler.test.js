import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Readable } from 'node:stream'

const deleted = []
const sent = []
vi.mock('web-push', () => ({
  default: {
    setVapidDetails: () => {},
    sendNotification: async (sub) => {
      sent.push(sub.endpoint)
      if (sub.endpoint.endsWith('/gone')) throw Object.assign(new Error('gone'), { statusCode: 410 })
    },
  },
}))
vi.mock('../../api/_lib.js', async () => {
  const response = await import('../../api/_shared/response.js')
  return {
    ...response,
    getServiceClient: () => ({
      from: () => ({
        select: () => ({ eq: async () => ({ data: [{ id: 's1', endpoint: 'https://push/ok', p256dh: 'k', auth: 'a' }, { id: 's2', endpoint: 'https://push/gone', p256dh: 'k', auth: 'a' }], error: null }) }),
        delete: () => ({ in: async (_c, ids) => { deleted.push(...ids); return { error: null } } }),
      }),
    }),
  }
})

const { default: handler } = await import('../../api/push.js')

function call({ url = '/api/push/send', method = 'POST', auth, body }) {
  const req = Readable.from(body === undefined ? [] : [JSON.stringify(body)])
  Object.assign(req, { url, method, headers: auth ? { authorization: auth } : {} })
  return new Promise((resolve) => {
    const res = {
      statusCode: 200, headers: {},
      setHeader(k, v) { this.headers[k] = v },
      writeHead(c) { this.statusCode = c; return this },
      status(c) { this.statusCode = c; return this },
      json(b) { resolve({ status: this.statusCode, body: b }) },
      end(b) { resolve({ status: this.statusCode, body: b ? JSON.parse(b) : null }) },
    }
    handler(req, res)
  })
}

const webhook = { type: 'INSERT', table: 'notifications', record: { id: 'n1', user_id: 'u1', title: 'Hi' } }

describe('POST /api/push/send', () => {
  beforeEach(() => {
    deleted.length = 0
    sent.length = 0
    process.env.PUSH_WEBHOOK_SECRET = 'test-secret'
    process.env.VAPID_PUBLIC_KEY = 'pub'
    process.env.VAPID_PRIVATE_KEY = 'priv'
  })

  it('rejects calls without the webhook secret', async () => {
    expect((await call({ body: webhook })).status).toBe(401)
    expect((await call({ body: webhook, auth: 'Bearer nope' })).status).toBe(401)
    expect(sent).toHaveLength(0)
  })

  it('sends to each device and removes the expired one', async () => {
    const r = await call({ body: webhook, auth: 'Bearer test-secret' })
    expect(r.status).toBe(200)
    expect(sent.sort()).toEqual(['https://push/gone', 'https://push/ok'])
    expect(deleted).toEqual(['s2'])
  })

  it('says so when VAPID keys are missing', async () => {
    delete process.env.VAPID_PRIVATE_KEY
    expect((await call({ body: webhook, auth: 'Bearer test-secret' })).status).toBe(503)
  })

  it('also answers on the rewritten route', async () => {
    expect((await call({ url: '/api/push?route=send', body: webhook, auth: 'Bearer test-secret' })).status).toBe(200)
    expect((await call({ url: '/api/push', body: webhook, auth: 'Bearer test-secret' })).status).toBe(404)
  })
})
