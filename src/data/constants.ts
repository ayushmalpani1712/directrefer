import type { ExperienceEntry } from '@/lib/proExperience'
import { statusLabel } from '@/lib/statusLabels'
import type { ReferralNeed } from '@/lib/referralNeeds'
// ─────────────────────────────────────────────────────────────
// DirectRefer — types, constants & helpers
// All data now lives in Supabase. This file only exports
// TypeScript types, shared constants (GRADIENTS, ROLE_META),
// and small utility functions.
// ─────────────────────────────────────────────────────────────

export type Role = 'individual' | 'recruiter' | 'admin'

export type ProfileKind = 'student' | 'professional' | 'recruiter'

/** Master toggle — set to true to re-enable Recruiter everywhere. */
export const RECRUITER_VISIBLE = true

export const ROLE_META: Record<Role, { label: string; singular: string }> = {
  individual: { label: 'Personal', singular: 'Personal' },
  recruiter: { label: 'Recruiter', singular: 'Recruiter' },
  admin: { label: 'Admin', singular: 'Admin' },
}

export const ROLE_ROUTE: Record<Role, string> = {
  individual: '/app',
  recruiter: '/recruiter',
  admin: '/admin',
}

export const ROLE_MESSAGES_ROUTE: Record<Role, string> = {
  individual: '/app/messages',
  recruiter: '/recruiter/messages',
  admin: '/admin/messages',
}

export function getMessagesPath(role: Role): string {
  return ROLE_MESSAGES_ROUTE[role]
}

export function getRoleFromPath(pathname: string): Role | null {
  if (pathname.startsWith('/admin')) return 'admin'
  if (pathname.startsWith('/recruiter')) return 'recruiter'
  if (pathname === '/app' || pathname.startsWith('/app/')) return 'individual'
  return null
}

const ROUTE_ROLE_MAP: Record<string, Role> = {
  job_seeker: 'individual',
  student: 'individual',
  professional: 'individual',
  individual: 'individual',
  recruiter: 'recruiter',
  admin: 'admin',
}

export function toDbRole(role: string): string {
  return role === 'individual' || role === 'student' ? 'job_seeker' : role
}

export function fromDbRole(role: string): string {
  return role === 'job_seeker' || role === 'professional' || role === 'student' ? 'individual' : role
}

export function toRouteRole(rawRole?: string | null): Role {
  return ROUTE_ROLE_MAP[rawRole ?? ''] ?? 'individual'
}

export interface Professional {
  id: string
  listed?: boolean
  experience?: ExperienceEntry[]
  slug?: string
  name: string
  designation: string
  company: string
  companyDomain?: string | null
  companyLogoUrl?: string | null
  industry: string
  location: string
  yearsExp: number
  skills: string[]
  responseRate: number | null
  avgReplyHours: number | null
  referralsCompleted: number
  rating: number | null
  reviews: number
  verified: boolean
  openForReferrals: boolean
  isOpenToWork: boolean
  maxPerMonth: number
  usedThisMonth: number
  successRate: number | null
  followers: number
  joinedDaysAgo: number
  lastActiveDays?: number | null
  notAnswering?: boolean
  openToFreshers?: boolean
  replyCount?: number | null
  requestCount?: number | null
  activityScore: number
  referralPolicy: string
  referralNeeds?: ReferralNeed[]
  openPositions: string[]
  bio: string
  badges: string[]
  gradient: string
  phone: string
  whatsapp: string
  email: string
  hiringTimeline: { stage: string; duration: string }[]
  referralDuration: string
  linkedinUrl: string
  githubUrl: string
  college?: string
  trustScore?: number
  trustTier?: 'verified' | 'provisional' | 'unverified'
}

/** Official DirectRefer Avatar/Identity Accent Set — solid colors only, no gradients */
export const AVATAR_COLORS = ['#F45485', '#F8971E', '#8584C5', '#4258B8', '#38BDF8'] as const

/** Backward-compatible alias — now returns solid hex colors from the official palette */
export const GRADIENTS: readonly string[] = AVATAR_COLORS

