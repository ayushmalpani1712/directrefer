import { MIN_TEXT_CHARS, UNREADABLE_MESSAGE, meaningfulChars, type PdfExtractResult } from '@/lib/pdfText'

export const DOCX_NO_TEXT_MESSAGE =
  'This Word file has almost no text we can read. It may be made of images or text boxes. Paste your resume text instead.'

export async function extractDocxText(file: File): Promise<PdfExtractResult> {
  try {
    const mammoth = (await import('mammoth/mammoth.browser')).default
    const arrayBuffer = await file.arrayBuffer()
    const { value } = await mammoth.extractRawText({ arrayBuffer })
    const cleaned = value.replace(/[ \t]+\n/g, '\n').trim()
    if (meaningfulChars(cleaned) < MIN_TEXT_CHARS) return { ok: false, reason: 'no-text', message: DOCX_NO_TEXT_MESSAGE }
    return { ok: true, text: cleaned, pages: 1 }
  } catch {
    return { ok: false, reason: 'unreadable', message: UNREADABLE_MESSAGE }
  }
}
