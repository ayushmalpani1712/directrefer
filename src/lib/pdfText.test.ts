import { describe, it, expect, vi, beforeEach } from 'vitest'

const { getDocument } = vi.hoisted(() => ({ getDocument: vi.fn() }))

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument,
}))

import { validatePdfFile, extractPdfText, SCANNED_PDF_MESSAGE, UNREADABLE_MESSAGE } from '@/lib/pdfText'

const LONG = 'Built reporting dashboards for the sales team and cut weekly report time in half.'

function makeFile(name: string, type: string, bytes: number): File {
  return new File([new Uint8Array(bytes)], name, { type })
}

beforeEach(() => {
  getDocument.mockReset()
})

describe('validatePdfFile', () => {
  it('accepts a small application/pdf file', () => {
    expect(validatePdfFile(makeFile('cv.pdf', 'application/pdf', 100))).toEqual({ ok: true })
  })

  it('accepts a .pdf with an empty MIME type', () => {
    expect(validatePdfFile(makeFile('cv.pdf', '', 100))).toEqual({ ok: true })
  })

  it('rejects non-PDF files', () => {
    const r = validatePdfFile(makeFile('cv.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 100))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toBe('wrong-type')
  })

  it('rejects a non-PDF file by name and type', () => {
    const r = validatePdfFile(makeFile('scan.png', 'image/png', 100))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toBe('wrong-type')
  })

  it('rejects files over 10 MB', () => {
    const r = validatePdfFile(makeFile('huge.pdf', 'application/pdf', 10 * 1024 * 1024 + 1))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toBe('too-large')
  })
})

describe('extractPdfText', () => {
  it('fails fast on wrong type without touching pdfjs', async () => {
    const r = await extractPdfText(makeFile('cv.docx', 'application/msword', 100))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toBe('wrong-type')
    expect(getDocument).not.toHaveBeenCalled()
  })

  it('extracts text from pages', async () => {
    getDocument.mockImplementation(() => ({
      promise: Promise.resolve({
        numPages: 1,
        getPage: () => Promise.resolve({
          getTextContent: () => Promise.resolve({ items: [{ str: 'Senior' }, { str: 'Engineer' }, { str: LONG }] }),
        }),
      }),
    }))
    const r = await extractPdfText(makeFile('cv.pdf', 'application/pdf', 50))
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.text).toContain('Senior Engineer')
      expect(r.pages).toBe(1)
    }
  })

  it('keeps line breaks from the page layout so headings stay on their own line', async () => {
    const at = (str: string, y: number) => ({ str, transform: [10, 0, 0, 10, 50, y], width: str.length * 5, height: 10 })
    getDocument.mockImplementation(() => ({
      promise: Promise.resolve({
        numPages: 1,
        getPage: () => Promise.resolve({
          view: [0, 0, 600, 800],
          getTextContent: () => Promise.resolve({ items: [at('Asha Rao', 780), at('Experience', 760), at(LONG, 745)] }),
        }),
      }),
    }))
    const r = await extractPdfText(makeFile('cv.pdf', 'application/pdf', 50))
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.text.split('\n').slice(0, 2)).toEqual(['Asha Rao', 'Experience'])
  })

  it('treats a PDF with almost no text as a scanned image or design export', async () => {
    getDocument.mockImplementation(() => ({
      promise: Promise.resolve({
        numPages: 2,
        getPage: () => Promise.resolve({
          getTextContent: () => Promise.resolve({ items: [{ str: 'Page 1' }] }),
        }),
      }),
    }))
    const r = await extractPdfText(makeFile('canva.pdf', 'application/pdf', 50))
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.reason).toBe('no-text')
      expect(r.message).toBe(SCANNED_PDF_MESSAGE)
    }
  })

  it('reports a PDF with no extractable text (image-only scan)', async () => {
    getDocument.mockImplementation(() => ({
      promise: Promise.resolve({
        numPages: 1,
        getPage: () => Promise.resolve({
          getTextContent: () => Promise.resolve({ items: [] }),
        }),
      }),
    }))
    const r = await extractPdfText(makeFile('scan.pdf', 'application/pdf', 50))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toBe('no-text')
  })

  it('reports an unreadable/corrupt PDF', async () => {
    getDocument.mockImplementation(() => ({
      promise: Promise.reject(new Error('Invalid PDF structure')),
    }))
    const r = await extractPdfText(makeFile('broken.pdf', 'application/pdf', 50))
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.reason).toBe('unreadable')
      expect(r.message).toBe(UNREADABLE_MESSAGE)
    }
  })
})
