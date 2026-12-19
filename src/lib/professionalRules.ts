export interface VerificationFlags {
  verified?: boolean | null
  professional_verified?: boolean | null
  work_email_verified?: boolean | null
}

export function showMatchPill(match: { match_score: number; confidence?: string } | null | undefined): boolean {
  return !!match && match.match_score > 0 && match.confidence !== 'low'
}

export function isProfessionalVerified(flags: VerificationFlags | null | undefined): boolean {
  return flags?.work_email_verified === true
}

export function replyHours(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null
  const hours = Number(raw)
  return Number.isFinite(hours) && hours >= 0 ? hours : null
}

export function slotsLeft(p: { maxPerMonth: number; usedThisMonth: number }): number {
  return Math.max(0, p.maxPerMonth - p.usedThisMonth)
}

export function canTakeRequest(p: { openForReferrals: boolean; maxPerMonth: number; usedThisMonth: number }): boolean {
  return p.openForReferrals && slotsLeft(p) > 0
}
