import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { saveDraft, loadDraft, clearDraft, DRAFT_TTL_MS, type ImportDraft } from '@/lib/importDraft'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2026, 11, 16)

const draft = (savedAt: number): ImportDraft => ({
  savedAt,
  mode: 'linkedin',
  parsed: { source: 'linkedin-pdf', fullName: { value: 'Ada Lovelace', confidence: 'high' } },
  fields: [{ key: 'fullName', value: 'Ada Lovelace', choice: 'keep' }],
})

describe('import draft autosave', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('round-trips a draft', () => {
    const d = draft(NOW)
    saveDraft('user-a', d)
    expect(loadDraft('user-a', NOW + 1000)).toEqual(d)
  })

  it('expires a draft older than the TTL and removes its key', () => {
    expect(DRAFT_TTL_MS).toBe(7 * DAY)
    saveDraft('user-a', draft(NOW - 8 * DAY))
    expect(loadDraft('user-a', NOW)).toBeNull()
    expect(localStorage.getItem('dr_import_draft_user-a')).toBeNull()
  })

  it('returns null for corrupt JSON', () => {
    localStorage.setItem('dr_import_draft_user-a', '{not json')
    expect(loadDraft('user-a', NOW)).toBeNull()
  })

  it('returns null for JSON with the wrong shape', () => {
    localStorage.setItem('dr_import_draft_user-a', JSON.stringify({ savedAt: 'x', mode: 'pdf', parsed: {}, fields: [] }))
    expect(loadDraft('user-a', NOW)).toBeNull()
    localStorage.setItem('dr_import_draft_user-a', JSON.stringify({ savedAt: NOW, mode: 'docx', parsed: {}, fields: [] }))
    expect(loadDraft('user-a', NOW)).toBeNull()
    localStorage.setItem('dr_import_draft_user-a', JSON.stringify({ savedAt: NOW, mode: 'pdf', parsed: {}, fields: 'nope' }))
    expect(loadDraft('user-a', NOW)).toBeNull()
    localStorage.setItem('dr_import_draft_user-a', 'null')
    expect(loadDraft('user-a', NOW)).toBeNull()
  })

  it('keeps drafts for user A invisible to user B', () => {
    saveDraft('user-a', draft(NOW))
    expect(loadDraft('user-b', NOW)).toBeNull()
    clearDraft('user-b')
    expect(loadDraft('user-a', NOW)).not.toBeNull()
  })

  it('clearDraft removes the draft', () => {
    saveDraft('user-a', draft(NOW))
    clearDraft('user-a')
    expect(loadDraft('user-a', NOW)).toBeNull()
  })

  it('does not throw when storage fails', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied')
    })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('denied')
    })
    expect(() => saveDraft('user-a', draft(NOW))).not.toThrow()
    expect(() => loadDraft('user-a', NOW)).not.toThrow()
    expect(loadDraft('user-a', NOW)).toBeNull()
    expect(() => clearDraft('user-a')).not.toThrow()
  })

  it('returns null when parsed is missing or not an object', () => {
    localStorage.setItem('dr_import_draft_user-a', JSON.stringify({ savedAt: NOW, mode: 'pdf', fields: [] }))
    expect(loadDraft('user-a', NOW)).toBeNull()
    localStorage.setItem('dr_import_draft_user-a', JSON.stringify({ savedAt: NOW, mode: 'pdf', parsed: null, fields: [] }))
    expect(loadDraft('user-a', NOW)).toBeNull()
    localStorage.setItem('dr_import_draft_user-a', JSON.stringify({ savedAt: NOW, mode: 'pdf', parsed: 'x', fields: [] }))
    expect(loadDraft('user-a', NOW)).toBeNull()
    localStorage.setItem('dr_import_draft_user-a', JSON.stringify({ savedAt: NOW, mode: 'pdf', parsed: [], fields: [] }))
    expect(loadDraft('user-a', NOW)).toBeNull()
  })

  it('treats a draft saved in the future as expired and removes it', () => {
    saveDraft('user-a', draft(NOW + DAY))
    expect(loadDraft('user-a', NOW)).toBeNull()
    expect(localStorage.getItem('dr_import_draft_user-a')).toBeNull()
  })
})
