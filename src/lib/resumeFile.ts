import {
  extractPdfText,
  validatePdfFile,
  MAX_RESUME_BYTES,
  TOO_LARGE_MESSAGE,
  type PdfExtractResult,
} from '@/lib/pdfText'
import { extractDocxText } from '@/lib/docxText'

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

export const RESUME_ACCEPT = `.pdf,.docx,application/pdf,${DOCX_MIME}`

type ResumeValidation =
  | { ok: true; kind: 'pdf' | 'docx' }
  | { ok: false; reason: 'too-large' | 'wrong-type'; message: string }

function isDocx(file: File): boolean {
  return file.name.toLowerCase().endsWith('.docx') && (file.type === DOCX_MIME || file.type === '')
}

export function validateResumeFile(file: File): ResumeValidation {
  if (isDocx(file)) {
    if (file.size > MAX_RESUME_BYTES) return { ok: false, reason: 'too-large', message: TOO_LARGE_MESSAGE }
    return { ok: true, kind: 'docx' }
  }
  const pdf = validatePdfFile(file)
  return pdf.ok ? { ok: true, kind: 'pdf' } : pdf
}

export async function extractResumeText(file: File): Promise<PdfExtractResult> {
  const check = validateResumeFile(file)
  if (!check.ok) return { ok: false, reason: check.reason, message: check.message }
  return check.kind === 'docx' ? extractDocxText(file) : extractPdfText(file)
}
