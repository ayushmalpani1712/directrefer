export const JOB_REF_MAX_LENGTH = 40

const JOB_REF_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._/#-]{0,39}$/

export function parseJobRef(input: string | null | undefined): { ref: string | null; error?: string } {
  const value = (input ?? '').trim().replace(/\s+/g, ' ')
  if (!value) return { ref: null }
  if (value.length > JOB_REF_MAX_LENGTH) return { ref: null, error: `Keep the job ID under ${JOB_REF_MAX_LENGTH} characters.` }
  if (!JOB_REF_PATTERN.test(value)) return { ref: null, error: 'Use only letters, numbers, spaces and - _ . / # in the job ID.' }
  return { ref: value }
}
