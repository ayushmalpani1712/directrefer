import { beforeEach, describe, expect, it } from 'vitest'
import { clearRequestDraft, readRequestDraft, writeRequestDraft } from '@/lib/requestDraft'

const draft = { professionalId: 'p1', role: 'Engineer' }

describe('request draft', () => {
  beforeEach(() => window.sessionStorage.clear())

  it('gives back what was saved, with the step', () => {
    writeRequestDraft('u1', 'p1', { step: 4, draft })
    expect(readRequestDraft('u1', 'p1')).toEqual({ step: 4, draft })
  })

  it('keeps drafts apart by person and by referrer', () => {
    writeRequestDraft('u1', 'p1', { step: 2, draft })
    expect(readRequestDraft('u2', 'p1')).toBeNull()
    expect(readRequestDraft('u1', 'p2')).toBeNull()
  })

  it('never restores the sent screen or a broken step', () => {
    writeRequestDraft('u1', 'p1', { step: 7, draft })
    expect(readRequestDraft('u1', 'p1')?.step).toBe(1)
  })

  it('ignores damaged data and a signed-out reader', () => {
    window.sessionStorage.setItem('dr_request_draft:u1:p1', '{not json')
    expect(readRequestDraft('u1', 'p1')).toBeNull()
    expect(readRequestDraft(undefined, 'p1')).toBeNull()
  })

  it('forgets the draft once it is cleared', () => {
    writeRequestDraft('u1', 'p1', { step: 3, draft })
    clearRequestDraft('u1', 'p1')
    expect(readRequestDraft('u1', 'p1')).toBeNull()
  })
})
