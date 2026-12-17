// @vitest-environment node
import { describe, it, expect, vi } from 'vitest'

vi.hoisted(() => {
  process.env.SUPABASE_URL = 'https://example.supabase.co'
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key'
  process.env.SUPABASE_ANON_KEY = 'anon-key'
})

const { parseStorageRef, canReadFile } = await import('../../api/file-url.js')

const OWNER = '11111111-1111-4111-8111-111111111111'
const PRO = '22222222-2222-4222-8222-222222222222'
const STRANGER = '33333333-3333-4333-8333-333333333333'

function fakeDb(rows) {
  return {
    from(table) {
      const filters = []
      const builder = {
        select: () => builder,
        eq: (col, val) => { filters.push(['eq', col, val]); return builder },
        is: () => builder,
        in: (col, vals) => { filters.push(['in', col, vals]); return builder },
        or: (expr) => { filters.push(['or', expr]); return builder },
        ilike: (col, val) => { filters.push(['ilike', col, val]); return builder },
        limit: () => Promise.resolve({ data: (rows[table] || []).filter((r) => matches(r, filters)) }),
      }
      return builder
    },
  }
}

function matches(row, filters) {
  return filters.every(([op, col, val]) => {
    if (op === 'eq') return col.includes('.') ? true : row[col] === val
    if (op === 'in') return val.includes(row[col])
    if (op === 'ilike') return String(row[col]).includes(val.replace(/%/g, '').replace(/\\/g, ''))
    if (op === 'or') {
      return col.split(/,(?![^()]*\))/).some((clause) => {
        const conds = clause.replace(/^and\(|\)$/g, '').split(',')
        return conds.every((c) => { const [k, , v] = c.split('.'); return row[k] === v })
      })
    }
    return true
  })
}

describe('parseStorageRef', () => {
  it('reads every stored link format', () => {
    const base = 'https://x.supabase.co/storage/v1/object/'
    expect(parseStorageRef(`${base}resumes/${OWNER}/cv.pdf`)).toEqual({ bucket: 'resumes', path: `${OWNER}/cv.pdf` })
    expect(parseStorageRef(`${base}public/resumes/${OWNER}/cv.pdf`)).toEqual({ bucket: 'resumes', path: `${OWNER}/cv.pdf` })
    expect(parseStorageRef(`${base}sign/resumes/${OWNER}/cv.pdf?token=abc`)).toEqual({ bucket: 'resumes', path: `${OWNER}/cv.pdf` })
    expect(parseStorageRef(`${base}resumes/${OWNER}/My%20CV.pdf`)).toEqual({ bucket: 'resumes', path: `${OWNER}/My CV.pdf` })
  })

  it('refuses other buckets, path tricks and junk', () => {
    const base = 'https://x.supabase.co/storage/v1/object/'
    expect(parseStorageRef(`${base}avatars/${OWNER}/a.png`)).toBeNull()
    expect(parseStorageRef(`${base}resumes/${OWNER}/../${STRANGER}/cv.pdf`)).toBeNull()
    expect(parseStorageRef(`${base}resumes/${OWNER}/%2e%2e/x.pdf`)).toBeNull()
    expect(parseStorageRef(42)).toBeNull()
    expect(parseStorageRef('https://evil.example/whatever')).toBeNull()
  })
})

