import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Readable } from 'node:stream'

const REF = '11111111-1111-4111-8111-111111111111'
const PRO = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const SEEKER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const STRANGER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'

const state = {}
function reset() {
  Object.assign(state, {
    caller: PRO,
    referral: { id: REF, requester_id: SEEKER, professional_id: PRO, status: 'accepted', pipeline_stage: 'accepted', job_title: 'SDE', created_at: '2026-12-01T00:00:00Z' },
    users: {
      [SEEKER]: { id: SEEKER, email: 'seeker@example.com', full_name: 'Asha' },
      [PRO]: { id: PRO, email: 'pro@example.com', full_name: 'Ravi' },
    },
    prefs: [],
    recentBySender: 0,
    logged: [],
    existingKeys: new Set(),
    logMissing: false,
  })
}

vi.mock('../../api/_lib.js', async () => {
  const response = await import('../../api/_shared/response.js')
  return {
    ...response,
    handleCors: () => false,
    authenticate: async (req) => req.headers.authorization === 'Bearer good'
      ? { user: { id: state.caller }, profile: { id: state.caller } }
      : { error: 'Missing or invalid Authorization header', status: 401 },
  }
})

vi.mock('../../api/_shared/emailStore.js', () => ({
  createEmailStore: () => ({
    getReferral: async (id) => (id === REF ? state.referral : null),
    getUser: async (id) => state.users[id] ?? null,
    getEmailPrefs: async () => state.prefs,
    countRecentBySender: async () => { if (state.logMissing) throw new Error('relation "email_log" does not exist'); return state.recentBySender },
    claimLog: async (row) => {
      if (state.existingKeys.has(row.dedupe_key)) return null
      state.existingKeys.add(row.dedupe_key)
      const entry = { ...row, id: `log-${state.logged.length + 1}` }
      state.logged.push(entry)
      return entry.id
    },
    settleLog: async (id, patch) => {
      const entry = state.logged.find((r) => r.id === id)
      Object.assign(entry, patch)
      if (patch.status === 'failed') state.existingKeys.delete(entry.dedupe_key)
    },
  }),
}))

const fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ id: 'resend-1' }), text: async () => '' }))
vi.stubGlobal('fetch', fetchMock)

const { default: handler } = await import('../../api/send-email.js')

function call(body, auth = 'Bearer good') {
  const req = Readable.from([JSON.stringify(body)])
  Object.assign(req, { url: '/api/send-email', method: 'POST', headers: auth ? { authorization: auth } : {} })
  return new Promise((resolve) => {
    const res = {
      statusCode: 200,
      setHeader() {},
      writeHead(c) { this.statusCode = c; return this },
      end(b) { resolve({ status: this.statusCode, body: b ? JSON.parse(b) : null }) },
    }
    handler(req, res)
  })
}

