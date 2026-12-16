import { UNREADABLE_MESSAGE, type PdfExtractResult } from '@/lib/pdfText'

export async function extractDocxText(file: File): Promise<PdfExtractResult> {
  try {
    const mammoth = (await import('mammoth/mammoth.browser')).default
    const arrayBuffer = await file.arrayBuffer()
    const { value } = await mammoth.extractRawText({ arrayBuffer })
    const cleaned = value.replace(/[ \t]+\n/g, '\n').trim()
    if (!cleaned) return { ok: false, reason: 'no-text', message: UNREADABLE_MESSAGE }
    return { ok: true, text: cleaned, pages: 1 }
  } catch {
    return { ok: false, reason: 'unreadable', message: UNREADABLE_MESSAGE }
  }
}
