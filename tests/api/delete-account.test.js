import { describe, it, expect, vi, beforeEach } from 'vitest'

const ME = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const OTHER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const state = {}

function storageFor(bucket) {
  return {
    list: async (prefix) => {
      if (state.listFails?.[bucket]) return { data: null, error: { message: 'list failed' } }
      const rest = (state.files[bucket] || []).filter((p) => p.startsWith(`${prefix}/`)).map((p) => p.slice(prefix.length + 1))
      const files = rest.filter((r) => !r.includes('/')).map((name) => ({ name, id: `${prefix}/${name}` }))
      const folders = [...new Set(rest.filter((r) => r.includes('/')).map((r) => r.split('/')[0]))].map((name) => ({ name, id: null }))
      return { data: [...folders, ...files], error: null }
    },
    remove: async (paths) => {
      if (state.removeFails?.[bucket] > 0) { state.removeFails[bucket] -= 1; return { error: { message: 'remove failed' } } }
      state.removed.push(...paths.map((p) => `${bucket}/${p}`))
      state.files[bucket] = (state.files[bucket] || []).filter((p) => !paths.includes(p))
      return { error: null }
    },
  }
}

vi.mock('../../api/_lib.js', () => ({
  handleCors: () => false,
  authenticate: async (req) => req.headers.authorization === 'Bearer good'
    ? { user: { id: ME }, profile: { id: ME } }
    : { error: 'Missing or invalid Authorization header', status: 401 },
  getUserClient: (token) => ({
    rpc: async (name) => { state.rpcCalls.push({ name, token }); return state.rpcResult },
  }),
  getServiceClient: () => ({
    storage: { from: (b) => storageFor(b) },
    from: (table) => ({ insert: async (row) => { state.logs.push({ table, row }); return { error: null } } }),
  }),
}))

const { default: handler } = await import('../../api/delete-account.js')

function call(auth = 'Bearer good', method = 'POST') {
  const res = { statusCode: 200, body: null }
  res.status = (c) => { res.statusCode = c; return res }
  res.json = (b) => { res.body = b; return res }
  res.setHeader = () => {}
  res.end = () => res
  return handler({ method, headers: { authorization: auth }, body: {} }, res).then(() => res)
}

beforeEach(() => {
  state.rpcCalls = []
  state.removed = []
  state.logs = []
  state.removeFails = {}
  state.listFails = {}
  state.rpcResult = { error: null }
  state.files = {
    resumes: [`${ME}/resume.pdf`, `chat/${ME}/1_a.pdf`, `${OTHER}/resume.pdf`, `chat/${OTHER}/2_b.pdf`],
    avatars: [`${ME}/avatar.png`],
    'id-cards': [`${ME}/id-card-1.png`],
    'video-interviews': [],
  }
})

describe('POST /api/delete-account', () => {
  it('refuses callers who are not signed in', async () => {
    const res = await call('')
    expect(res.statusCode).toBe(401)
    expect(state.rpcCalls).toHaveLength(0)
  })

  it('deletes the account as the signed-in user, then removes only their files', async () => {
    const res = await call()
    expect(res.statusCode).toBe(200)
    expect(state.rpcCalls).toEqual([{ name: 'delete_my_account', token: 'good' }])
    expect(state.removed.sort()).toEqual([
      `avatars/${ME}/avatar.png`,
      `id-cards/${ME}/id-card-1.png`,
      `resumes/${ME}/resume.pdf`,
      `resumes/chat/${ME}/1_a.pdf`,
    ])
    expect(state.files.resumes).toEqual([`${OTHER}/resume.pdf`, `chat/${OTHER}/2_b.pdf`])
  })

  it('removes video interview files, which are stored one folder down', async () => {
    state.files['video-interviews'] = [`${ME}/attempt-1/clip.webm`, `${ME}/general/intro.webm`, `${OTHER}/attempt-9/clip.webm`]
    const res = await call()
    expect(res.statusCode).toBe(200)
    expect(state.removed).toContain(`video-interviews/${ME}/attempt-1/clip.webm`)
    expect(state.removed).toContain(`video-interviews/${ME}/general/intro.webm`)
    expect(state.files['video-interviews']).toEqual([`${OTHER}/attempt-9/clip.webm`])
    expect(res.body.filesRemoved).toBe(6)
  })

  it('tries again when storage fails once, and reports the cleanup as complete', async () => {
    state.removeFails = { resumes: 1 }
    const res = await call()
    expect(res.statusCode).toBe(200)
    expect(res.body.cleanupComplete).toBe(true)
    expect(state.files.resumes).toEqual([`${OTHER}/resume.pdf`, `chat/${OTHER}/2_b.pdf`])
    expect(state.logs).toHaveLength(0)
  })

  it('says the cleanup is incomplete and records what is left when storage keeps failing', async () => {
    state.removeFails = { 'id-cards': 99 }
    const res = await call()
    expect(res.statusCode).toBe(200)
    expect(res.body.success).toBe(true)
    expect(res.body.cleanupComplete).toBe(false)
    expect(state.files['id-cards']).toEqual([`${ME}/id-card-1.png`])
    expect(state.files.avatars).toEqual([])
    expect(state.logs).toHaveLength(1)
    expect(state.logs[0].table).toBe('error_logs')
    expect(state.logs[0].row).toMatchObject({ severity: 'error', source: 'delete-account', detail: { leftovers: [{ bucket: 'id-cards', prefix: ME }] } })
    expect(state.logs[0].row.user_id).toBeUndefined()
  })

  it('treats a folder it could not read as not cleaned', async () => {
    state.listFails = { avatars: true }
    const res = await call()
    expect(res.body.cleanupComplete).toBe(false)
    expect(state.logs[0].row.detail.leftovers).toEqual([{ bucket: 'avatars', prefix: ME }])
  })

  it('reports a complete cleanup when everything was removed', async () => {
    const res = await call()
    expect(res.body.cleanupComplete).toBe(true)
    expect(state.logs).toHaveLength(0)
  })

  it('keeps every file when the account deletion fails', async () => {
    state.rpcResult = { error: { message: 'boom' } }
    const res = await call()
    expect(res.statusCode).toBe(500)
    expect(state.removed).toHaveLength(0)
  })
})