describe('canReadFile', () => {
  const resume = { bucket: 'resumes', path: `${OWNER}/cv.pdf` }

  it('lets the owner read their own file', async () => {
    expect(await canReadFile(fakeDb({}), { id: OWNER, role: 'student' }, resume)).toBe(true)
  })

  it('lets an admin read any file', async () => {
    expect(await canReadFile(fakeDb({}), { id: STRANGER, role: 'admin' }, resume)).toBe(true)
  })

  it('lets the professional who received a referral request read the requester resume', async () => {
    const db = fakeDb({ referrals: [{ id: 'r1', requester_id: OWNER, professional_id: PRO }] })
    expect(await canReadFile(db, { id: PRO, role: 'professional' }, resume)).toBe(true)
  })

  it('does not open a resume just because the two people have a chat', async () => {
    const db = fakeDb({ conversations: [{ id: 'c1', user_a_id: OWNER, user_b_id: PRO }] })
    expect(await canReadFile(db, { id: PRO, role: 'professional' }, resume)).toBe(false)
  })

  it('refuses a stranger with no referral, application or conversation', async () => {
    const db = fakeDb({
      referrals: [{ id: 'r1', requester_id: OWNER, professional_id: PRO }],
      conversations: [{ id: 'c1', user_a_id: OWNER, user_b_id: PRO }],
    })
    expect(await canReadFile(db, { id: STRANGER, role: 'professional' }, resume)).toBe(false)
  })

  it('refuses paths that do not start with a user id', async () => {
    expect(await canReadFile(fakeDb({}), { id: OWNER, role: 'student' }, { bucket: 'resumes', path: 'misc/cv.pdf' })).toBe(false)
  })

  it('lets people in the chat where the owner sent a file read it, and refuses others', async () => {
    const file = { bucket: 'resumes', path: `chat/${OWNER}/123_abc.pdf` }
    const db = fakeDb({
      messages: [{ conversation_id: 'c1', sender_id: OWNER, kind: 'file', content: JSON.stringify({ url: `https://x.supabase.co/storage/v1/object/resumes/chat/${OWNER}/123_abc.pdf` }) }],
      conversations: [{ id: 'c1', user_a_id: OWNER, user_b_id: PRO }, { id: 'c2', user_a_id: OWNER, user_b_id: STRANGER }],
    })
    expect(await canReadFile(db, { id: PRO, role: 'professional' }, file)).toBe(true)
    expect(await canReadFile(db, { id: STRANGER, role: 'professional' }, file)).toBe(false)
  })

  it('refuses a chat file the owner never sent, even if someone pasted its path into a chat', async () => {
    const file = { bucket: 'resumes', path: `chat/${OWNER}/123_abc.pdf` }
    const db = fakeDb({
      messages: [{ conversation_id: 'c2', sender_id: STRANGER, kind: 'file', content: JSON.stringify({ url: `resumes/chat/${OWNER}/123_abc.pdf` }) }],
      conversations: [{ id: 'c2', user_a_id: OWNER, user_b_id: STRANGER }],
    })
    expect(await canReadFile(db, { id: STRANGER, role: 'professional' }, file)).toBe(false)
  })

  it('refuses a chat file whose path only partly matches', async () => {
    const file = { bucket: 'resumes', path: `chat/${OWNER}/1.pdf` }
    const db = fakeDb({
      messages: [{ conversation_id: 'c1', sender_id: OWNER, kind: 'file', content: JSON.stringify({ url: `resumes/chat/${OWNER}/1.pdf.bak` }) }],
      conversations: [{ id: 'c1', user_a_id: OWNER, user_b_id: PRO }],
    })
    expect(await canReadFile(db, { id: PRO, role: 'professional' }, file)).toBe(false)
  })

  it('lets only the owner and admins open ID cards', async () => {
    const card = { bucket: 'id-cards', path: `${OWNER}/id-card-1.png` }
    const db = fakeDb({ referrals: [{ id: 'r1', requester_id: OWNER, professional_id: PRO }] })
    expect(await canReadFile(db, { id: OWNER, role: 'professional' }, card)).toBe(true)
    expect(await canReadFile(db, { id: STRANGER, role: 'admin' }, card)).toBe(true)
    expect(await canReadFile(db, { id: PRO, role: 'professional' }, card)).toBe(false)
  })

  it('checks the conversation for old chat files without a user id in the path', async () => {
    const file = { bucket: 'resumes', path: 'chat/123_abc.pdf' }
    const db = fakeDb({
      messages: [{ conversation_id: 'c1', sender_id: OWNER, kind: 'file', content: '{"url":"https://x.supabase.co/storage/v1/object/resumes/chat/123_abc.pdf"}' }],
      conversations: [{ id: 'c1', user_a_id: OWNER, user_b_id: PRO }],
    })
    expect(await canReadFile(db, { id: PRO, role: 'professional' }, file)).toBe(true)
    expect(await canReadFile(db, { id: STRANGER, role: 'professional' }, file)).toBe(false)
  })
})
