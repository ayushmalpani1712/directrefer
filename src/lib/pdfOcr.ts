import { MIN_TEXT_CHARS, meaningfulChars, type PdfExtractResult } from '@/lib/pdfText'

export const OCR_MAX_PAGES = 3
export const OCR_NO_TEXT_MESSAGE =
  "We couldn't find readable text in the images in this PDF either. Paste your resume text instead."
export const OCR_FAILED_MESSAGE =
  "We couldn't read this scanned PDF on your device. Paste your resume text instead, or try another file."

export interface OcrProgress {
  page: number
  pages: number
}

const RENDER_SCALE = 2
export const OCR_START_TIMEOUT_MS = 120_000
export const OCR_PAGE_TIMEOUT_MS = 60_000

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms)
    promise.then(
      (v) => {
        clearTimeout(timer)
        resolve(v)
      },
      (e) => {
        clearTimeout(timer)
        reject(e)
      },
    )
  })
}

export async function ocrPdf(file: File, onProgress?: (p: OcrProgress) => void): Promise<PdfExtractResult> {
  let worker: { recognize: (image: HTMLCanvasElement) => Promise<{ data: { text: string } }>; terminate: () => Promise<unknown> } | null = null
  try {
    const pdfjs = await import('pdfjs-dist')
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href
    const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
    const pages = Math.min(doc.numPages, OCR_MAX_PAGES)

    const { createWorker } = await import('tesseract.js')
    let gaveUp = false
    const starting = createWorker('eng', 1, {
      workerPath: '/ocr/worker.min.js',
      corePath: '/ocr',
      langPath: '/ocr',
      workerBlobURL: false,
    })
    starting.then((w) => (gaveUp ? w.terminate() : undefined)).catch(() => undefined)
    try {
      worker = await withTimeout(starting, OCR_START_TIMEOUT_MS)
    } catch (e) {
      gaveUp = true
      throw e
    }

    const texts: string[] = []
    for (let i = 1; i <= pages; i++) {
      onProgress?.({ page: i, pages })
      const page = await doc.getPage(i)
      const viewport = page.getViewport({ scale: RENDER_SCALE })
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('no canvas')
      await page.render({ canvas, canvasContext: ctx, viewport }).promise
      const { data } = await withTimeout(worker.recognize(canvas), OCR_PAGE_TIMEOUT_MS)
      texts.push(data.text)
      canvas.width = 0
      canvas.height = 0
    }

    const text = texts.join('\n\n').replace(/[ \t]+\n/g, '\n').trim()
    if (meaningfulChars(text) < MIN_TEXT_CHARS) return { ok: false, reason: 'no-text', message: OCR_NO_TEXT_MESSAGE }
    return { ok: true, text, pages }
  } catch {
    return { ok: false, reason: 'unreadable', message: OCR_FAILED_MESSAGE }
  } finally {
    await worker?.terminate().catch(() => undefined)
  }
}
