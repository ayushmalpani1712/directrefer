// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.hoisted(() => {
  process.env.SUPABASE_URL = 'https://example.supabase.co'
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key'
  process.env.SUPABASE_ANON_KEY = 'anon-key'
})

const auth = {
  admin: {
    generateLink: vi.fn(),
    updateUserById: vi.fn(),
    signOut: vi.fn(),
    listUsers: vi.fn(),
  },
  verifyOtp: vi.fn(),
}
const from = vi.fn()

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth, from }),
}))

const { default: forgotPassword } = await import('../../api/forgot-password.js')
const { default: resetPassword } = await import('../../api/reset-password.js')

function makeRes() {
  const out = { statusCode: 0, body: {} }
  const res = {
    setHeader: () => res,
    status(code) { out.statusCode = code; return res },
    json(body) { out.body = body; return res },
    end: () => res,
  }
  return { res, out }
}

let ipCounter = 0
function makeReq(body) {
  ipCounter += 1
  return { method: 'POST', headers: { 'x-forwarded-for': `10.0.0.${ipCounter}` }, body }
}

const fetchMock = vi.fn()
let rateRows = []
let rateId = 1
function rateTable() {
  const filters = {}
  const q = {
    select: () => q,
    eq: (c, v) => { filters[c] = v; return q },
    gte: (c, v) => { filters.since = v; return q },
    then: (resolve) => resolve({ count: rateRows.filter((r) => r.bucket === filters.bucket && r.key_hash === filters.key_hash).length, error: null }),
    insert: (row) => ({ select: () => ({ single: async () => { const saved = { id: rateId++, ...row }; rateRows.push(saved); return { data: { id: saved.id }, error: null } } }) }),
    delete: () => ({
      lt: async () => ({ error: null }),
      eq: async (c, v) => { rateRows = rateRows.filter((r) => r[c] !== v); return { error: null } },
    }),
  }
  return q
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('fetch', fetchMock)
  process.env.SUPABASE_URL = 'https://example.supabase.co'
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key'
  process.env.RESEND_API_KEY = 'resend-key'
  delete process.env.APP_URL
  process.env.RESET_MIN_RESPONSE_MS = '0'
  rateRows = []
  from.mockImplementation(rateTable)
})