/** Deterministically assign an avatar color from the official palette based on a stable user ID */
export function avatarColor(userId: string): string {
  let hash = 0
  for (let i = 0; i < userId.length; i++) {
    hash = ((hash << 5) - hash + userId.charCodeAt(i)) | 0
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

export type ReferralStatus = 'requested' | 'under_review' | 'accepted' | 'declined' | 'withdrawn' | 'expired' | 'referral_submitted' | 'application_submitted' | 'interviewing' | 'hired' | 'not_selected' | 'closed'

export type PipelineStage = 'requested' | 'under_review' | 'accepted' | 'referral_submitted' | 'application_submitted' | 'interviewing' | 'hired' | 'not_selected' | 'withdrawn' | 'expired' | 'closed'

export type RelationshipType = 'former_colleague' | 'current_colleague' | 'manager' | 'mentor' | 'alumni' | 'friend' | 'referral_chain' | 'stranger'

export const REFERRAL_RELATIONSHIPS: { value: RelationshipType; label: string; description: string }[] = [
  { value: 'former_colleague', label: 'Former colleague', description: 'Worked together at a previous company' },
  { value: 'current_colleague', label: 'Current colleague', description: 'Currently work at the same company' },
  { value: 'manager', label: 'Manager / Report', description: 'Direct reporting relationship' },
  { value: 'mentor', label: 'Mentor / Mentee', description: 'Guided each other professionally' },
  { value: 'alumni', label: 'Alumni', description: 'Attended the same college or university' },
  { value: 'friend', label: 'Friend', description: 'Personal acquaintance outside work' },
  { value: 'referral_chain', label: 'Referral chain', description: 'Connected through mutual contacts' },
  { value: 'stranger', label: 'No prior relationship', description: 'Found them on DirectRefer' },
]

export const POLICY_ACKNOWLEDGMENT = 'I understand this professional is not obligated to refer me and may decline for any reason. I will not pressure, spam, or misrepresent my qualifications. I respect their time and decision.'

// ─── Reputation Engine ──────────────────────────────────────

export interface ReputationBreakdown {
  responseReliability: number // 0-25
  acceptanceRate: number // 0-25
  referralQuality: number // 0-25
  profileQuality: number // 0-25
}

export const BADGE_DEFINITIONS: { id: string; label: string; description: string; icon: string; condition: (p: Professional) => boolean }[] = [
  { id: 'quick_responder', label: 'Quick Responder', description: 'Responds within 24 hours consistently', icon: '⚡', condition: (p) => (p.responseRate ?? 0) >= 90 && p.avgReplyHours !== null && p.avgReplyHours <= 24 },
  { id: 'trusted_referrer', label: 'Trusted Professional', description: 'High acceptance rate with 10+ referrals', icon: '🛡️', condition: (p) => (p.successRate ?? 0) >= 70 && p.referralsCompleted >= 10 },
  { id: 'verified_pro', label: 'Verified', description: 'Identity and employment verified', icon: '✓', condition: (p) => p.verified },
  { id: 'top_referrer', label: 'Top Professional', description: '25+ successful referrals', icon: '🏆', condition: (p) => p.referralsCompleted >= 25 },
  { id: 'consistent_performer', label: 'Consistent', description: 'High response rate, 30+ days active', icon: '📈', condition: (p) => (p.responseRate ?? 0) >= 80 && p.joinedDaysAgo >= 30 },
  { id: 'company_champion', label: 'Champion', description: 'Active professional at their company', icon: '🏢', condition: (p) => p.referralsCompleted >= 5 && p.openForReferrals },
  { id: 'open_book', label: 'Transparent', description: 'Complete profile with policy and bio', icon: '📖', condition: (p) => p.bio.length > 100 && p.referralPolicy.length > 20 && p.skills.length >= 3 },
  { id: 'fast_track', label: 'Fast Track', description: 'Average reply under 4 hours', icon: '🚀', condition: (p) => p.avgReplyHours !== null && p.avgReplyHours <= 4 },
]

/** Calculate reputation score (0-100) based on genuine activity — not volume alone */
export function calculateReputationScore(professional: Professional): { score: number; breakdown: ReputationBreakdown; badges: string[] } {
  // Response reliability (0-25): responseRate weighted by speed
  const responseBase = ((professional.responseRate ?? 0) / 100) * 20
  const hours = professional.avgReplyHours
  const speedBonus = hours === null ? 0 : hours <= 4 ? 5 : hours <= 12 ? 3 : hours <= 24 ? 1 : 0
  const responseReliability = Math.min(25, Math.round(responseBase + speedBonus))

  // Acceptance rate (0-25): successRate with volume confidence ramp
  const volumeConfidence = Math.min(1, professional.referralsCompleted / 10)
  const acceptanceRaw = ((professional.successRate ?? 0) / 100) * 20 * volumeConfidence + (professional.referralsCompleted > 0 ? 5 : 0)
  const cappedAcceptance = Math.min(25, Math.round(acceptanceRaw))

  // Referral quality (0-25): completion + consistency, NOT volume
  const completionScore = professional.referralsCompleted > 0 ? Math.min(15, professional.referralsCompleted * 1.5) : 0
  const consistencyBonus = professional.joinedDaysAgo >= 60 ? 5 : professional.joinedDaysAgo >= 30 ? 3 : 0
  const capacityUtil = professional.maxPerMonth > 0 ? professional.usedThisMonth / professional.maxPerMonth : 0
  const activeBonus = capacityUtil > 0 && capacityUtil < 1 ? 5 : 0
  const referralQuality = Math.min(25, Math.round(completionScore + consistencyBonus + activeBonus))

  // Profile quality (0-25): completeness + verification
  const hasBio = professional.bio.length > 50 ? 5 : 0
  const hasPolicy = professional.referralPolicy.length > 10 ? 3 : 0
  const hasSkills = Math.min(5, professional.skills.length)
  const hasPositions = professional.openPositions.length > 0 ? 4 : 0
  const verifiedBonus = professional.verified ? 5 : 0
  const profileQuality = Math.min(25, hasBio + hasPolicy + hasSkills + hasPositions + verifiedBonus)

  const score = Math.min(100, responseReliability + cappedAcceptance + referralQuality + profileQuality)
  const badges = BADGE_DEFINITIONS.filter((b) => b.condition(professional)).map((b) => b.id)

  return { score, breakdown: { responseReliability, acceptanceRate: cappedAcceptance, referralQuality, profileQuality }, badges }
}

/** Calculate match score between a candidate and a professional referrer (0-100) */
export function calculateMatchScore(
  candidate: ReferralRequest['candidate'],
  professional: Professional,
  targetRole?: string,
): { score: number; reasons: string[] } {
  const reasons: string[] = []
  let score = 0

  // Skills overlap (0-25 pts)
  if (candidate?.skills?.length && professional.skills.length) {
    const overlap = candidate.skills.filter((s) =>
      professional.skills.some((ps) => ps.toLowerCase() === s.toLowerCase())
    )
    const skillScore = Math.min(25, Math.round((overlap.length / Math.max(candidate.skills.length, 1)) * 25))
    score += skillScore
    if (overlap.length > 0) reasons.push(`${overlap.length} skill${overlap.length > 1 ? 's' : ''} match`)
  }

  // Role/title match (0-20 pts)
  if (targetRole && professional.openPositions.length) {
    const roleLower = targetRole.toLowerCase()
    const matchPos = professional.openPositions.find((p) => {
      const pLower = p.toLowerCase()
      return pLower.includes(roleLower) || roleLower.includes(pLower) ||
        pLower.split(/\s+/).some((w) => w.length > 3 && roleLower.includes(w))
    })
    if (matchPos) {
      score += 20
      reasons.push(`Open role: ${matchPos}`)
    }
  }

  // Company match (0-15 pts)
  if (candidate?.headline?.toLowerCase().includes(professional.company.toLowerCase()) ||
      candidate?.whyFit?.toLowerCase().includes(professional.company.toLowerCase())) {
    score += 15
    reasons.push(`Targets ${professional.company}`)
  }

  // Location match (0-10 pts)
  if (candidate?.location && professional.location) {
    const candLoc = candidate.location.toLowerCase()
    const proLoc = professional.location.toLowerCase()
    if (candLoc === proLoc || candLoc.split(',')[0] === proLoc.split(',')[0]) {
      score += 10
      reasons.push('Same location')
    } else if (candLoc.split(',').pop()?.trim() === proLoc.split(',').pop()?.trim()) {
      score += 5
      reasons.push('Same region')
    }
  }

  // Reputation score (0-30 pts)
  const reputation = calculateReputationScore(professional)
  const repScore = Math.round((reputation.score / 100) * 30)
  score += repScore
  if (reputation.score >= 70) reasons.push('High reputation')
  if (reputation.badges.length >= 3) reasons.push(`${reputation.badges.length} trust badges`)

  // Availability bonus (0-5 pts)
  if (professional.openForReferrals && professional.usedThisMonth < professional.maxPerMonth) {
    score += 5
  }

  return { score: Math.min(100, score), reasons }
}

export const PIPELINE_STAGES: { key: PipelineStage; label: string; description: string }[] = [
  { key: 'requested', label: statusLabel('requested'), description: 'Your referral request has been sent' },
  { key: 'under_review', label: statusLabel('under_review'), description: 'The professional is reviewing your profile' },
  { key: 'accepted', label: statusLabel('accepted'), description: 'Your request has been accepted' },
  { key: 'referral_submitted', label: statusLabel('referral_submitted'), description: 'The professional has submitted your referral' },
  { key: 'application_submitted', label: statusLabel('application_submitted'), description: 'You have applied for the position' },
  { key: 'closed', label: statusLabel('closed'), description: 'The referral process is complete' },
]

export const DECLINE_REASONS = [
  { value: 'role_filled', label: 'Role filled' },
  { value: 'missing_skill', label: 'Missing required skill' },
  { value: 'capacity', label: 'At capacity' },
]

const DECLINE_FEEDBACK: Record<string, string> = {
  role_filled: 'This role has already been filled.',
  missing_skill: 'This role needs a skill that is not on your profile yet.',
  capacity: 'They cannot take more referrals right now.',
  not_fit: 'They felt this role was not the right fit.',
  overqualified: 'They felt you are overqualified for this role.',
  underqualified: 'This role needs more experience.',
}

export function declineFeedback(reason: string | null | undefined): string {
  return (reason && DECLINE_FEEDBACK[reason]) || ''
}

export interface ReferralRequest {
  id: string
  student: string
  requesterId?: string
  studentEmail?: string
  studentResumeUrl?: string
  professionalId: string
  professionalName?: string
  role: string
  declineReason?: string
  status: ReferralStatus
  pipelineStage: PipelineStage
  date: string
  note: string
  progress: number
  createdAt?: string
  updatedAt?: string
  relationshipType?: RelationshipType
  relationshipNote?: string
  policyAcknowledged?: boolean
  jobUrl?: string
  jobRef?: string
  jobDescription?: string
  candidate?: {
    headline?: string
    location?: string
    skills?: string[]
    experience?: { title: string; org: string; period: string; desc: string }[]
    education?: { school: string; degree: string; period: string; detail: string }[]
    noticePeriod?: string
    workPreference?: string
    whyFit?: string
    college?: string
    experienceYears?: number | null
    qualification?: string
    graduationYear?: number | null
    projects?: string[]
    hasCertificate?: boolean
    githubUrl?: string
    portfolioUrl?: string
    targetRole?: string
  }
}

export interface Job {
  id: string
  title: string
  department: string
  location: string
  type: string
  salary: string
  applicants: number
  referrals: number
  stage: 'Active' | 'Paused' | 'Draft' | 'Closed'
  postedDaysAgo: number
  pipeline: { stage: string; count: number }[]
  recruiterId?: string
  recruiterSlug?: string
  expires_at?: string
  description?: string
  application_url?: string
}

export interface Message { id: string; from: 'me' | 'them'; text: string; time: string; is_read: boolean; read_at?: string; kind?: 'text' | 'file'; createdAt?: string }
export interface Conversation {
  id: string; name: string; subtitle: string; lastMessage: string; time: string
  unread: number; pinned: boolean; online: boolean; gradient: string; messages: Message[]
  otherUserId?: string
  otherUserRole?: string
  otherUserSlug?: string
  hasMore?: boolean
}

export type NotificationType = 'accepted' | 'rejected' | 'declined' | 'referral_submitted' | 'application_submitted' | 'closed' | 'message' | 'view' | 'reminder' | 'system'

export interface AppNotification {
  id: string; type: NotificationType; title: string; description: string; time: string; read: boolean
  entity_type?: string | null; entity_id?: string | null
}

// ─── helpers ────────────────────────────────────────────────

export function initials(name: string) {
  return name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
}

function sanitizeSlug(slug: string): string {
  if (/^https?:\/\//.test(slug) || slug.includes('linkedin.com') || slug.includes('/') || slug.includes('.')) {
    const match = slug.match(/\/in\/([^/]+)/)
    if (match) return match[1]
    return slug.split('/').pop()?.replace(/\.[^.]+$/, '') || slug
  }
  return slug
}

export function profileUrl(role: string, id: string, slug?: string): string {
  const identifier = slug ? sanitizeSlug(slug) : id
  if (role === 'professional') return `/professionals/${identifier}`
  if (role === 'recruiter') return `/company/${identifier}`
  return `/job-seekers/${identifier}`
}


