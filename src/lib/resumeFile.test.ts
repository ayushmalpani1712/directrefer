import { describe, it, expect, vi } from 'vitest'

const mammothState = vi.hoisted(() => ({ value: 'Jane Doe\nEngineer' }))

vi.mock('mammoth/mammoth.browser', () => ({
  default: { extractRawText: async () => ({ value: mammothState.value }) },
}))

import { validateResumeFile, extractResumeText, RESUME_ACCEPT } from '@/lib/resumeFile'
import { DOCX_NO_TEXT_MESSAGE } from '@/lib/docxText'

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

describe('validateResumeFile', () => {
  it('accepts docx with its MIME type', () => {
    const f = new File(['x'], 'cv.docx', { type: DOCX })
    expect(validateResumeFile(f)).toEqual({ ok: true, kind: 'docx' })
  })
  it('accepts a docx that the browser or phone labels with a generic type', () => {
    for (const type of ['application/octet-stream', 'application/zip', 'application/x-zip-compressed']) {
      expect(validateResumeFile(new File(['x'], 'CV Final.DOCX', { type }))).toEqual({ ok: true, kind: 'docx' })
    }
  })
  it('still rejects a .docx name with an unrelated type', () => {
    expect(validateResumeFile(new File(['x'], 'cv.docx', { type: 'image/png' })).ok).toBe(false)
  })
  it('accepts an uppercase .PDF name', () => {
    const f = new File(['x'], 'cv.PDF', { type: 'application/pdf' })
    expect(validateResumeFile(f)).toEqual({ ok: true, kind: 'pdf' })
  })
  it('rejects .doc as wrong-type', () => {
    const f = new File(['x'], 'cv.doc', { type: 'application/msword' })
    const r = validateResumeFile(f)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toBe('wrong-type')
  })
  it('rejects an 11 MB docx as too-large', () => {
    const f = new File([new Uint8Array(11 * 1024 * 1024)], 'cv.docx', { type: DOCX })
    const r = validateResumeFile(f)
    expect(r).toEqual({
      ok: false,
      reason: 'too-large',
      message: 'File is larger than 10 MB. Try a smaller export or paste the text instead.',
    })
  })
  it('exposes the accept string', () => {
    expect(RESUME_ACCEPT).toBe('.pdf,.docx,application/pdf,' + DOCX)
  })
})

describe('extractResumeText', () => {
  it('reads docx text through mammoth', async () => {
    mammothState.value = 'Jane Doe\nEngineer\nBuilt reporting dashboards for the sales team at Zeta Labs.'
    const f = new File(['x'], 'cv.docx', { type: DOCX })
    expect(await extractResumeText(f)).toEqual({
      ok: true,
      text: 'Jane Doe\nEngineer\nBuilt reporting dashboards for the sales team at Zeta Labs.',
      pages: 1,
    })
  })
  it('returns no-text for an empty docx', async () => {
    mammothState.value = '  \n '
    const f = new File(['x'], 'cv.docx', { type: DOCX })
    const r = await extractResumeText(f)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toBe('no-text')
  })
  it('explains a docx with almost no text', async () => {
    mammothState.value = 'Jane Doe'
    const f = new File(['x'], 'cv.docx', { type: DOCX })
    const r = await extractResumeText(f)
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.reason).toBe('no-text')
      expect(r.message).toBe(DOCX_NO_TEXT_MESSAGE)
    }
  })
})
