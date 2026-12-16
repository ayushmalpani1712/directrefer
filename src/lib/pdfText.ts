import { pageItemsToText, type PdfItem } from '@/lib/pdfLayout'

export const MAX_RESUME_BYTES = 10 * 1024 * 1024
export const MIN_TEXT_CHARS = 50
export const UNREADABLE_MESSAGE =
  "We couldn't open that file. It may be damaged or password-protected. Paste your resume text instead, or try another file."
export const SCANNED_PDF_MESSAGE =
  'This PDF has no text we can select. It looks like a scanned image or a design export (for example from Canva). Paste your resume text instead, or upload the original Word file.'
export const WRONG_TYPE_MESSAGE =
  "That file type isn't supported. Upload a PDF or Word (.docx) file, or paste your resume text."
export const TOO_LARGE_MESSAGE = 'File is larger than 10 MB. Try a smaller export or paste the text instead.'
const ALLOWED_TYPES = ['application/pdf']
const ALLOWED_EXT = ['.pdf']

export type PdfExtractResult =
  | { ok: true; text: string; pages: number }
  | { ok: false; reason: 'too-large' | 'wrong-type' | 'unreadable' | 'no-text'; message: string }

export function validatePdfFile(file: File): { ok: true } | { ok: false; reason: 'too-large' | 'wrong-type'; message: string } {
  const name = file.name.toLowerCase()
  const extOk = ALLOWED_EXT.some((ext) => name.endsWith(ext))
  const typeOk = ALLOWED_TYPES.includes(file.type) || (file.type === '' && extOk)
  if (!extOk && !typeOk) {
    return { ok: false, reason: 'wrong-type', message: WRONG_TYPE_MESSAGE }
  }
  if (file.size > MAX_RESUME_BYTES) {
    return { ok: false, reason: 'too-large', message: TOO_LARGE_MESSAGE }
  }
  return { ok: true }
}

export function meaningfulChars(text: string): number {
  return text.replace(/[^\p{L}\p{N}]/gu, '').length
}

export async function extractPdfText(file: File): Promise<PdfExtractResult> {
  const check = validatePdfFile(file)
  if (!check.ok) return { ok: false, reason: check.reason, message: check.message }

  try {
    const pdfjs = await import('pdfjs-dist')
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url,
    ).href

    const buf = await file.arrayBuffer()
    const doc = await pdfjs.getDocument({ data: buf }).promise
    let text = ''
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i)
      const content = await page.getTextContent()
      const items: PdfItem[] = content.items.flatMap((item) => ('str' in item ? [item] : []))
      const pageWidth = Array.isArray(page.view) ? page.view[2] - page.view[0] : 0
      text += `${pageItemsToText(items, pageWidth)}\n\n`
      if (text.length > 400_000) break
    }
    const cleaned = text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
    if (meaningfulChars(cleaned) < MIN_TEXT_CHARS) {
      return { ok: false, reason: 'no-text', message: SCANNED_PDF_MESSAGE }
    }
    return { ok: true, text: cleaned, pages: doc.numPages }
  } catch {
    return {
      ok: false,
      reason: 'unreadable',
      message: UNREADABLE_MESSAGE,
    }
  }
}
