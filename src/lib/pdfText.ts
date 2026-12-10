const MAX_BYTES = 10 * 1024 * 1024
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
    return { ok: false, reason: 'wrong-type', message: "Couldn't read that. Add it manually or try another file." }
  }
  if (file.size > MAX_BYTES) {
    return { ok: false, reason: 'too-large', message: 'File is larger than 10 MB. Try a smaller export or paste the text instead.' }
  }
  return { ok: true }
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
      const pageText = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
      text += `${pageText}\n`
      if (text.length > 400_000) break
    }
    const cleaned = text.replace(/[ \t]+\n/g, '\n').trim()
    if (!cleaned) {
      return {
        ok: false,
        reason: 'no-text',
        message: "Couldn't read that. Add it manually or try another file.",
      }
    }
    return { ok: true, text: cleaned, pages: doc.numPages }
  } catch {
    return {
      ok: false,
      reason: 'unreadable',
      message: "Couldn't read that. Add it manually or try another file.",
    }
  }
}