describe('POST /api/forgot-password', () => {
  it('emails a reset link built from a Supabase recovery token', async () => {
    auth.admin.generateLink.mockResolvedValue({ data: { properties: { hashed_token: 'abc123' } }, error: null })
    fetchMock.mockResolvedValue({ ok: true, text: async () => '' })
    const { res, out } = makeRes()

    await forgotPassword(makeReq({ email: '  Person@Example.com ' }), res)

    expect(auth.admin.generateLink).toHaveBeenCalledWith({ type: 'recovery', email: 'person@example.com' })
    expect(auth.admin.listUsers).not.toHaveBeenCalled()
    expect(from.mock.calls.every(([t]) => t === 'api_rate_events')).toBe(true)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.resend.com/emails')
    const sent = JSON.parse(init.body)
    expect(sent.to).toEqual(['person@example.com'])
    expect(sent.html).toContain('https://www.directrefer.in/reset-password?token=abc123')
    expect(out.statusCode).toBe(200)
  })

  it('gives the same answer and sends nothing when the account does not exist', async () => {
    auth.admin.generateLink.mockResolvedValue({ data: null, error: { status: 404, message: 'User not found' } })
    const { res, out } = makeRes()

    await forgotPassword(makeReq({ email: 'nobody@example.com' }), res)

    expect(fetchMock).not.toHaveBeenCalled()
    expect(out.statusCode).toBe(200)
    expect(out.body.success).toBe(true)
  })

  const reqFrom = (ip, email = 'victim@example.com') => ({ method: 'POST', headers: { 'x-forwarded-for': ip }, body: { email } })
  const send = async (req) => { const { res, out } = makeRes(); await forgotPassword(req, res); return out.statusCode }
  const linksWork = () => {
    auth.admin.generateLink.mockResolvedValue({ data: { properties: { hashed_token: 'abc123' } }, error: null })
    fetchMock.mockResolvedValue({ ok: true, text: async () => '' })
  }

  it('stops one sender after 3 reset emails to the same address in an hour', async () => {
    linksWork()
    const codes = []
    for (let i = 0; i < 4; i++) codes.push(await send(reqFrom('203.0.113.7')))
    expect(codes).toEqual([200, 200, 200, 429])
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('still lets the owner ask for a reset after a stranger has used up their own tries', async () => {
    linksWork()
    for (let i = 0; i < 5; i++) await send(reqFrom('203.0.113.7'))
    expect(await send(reqFrom('198.51.100.20'))).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })

  it('sends at most 6 reset emails to one address in an hour, however many senders ask', async () => {
    linksWork()
    const codes = []
    for (let i = 1; i <= 8; i++) codes.push(await send(reqFrom(`198.51.100.${i}`)))
    expect(codes).toEqual([200, 200, 200, 200, 200, 200, 429, 429])
    expect(fetchMock).toHaveBeenCalledTimes(6)
  })

  it('does not count a sender who is over their own hourly limit against the address', async () => {
    linksWork()
    for (let i = 0; i < 10; i++) await send(reqFrom('203.0.113.7', `other${i}@example.com`))
    expect(await send(reqFrom('203.0.113.7'))).toBe(429)
    const emailRows = rateRows.filter((r) => r.bucket === 'forgot-email')
    expect(emailRows).toHaveLength(10)
  })

  it('rejects a malformed or oversized email without generating a link', async () => {
    for (const email of ['not-an-email', `${'a'.repeat(300)}@example.com`]) {
      const { res, out } = makeRes()
      await forgotPassword(makeReq({ email }), res)
      expect(out.statusCode).toBe(400)
    }
    expect(auth.admin.generateLink).not.toHaveBeenCalled()
  })

  it('rejects a missing email', async () => {
    const { res, out } = makeRes()
    await forgotPassword(makeReq({}), res)
    expect(out.statusCode).toBe(400)
  })
})

describe('POST /api/reset-password', () => {
  it('verifies the token, sets the new password and signs out other sessions', async () => {
    fetchMock.mockResolvedValue({ ok: true, text: async () => 'AAAAA:1' })
    auth.verifyOtp.mockResolvedValue({ data: { user: { id: 'user-1' }, session: { access_token: 'jwt' } }, error: null })
    auth.admin.updateUserById.mockResolvedValue({ error: null })
    auth.admin.signOut.mockResolvedValue({ error: null })
    const { res, out } = makeRes()

    await resetPassword(makeReq({ token: 'abc123', password: 'a-long-unique-passphrase' }), res)

    expect(auth.verifyOtp).toHaveBeenCalledWith({ type: 'recovery', token_hash: 'abc123' })
    expect(auth.admin.updateUserById).toHaveBeenCalledWith('user-1', { password: 'a-long-unique-passphrase' })
    expect(auth.admin.signOut).toHaveBeenCalledWith('jwt', 'global')
    expect(from).not.toHaveBeenCalled()
    expect(out.statusCode).toBe(200)
    expect(out.body.success).toBe(true)
  })

  it('refuses an invalid or expired token without changing any password', async () => {
    fetchMock.mockResolvedValue({ ok: true, text: async () => '' })
    auth.verifyOtp.mockResolvedValue({ data: { user: null, session: null }, error: { message: 'Token has expired or is invalid' } })
    const { res, out } = makeRes()

    await resetPassword(makeReq({ token: 'stale', password: 'a-long-unique-passphrase' }), res)

    expect(auth.admin.updateUserById).not.toHaveBeenCalled()
    expect(out.statusCode).toBe(400)
  })

  it('rejects a short password before touching the token', async () => {
    const { res, out } = makeRes()
    await resetPassword(makeReq({ token: 'abc123', password: 'short' }), res)
    expect(auth.verifyOtp).not.toHaveBeenCalled()
    expect(out.statusCode).toBe(400)
  })

  it('rejects a non-string password', async () => {
    const { res, out } = makeRes()
    await resetPassword(makeReq({ token: 'abc123', password: { length: 20 } }), res)
    expect(auth.verifyOtp).not.toHaveBeenCalled()
    expect(out.statusCode).toBe(400)
  })
})
