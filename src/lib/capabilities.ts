import type { ProfileKind, Role } from '@/data/constants'

export type AccountOrigin = 'job_seeker' | 'professional' | null

export interface CapabilityInput {
  role: Role
  origin: AccountOrigin
  professionalVerified: boolean
  company?: string | null
  jobTitle?: string | null
  acceptsReferrals?: boolean
  openToOpportunities?: boolean
}

export interface Capabilities {
  individual: boolean
  hasWork: boolean
  verifiedProfessional: boolean
  approvedProfessional: boolean
  availableForReferrals: boolean
  openToOpportunities: boolean
  canRequestReferral: boolean
  canViewCandidates: boolean
  canReceiveRequests: boolean
}

export const UNVERIFIED_PROFESSIONAL_GRACE = true

export function primaryKind(role: Role, origin: AccountOrigin): ProfileKind | null {
  if (role === 'recruiter') return 'recruiter'
  if (role !== 'individual') return null
  return origin === 'professional' ? 'professional' : 'student'
}

export function ownsKind(realRole: Role, role: Role, kind: ProfileKind): boolean {
  if (realRole !== role) return false
  if (role === 'individual') return kind !== 'recruiter'
  return role === 'recruiter' && kind === 'recruiter'
}

const filled = (v?: string | null) => !!v && v.trim() !== ''

export function capabilitiesFor(input: CapabilityInput): Capabilities {
  const individual = input.role === 'individual'
  const hasWork = individual && filled(input.company) && filled(input.jobTitle)
  const verifiedProfessional = individual && input.professionalVerified
  const grace = individual && UNVERIFIED_PROFESSIONAL_GRACE && input.origin === 'professional'
  const approved = verifiedProfessional || grace
  const availableForReferrals = approved && hasWork && input.acceptsReferrals === true
  return {
    individual,
    hasWork,
    verifiedProfessional,
    approvedProfessional: approved,
    availableForReferrals,
    openToOpportunities: individual && input.openToOpportunities === true,
    canRequestReferral: individual,
    canViewCandidates: input.role === 'recruiter' || input.role === 'admin' || approved,
    canReceiveRequests: availableForReferrals,
  }
}

export interface Indicator {
  key: 'open' | 'available' | 'verified'
  label: string
  tone: 'success' | 'primary'
}

export function indicatorsFor(flags: { openToOpportunities?: boolean; availableForReferrals?: boolean; verifiedProfessional?: boolean }): Indicator[] {
  const out: Indicator[] = []
  if (flags.verifiedProfessional) out.push({ key: 'verified', label: 'Verified Professional', tone: 'primary' })
  if (flags.availableForReferrals) out.push({ key: 'available', label: 'Available for Referrals', tone: 'success' })
  if (flags.openToOpportunities) out.push({ key: 'open', label: 'Open to Opportunities', tone: 'success' })
  return out
}
