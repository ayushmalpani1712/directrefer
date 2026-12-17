import { describe, it, expect, vi, beforeEach } from 'vitest'

const ME = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const state = {}

vi.mock('../../api/_lib.js', async () => {
  const response = await import('../../api/_shared/response.js')
  return {
    ...response,
    handleCors: () => false,
    authenticate: async (req) => req.headers.authorization === 'Bearer good'
      ? { user: { id: ME }, profile: { id: ME, full_name: 'Ravi' } }
      : { error: 'Missing or invalid Authorization header', status: 401 },
    getServiceClient: () => ({
      rpc: async (name, args) => {
        state.rpcCalls.push({ name, args })
        return state.rpcResult
      },
    }),
  }
})

const fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ id: 'r1' }), text: async () => '' }))
vi.stubGlobal('fetch', fetchMock)

const { default: handler } = await import('../../api/work-email-otp.js')

function call(body, auth = 'Bearer good', method = 'POST') {
  const res = { statusCode: 200, body: null, headers: {} }
  res.status = (c) => { res.statusCode = c; return res }
  res.json = (b) => { res.body = b; return res }
  res.setHeader = (k, v) => { res.headers[k] = v }
  res.end = () => res
  return handler({ method, headers: { authorization: auth }, body }, res).then(() => res)
}

beforeEach(() => {
  state.rpcCalls = []
  state.rpcResult = { data: { success: true, code: '123456', email: 'ravi@acme.com' }, error: null }
  fetchMock.mockClear()
  process.env.FROM_EMAIL = 'DirectRefer <noreply@directrefer.in>'
  process.env.RESEND_API_KEY = 'test-key'
  delete process.env.EMAIL_TEST_RECIPIENT
})

describe('POST /api/work-email-otp', () => {
  it('rejects callers who are not signed in', async () => {
    const res = await call({ email: 'ravi@acme.com' }, '')
    expect(res.statusCode).toBe(401)
    expect(state.rpcCalls).toHaveLength(0)
  })

  it('asks the database for a code for the signed-in user only', async () => {
    await call({ email: 'ravi@acme.com', p_user_id: 'someone-else' })
    expect(state.rpcCalls[0]).toEqual({ name: 'send_work_email_otp', args: { p_user_id: ME, p_email: 'ravi@acme.com' } })
  })

  it('emails the code and never returns it to the browser', async () => {
    const res = await call({ email: 'ravi@acme.com' })
    expect(res.statusCode).toBe(200)
    expect(JSON.stringify(res.body)).not.toContain('123456')
    expect(res.body.message).toBe('We sent a 6-digit code to ravi@acme.com')
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(sent.to).toEqual(['ravi@acme.com'])
    expect(sent.html).toContain('123456')
  })

  it('passes the database refusal through without sending email', async () => {
    state.rpcResult = { data: { success: false, message: 'Use your company email, not a personal one.' }, error: null }
    const res = await call({ email: 'ravi@gmail.com' })
    expect(res.statusCode).toBe(400)
    expect(res.body.error).toBe('Use your company email, not a personal one.')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('reports the feature as unavailable when the database call fails', async () => {
    state.rpcResult = { data: null, error: { message: 'column "type" does not exist' } }
    const res = await call({ email: 'ravi@acme.com' })
    expect(res.statusCode).toBe(503)
    expect(res.body.error).not.toContain('column')
  })

  it('rejects a missing or oversized email before touching the database', async () => {
    expect((await call({})).statusCode).toBe(400)
    expect((await call({ email: `${'a'.repeat(300)}@acme.com` })).statusCode).toBe(400)
    expect(state.rpcCalls).toHaveLength(0)
  })

  it('reports a failed send', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 422, json: async () => ({}), text: async () => '' })
    const res = await call({ email: 'ravi@acme.com' })
    expect(res.statusCode).toBe(502)
  })

  it('sends to the test inbox when one is configured', async () => {
    process.env.EMAIL_TEST_RECIPIENT = 'delivered@resend.dev'
    await call({ email: 'ravi@acme.com' })
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).to).toEqual(['delivered@resend.dev'])
  })
})
