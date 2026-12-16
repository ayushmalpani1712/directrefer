import { describe, it, expect, vi, beforeEach } from 'vitest'

const m = vi.hoisted(() => ({
  getDocument: vi.fn(),
  createWorker: vi.fn(),
  recognize: vi.fn(),
  terminate: vi.fn(),
  render: vi.fn(),
}))

vi.mock('pdfjs-dist', () => ({ GlobalWorkerOptions: { workerSrc: '' }, getDocument: m.getDocument }))
vi.mock('tesseract.js', () => ({ createWorker: m.createWorker }))

import { ocrPdf, OCR_FAILED_MESSAGE, OCR_NO_TEXT_MESSAGE, OCR_MAX_PAGES, OCR_START_TIMEOUT_MS, OCR_PAGE_TIMEOUT_MS } from '@/lib/pdfOcr'

const LONG = 'Kavya Menon\nFrontend Developer\nWORK EXPERIENCE\nFrontend Developer, Lumen Pay | Jul 2023 - Present'

function pdfWith(pages: number) {
  m.getDocument.mockImplementation(() => ({
    promise: Promise.resolve({
      numPages: pages,
      getPage: () =>
        Promise.resolve({
          getViewport: () => ({ width: 100, height: 140 }),
          render: (...args: unknown[]) => {
            m.render(...args)
            return { promise: Promise.resolve() }
          },
        }),
    }),
  }))
}

const file = () => new File(['x'], 'scan.pdf', { type: 'application/pdf' })

beforeEach(() => {
  vi.clearAllMocks()
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({})) as unknown as HTMLCanvasElement['getContext']
  m.terminate.mockResolvedValue(undefined)
  m.createWorker.mockResolvedValue({ recognize: m.recognize, terminate: m.terminate })
})

describe('ocrPdf', () => {
  it('reads text from each page image on this device with self-hosted files', async () => {
    pdfWith(2)
    m.recognize.mockResolvedValue({ data: { text: LONG } })
    const progress = vi.fn()
    const r = await ocrPdf(file(), progress)
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.text).toContain('Frontend Developer, Lumen Pay')
      expect(r.pages).toBe(2)
    }
    expect(m.createWorker).toHaveBeenCalledWith('eng', 1, expect.objectContaining({
      workerPath: '/ocr/worker.min.js',
      corePath: '/ocr',
      langPath: '/ocr',
      workerBlobURL: false,
    }))
    expect(progress).toHaveBeenCalledWith({ page: 1, pages: 2 })
    expect(progress).toHaveBeenCalledWith({ page: 2, pages: 2 })
    expect(m.terminate).toHaveBeenCalledTimes(1)
  })

  it(`reads at most ${OCR_MAX_PAGES} pages`, async () => {
    pdfWith(9)
    m.recognize.mockResolvedValue({ data: { text: LONG } })
    const r = await ocrPdf(file())
    expect(m.recognize).toHaveBeenCalledTimes(OCR_MAX_PAGES)
    if (r.ok) expect(r.pages).toBe(OCR_MAX_PAGES)
  })

  it('says so when the images hold almost no text', async () => {
    pdfWith(1)
    m.recognize.mockResolvedValue({ data: { text: '  ~ ~ ' } })
    const r = await ocrPdf(file())
    expect(r).toEqual({ ok: false, reason: 'no-text', message: OCR_NO_TEXT_MESSAGE })
    expect(m.terminate).toHaveBeenCalledTimes(1)
  })

  it('reports a failure and still shuts the reader down', async () => {
    pdfWith(1)
    m.recognize.mockRejectedValue(new Error('wasm blocked'))
    const r = await ocrPdf(file())
    expect(r).toEqual({ ok: false, reason: 'unreadable', message: OCR_FAILED_MESSAGE })
    expect(m.terminate).toHaveBeenCalledTimes(1)
  })

  it('reports a failure when the OCR files cannot load', async () => {
    pdfWith(1)
    m.createWorker.mockRejectedValue(new Error('404'))
    const r = await ocrPdf(file())
    expect(r).toEqual({ ok: false, reason: 'unreadable', message: OCR_FAILED_MESSAGE })
  })

  it('gives up with a message if the reader never starts, for example when it is blocked', async () => {
    vi.useFakeTimers()
    try {
      pdfWith(1)
      m.createWorker.mockReturnValue(new Promise(() => {}))
      const pending = ocrPdf(file())
      await vi.advanceTimersByTimeAsync(OCR_START_TIMEOUT_MS + 10)
      expect(await pending).toEqual({ ok: false, reason: 'unreadable', message: OCR_FAILED_MESSAGE })
    } finally {
      vi.useRealTimers()
    }
  })

  it('gives up with a message if a page takes too long, and shuts the reader down', async () => {
    vi.useFakeTimers()
    try {
      pdfWith(1)
      m.recognize.mockReturnValue(new Promise(() => {}))
      const pending = ocrPdf(file())
      await vi.advanceTimersByTimeAsync(OCR_PAGE_TIMEOUT_MS + 10)
      expect(await pending).toEqual({ ok: false, reason: 'unreadable', message: OCR_FAILED_MESSAGE })
      expect(m.terminate).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })
})
