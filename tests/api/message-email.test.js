import { describe, it, expect, vi, beforeEach } from 'vitest'
import { decideMessageEmail, renderMessageEmail, RECIPIENT_LIMIT_PER_DAY } from '../../api/_shared/messageEmail.js'
import { handleMessageEmail } from '../../api/_shared/messageEmailHandler.js'

const CONV = '11111111-1111-4111-8111-111111111111'
const ASHA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const SID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const STRANGER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const conversation = { id: CONV, user_a_id: ASHA, user_b_id: SID, deleted_at: null }
const base = { conversation, callerId: ASHA, firstUnreadId: 'm1', recipientWroteRecently: false, recentToRecipient: 0 }

describe('decideMessageEmail', () => {
  it('emails the other person about the first unread message', () => {
    const d = decideMessageEmail(base)
    expect(d).toMatchObject({ ok: true, recipientId: SID, kind: 'new_message' })
    expect(d.dedupeKey).toBe(`message:${CONV}:${SID}:m1`)
  })
  it('keeps the same key while that message stays unread, so only one email goes out', () => {
    expect(decideMessageEmail(base).dedupeKey).toBe(decideMessageEmail({ ...base }).dedupeKey)
    expect(decideMessageEmail({ ...base, firstUnreadId: 'm9' }).dedupeKey).not.toBe(decideMessageEmail(base).dedupeKey)
  })
  it('refuses people outside the chat, deleted chats, read chats, live chats and a full day', () => {
    expect(decideMessageEmail({ ...base, callerId: STRANGER })).toMatchObject({ ok: false, status: 403 })
    expect(decideMessageEmail({ ...base, conversation: null })).toMatchObject({ ok: false, status: 404 })
    expect(decideMessageEmail({ ...base, conversation: { ...conversation, deleted_at: '2026-12-01' } })).toMatchObject({ ok: false, status: 404 })
    expect(decideMessageEmail({ ...base, firstUnreadId: null })).toMatchObject({ ok: false, status: 409 })
    expect(decideMessageEmail({ ...base, recipientWroteRecently: true })).toMatchObject({ ok: false, status: 409 })
    expect(decideMessageEmail({ ...base, recentToRecipient: RECIPIENT_LIMIT_PER_DAY })).toMatchObject({ ok: false, status: 409 })
  })
})

describe('renderMessageEmail', () => {
  it('names the sender, links to the chat and never includes message text', () => {
    const mail = renderMessageEmail({ recipientName: 'Sid', otherName: 'Asha <b>', conversationId: CONV, siteUrl: 'https://www.directrefer.in' })
    expect(mail.subject).toBe('Asha <b> sent you a message on DirectRefer')
    expect(mail.html).toContain('Asha &lt;b&gt;')
    expect(mail.html).not.toContain('Asha <b>')
    expect(mail.html).toContain(`https://www.directrefer.in/messages?conversation=${CONV}`)
    expect(mail.html).toContain('settings?tab=notifications')
    expect(mail.html).toContain('someone messaged you')
  })
})

describe('handleMessageEmail', () => {
  const state = {}
  const fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ id: 'resend-1' }) }))
  const res = () => ({ status: 0, body: '', writeHead(s) { this.status = s }, end(b) { this.body = b ?? '' } })
  const store = () => ({
    getConversation: async (id) => (id === CONV ? conversation : null),
    firstUnreadFrom: async () => state.firstUnread,
    wroteSince: async () => state.live,
    countRecentToRecipient: async () => state.toRecipient,
    countRecentBySender: async () => state.bySender,
    getEmailPrefs: async () => state.prefs,
    getUser: async (id) => ({ [ASHA]: { id: ASHA, email: 'asha@example.com', full_name: 'Asha Rao' }, [SID]: { id: SID, email: 'sid@example.com', full_name: 'Sid Jain' } })[id] ?? null,
    claimLog: async (row) => { if (state.keys.has(row.dedupe_key)) return null; state.keys.add(row.dedupe_key); state.logged.push({ ...row, id: `log-${state.logged.length + 1}` }); return `log-${state.logged.length}` },
    settleLog: async (id, patch) => { Object.assign(state.logged.find((r) => r.id === id), patch) },
  })
  beforeEach(() => {
    Object.assign(state, { firstUnread: 'm1', live: false, toRecipient: 0, bySender: 0, prefs: [], keys: new Set(), logged: [] })
    fetchMock.mockClear()
    vi.stubGlobal('fetch', fetchMock)
    process.env.RESEND_API_KEY = 'test-key'
    process.env.FROM_EMAIL = 'DirectRefer <hello@example.com>'
    delete process.env.EMAIL_TEST_RECIPIENT
  })

  it('sends one email to the other person', async () => {
    const r = res()
    await handleMessageEmail({ res: r, store: store(), callerId: ASHA, conversationId: CONV })
    expect(r.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(sent.to).toEqual(['sid@example.com'])
    expect(sent.subject).toBe('Asha Rao sent you a message on DirectRefer')
    expect(state.logged[0]).toMatchObject({ template: 'new_message', recipient_id: SID, sender_id: ASHA, status: 'sent' })
  })
  it('does not send a second email for the same unread message', async () => {
    const s = store()
    await handleMessageEmail({ res: res(), store: s, callerId: ASHA, conversationId: CONV })
    const r = res()
    await handleMessageEmail({ res: r, store: s, callerId: ASHA, conversationId: CONV })
    expect(r.status).toBe(409)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
  it('respects the switch in Settings', async () => {
    state.prefs = [{ type: 'new_message', channel: 'email', enabled: false }]
    const r = res()
    await handleMessageEmail({ res: r, store: store(), callerId: ASHA, conversationId: CONV })
    expect(r.status).toBe(204)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(state.logged[0].status).toBe('skipped_opt_out')
  })
  it('sends nothing for strangers, bad ids, live chats or a busy sender', async () => {
    for (const [patch, args, status] of [
      [{}, { callerId: STRANGER }, 403],
      [{}, { conversationId: 'nope' }, 400],
      [{ live: true }, {}, 409],
      [{ bySender: 20 }, {}, 429],
    ]) {
      Object.assign(state, patch)
      const r = res()
      await handleMessageEmail({ res: r, store: store(), callerId: ASHA, conversationId: CONV, ...args })
      expect(r.status).toBe(status)
      Object.assign(state, { live: false, bySender: 0 })
    }
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