describe('POST /api/send-email', () => {
  beforeEach(() => {
    reset()
    fetchMock.mockClear()
    process.env.RESEND_API_KEY = 're_test'
    process.env.FROM_EMAIL = 'DirectRefer <noreply@example.com>'
    delete process.env.EMAIL_TEST_RECIPIENT
  })

  it('returns 401 without a signed-in user', async () => {
    expect((await call({ template: 'referral_status', referral_id: REF }, null)).status).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('returns 403 when the caller is not part of the referral', async () => {
    state.caller = STRANGER
    expect((await call({ template: 'referral_status', referral_id: REF })).status).toBe(403)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('returns 403 when the requester tries to send a status email', async () => {
    state.caller = SEEKER
    expect((await call({ template: 'referral_status', referral_id: REF })).status).toBe(403)
  })

  it('returns 204 and sends nothing when the recipient opted out', async () => {
    state.prefs = [{ type: 'referral_update', channel: 'email', enabled: false }]
    expect((await call({ template: 'referral_status', referral_id: REF })).status).toBe(204)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('treats "Email notifications off" as opted out of everything', async () => {
    state.prefs = [{ type: 'all_email', channel: 'email', enabled: false }]
    expect((await call({ template: 'referral_status', referral_id: REF })).status).toBe(204)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('sends to the address the server looked up, never one from the client', async () => {
    const r = await call({ template: 'referral_status', referral_id: REF, to: 'attacker@example.com' })
    expect(r.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(sent.to).toEqual(['seeker@example.com'])
    expect(sent.subject).toMatch(/accepted/i)
    expect(state.logged.at(-1)).toMatchObject({ status: 'sent', recipient_id: SEEKER, template: 'referral_status' })
  })

  it('routes every email to the test inbox when EMAIL_TEST_RECIPIENT is set', async () => {
    process.env.EMAIL_TEST_RECIPIENT = 'delivered@resend.dev'
    await call({ template: 'referral_status', referral_id: REF })
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).to).toEqual(['delivered@resend.dev'])
  })

  it('sends a reminder to the professional once, and only after 3 days', async () => {
    state.caller = SEEKER
    state.referral = { ...state.referral, status: 'pending', pipeline_stage: null, created_at: new Date(Date.now() - 4 * 86_400_000).toISOString() }
    expect((await call({ template: 'referral_reminder', referral_id: REF })).status).toBe(200)
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).to).toEqual(['pro@example.com'])
    state.existingKeys.add(state.logged.at(-1).dedupe_key)
    expect((await call({ template: 'referral_reminder', referral_id: REF })).status).toBe(409)
    state.referral = { ...state.referral, created_at: new Date().toISOString() }
    state.existingKeys.clear()
    expect((await call({ template: 'referral_reminder', referral_id: REF })).status).toBe(409)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('emails the professional once when a job seeker sends a new request', async () => {
    state.caller = SEEKER
    state.referral = { ...state.referral, status: 'pending', pipeline_stage: 'requested', created_at: new Date().toISOString() }
    const r = await call({ template: 'referral_request', referral_id: REF })
    expect(r.status).toBe(200)
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(sent.to).toEqual(['pro@example.com'])
    expect(sent.subject).toBe('Asha asked you for a referral')
    expect(sent.text).toContain('SDE')
    expect(sent.text).toContain('/professional/referrals')
    expect(state.logged.at(-1)).toMatchObject({ status: 'sent', recipient_id: PRO, template: 'referral_request', dedupe_key: `request:${REF}` })
    expect((await call({ template: 'referral_request', referral_id: REF })).status).toBe(409)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('only the requester can send the new request email, and only while it waits', async () => {
    state.referral = { ...state.referral, status: 'pending', pipeline_stage: 'requested' }
    state.caller = PRO
    expect((await call({ template: 'referral_request', referral_id: REF })).status).toBe(403)
    state.caller = SEEKER
    state.referral = { ...state.referral, status: 'accepted', pipeline_stage: 'accepted' }
    expect((await call({ template: 'referral_request', referral_id: REF })).status).toBe(409)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('lets professionals turn off new request emails with the referral update setting', async () => {
    state.caller = SEEKER
    state.referral = { ...state.referral, status: 'pending', pipeline_stage: 'requested' }
    state.prefs = [{ type: 'referral_update', channel: 'email', enabled: false }]
    expect((await call({ template: 'referral_request', referral_id: REF })).status).toBe(204)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rate-limits a sender through the email log', async () => {
    state.recentBySender = 20
    expect((await call({ template: 'referral_status', referral_id: REF })).status).toBe(429)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects unknown templates', async () => {
    expect((await call({ template: 'anything', referral_id: REF })).status).toBe(400)
  })

  it('refuses to send when the email log is unavailable', async () => {
    state.logMissing = true
    expect((await call({ template: 'referral_status', referral_id: REF })).status).toBe(503)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('sends one email when two requests for the same event arrive together', async () => {
    let release
    fetchMock.mockImplementationOnce(() => new Promise((resolve) => { release = () => resolve({ ok: true, status: 200, json: async () => ({ id: 'r1' }), text: async () => '' }) }))
    const first = call({ template: 'referral_status', referral_id: REF })
    await new Promise((r) => setTimeout(r, 20))
    const second = await call({ template: 'referral_status', referral_id: REF })
    release()
    expect((await first).status).toBe(200)
    expect(second.status).toBe(409)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('lets the email be retried after the provider rejects it', async () => {
    fetchMock.mockImplementationOnce(async () => ({ ok: false, status: 500, json: async () => ({}), text: async () => '' }))
    expect((await call({ template: 'referral_status', referral_id: REF })).status).toBe(502)
    expect((await call({ template: 'referral_status', referral_id: REF })).status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('reports the provider reason with email addresses masked', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    fetchMock.mockImplementationOnce(async () => ({
      ok: false,
      status: 403,
      json: async () => ({ name: 'validation_error', message: 'You can only send testing emails to your own email address (owner@example.com).' }),
      text: async () => '',
    }))
    const r = await call({ template: 'referral_status', referral_id: REF })
    expect(r.status).toBe(502)
    expect(r.body.error).toBe('Email provider rejected the message: 403 validation_error: You can only send testing emails to your own email address (<email>).')
    const logged = spy.mock.calls.map((c) => c.join(' ')).join('\n')
    expect(logged).toContain('validation_error')
    expect(logged).not.toContain('owner@example.com')
    spy.mockRestore()
  })

  it('releases the claim when email is not configured', async () => {
    delete process.env.RESEND_API_KEY
    expect((await call({ template: 'referral_status', referral_id: REF })).status).toBe(503)
    process.env.RESEND_API_KEY = 're_test'
    expect((await call({ template: 'referral_status', referral_id: REF })).status).toBe(200)
  })

  it('keeps test-inbox sends from blocking the real email later', async () => {
    process.env.EMAIL_TEST_RECIPIENT = 'delivered@resend.dev'
    expect((await call({ template: 'referral_status', referral_id: REF })).status).toBe(200)
    delete process.env.EMAIL_TEST_RECIPIENT
    expect((await call({ template: 'referral_status', referral_id: REF })).status).toBe(200)
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).to).toEqual(['seeker@example.com'])
  })
})
