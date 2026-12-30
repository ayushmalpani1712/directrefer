import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderStartEmail, startStep, START_BATCH } from '../../api/_shared/startEmail.js'
import { cronAllowed, handleStartEmails } from '../../api/_shared/startEmailHandler.js'

describe('startStep', () => {
  const base = { asked: false, refers: false, hasResume: true, referrersOpen: 6 }
  it('picks the one next step', () => {
    expect(startStep(base)).toBe('ask')
    expect(startStep({ ...base, hasResume: false })).toBe('resume')
  })
  it('stays quiet for people who already asked, already refer, or when nobody is taking requests', () => {
    expect(startStep({ ...base, asked: true })).toBeNull()
    expect(startStep({ ...base, refers: true })).toBeNull()
    expect(startStep({ ...base, referrersOpen: 0 })).toBeNull()
  })
})

describe('renderStartEmail', () => {
  const siteUrl = 'https://www.directrefer.in'
  it('states the real number of people and up to three companies', () => {
    const mail = renderStartEmail({ step: 'ask', recipientName: 'Asha', referrersOpen: 6, companies: ['LTM', 'TCS', 'LTM', 'A&B', 'Fourth'], siteUrl })
    expect(mail.subject).toBe('6 people can refer you on DirectRefer')
    expect(mail.html).toContain('6 people are taking requests right now, at companies such as LTM, TCS and A&amp;B')
    expect(mail.html).not.toContain('Fourth')
    expect(mail.html).toContain(`${siteUrl}/app/professionals`)
    expect(mail.html).toContain('settings?tab=notifications')
  })
  it('reads correctly for one person and with no company names', () => {
    const mail = renderStartEmail({ step: 'ask', recipientName: '', referrersOpen: 1, companies: [], siteUrl })
    expect(mail.subject).toBe('1 person can refer you on DirectRefer')
    expect(mail.text).toContain('1 person is taking requests right now.')
  })
  it('asks for a resume when there is none', () => {
    const mail = renderStartEmail({ step: 'resume', recipientName: 'Asha', referrersOpen: 6, companies: [], siteUrl })
    expect(mail.subject).toBe('Add your resume to ask for a referral')
    expect(mail.html).toContain(`${siteUrl}/app/profile`)
  })
})

describe('cronAllowed', () => {
  it('needs the exact secret and refuses when none is set', () => {
    expect(cronAllowed('Bearer s3cret', 's3cret')).toBe(true)
    expect(cronAllowed('Bearer wrong!', 's3cret')).toBe(false)
    expect(cronAllowed('Bearer s3cret', '')).toBe(false)
    expect(cronAllowed(undefined, 's3cret')).toBe(false)
  })
})

describe('handleStartEmails', () => {
  const state = {}
  const fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ id: 'resend-1' }) }))
  const res = () => ({ status: 0, body: '', writeHead(s) { this.status = s }, end(b) { this.body = b ?? '' } })
  const member = (id, extra = {}) => ({ id, email: `${id}@gmail.com`, full_name: `Name ${id}`, role: 'job_seeker', status: 'active', is_demo: false, ...extra })
  const store = () => ({
    listNewMembers: async () => state.members,
    memberFacts: async () => ({ asked: new Set(state.asked), refers: new Set(state.refers), resume: new Set(state.resume) }),
    openReferrers: async () => ({ count: state.open, companies: ['LTM'] }),
    claimedKeys: async (keys) => new Set(keys.filter((k) => state.keys.has(k))),
    claimLog: async (row) => { if (state.keys.has(row.dedupe_key)) return null; state.keys.add(row.dedupe_key); state.logged.push({ ...row, id: `log-${state.logged.length + 1}` }); return `log-${state.logged.length}` },
    settleLog: async (id, patch) => { Object.assign(state.logged.find((r) => r.id === id), patch) },
    getEmailPrefs: async (id) => state.prefs[id] ?? [],
  })
  const run = async () => { const r = res(); await handleStartEmails({ res: r, store: store(), wait: async () => {} }); return { status: r.status, body: JSON.parse(r.body || '{}') } }
  beforeEach(() => {
    Object.assign(state, { members: [member('a'), member('b'), member('c'), member('d')], asked: ['b'], refers: [], resume: ['a', 'b', 'd'], open: 6, keys: new Set(), logged: [], prefs: {} })
    fetchMock.mockClear()
    vi.stubGlobal('fetch', fetchMock)
    process.env.RESEND_API_KEY = 'test-key'
    process.env.FROM_EMAIL = 'DirectRefer <hello@example.com>'
    delete process.env.EMAIL_TEST_RECIPIENT
  })

  it('emails each new member once with their own next step', async () => {
    const first = await run()
    expect(first.status).toBe(200)
    expect(first.body.data ?? first.body).toMatchObject({ sent: 3, skipped: 1 })
    const subjects = fetchMock.mock.calls.map((c) => JSON.parse(c[1].body)).map((m) => `${m.to[0]}|${m.subject}`)
    expect(subjects).toEqual(['a@gmail.com|6 people can refer you on DirectRefer', 'c@gmail.com|Add your resume to ask for a referral', 'd@gmail.com|6 people can refer you on DirectRefer'])
    await run()
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })
  it('skips test accounts, admins, inactive members and people who turned the emails off', async () => {
    state.members = [member('a', { email: 'a@directrefer.test' }), member('b', { role: 'admin' }), member('c', { status: 'suspended' }), member('d', { is_demo: true }), member('e')]
    state.asked = []; state.resume = ['e']
    state.prefs = { e: [{ type: 'getting_started', channel: 'email', enabled: false }] }
    const out = await run()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(out.body.data ?? out.body).toMatchObject({ sent: 0, optedOut: 1 })
    expect(state.logged[0].status).toBe('skipped_opt_out')
  })
  it('never sends more than the daily batch', async () => {
    state.members = Array.from({ length: START_BATCH + 10 }, (_, i) => member(`m${i}`))
    state.asked = []; state.resume = state.members.map((m) => m.id)
    await run()
    expect(fetchMock).toHaveBeenCalledTimes(START_BATCH)
  })
  it('refuses to run without the email settings', async () => {
    delete process.env.RESEND_API_KEY
    expect((await run()).status).toBe(503)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
