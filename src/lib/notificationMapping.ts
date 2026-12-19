import type { NotificationType } from '@/data/constants'
import { isHiddenPath } from '@/config/features'

const TYPE_MAP: Record<string, NotificationType> = {
  referral_accepted: 'accepted',
  referral_rejected: 'rejected',
  referral_declined: 'declined',
  referral_submitted: 'referral_submitted',
  application_submitted: 'application_submitted',
  referral_closed: 'closed',
  referral_withdrawn: 'closed',
  referral_under_review: 'view',
  referral_request: 'reminder',
  message: 'message',
  job_match: 'system',
  reminder: 'reminder',
  system: 'system',
}

export function mapNotificationType(dbType: string): NotificationType {
  return TYPE_MAP[dbType] ?? 'system'
}

const ROLES_WITH_REFERRALS_PAGE = new Set(['/job-seeker', '/professional', '/admin'])

function rawNotificationRoute(entityType: string | null | undefined, entityId: string | null | undefined, prefix: string): string | null {
  if (!entityType || !entityId) return null
  switch (entityType) {
    case 'referral': return ROLES_WITH_REFERRALS_PAGE.has(prefix) ? `${prefix}/referrals` : null
    case 'application': return '/job-seeker/applications'
    case 'screening': return `/job-seeker/screening-results/${entityId}`
    case 'match': return '/professional/talent'
    case 'message': return '/messages'
    case 'system': return `${prefix}/settings`
    default: return null
  }
}

export function notificationRoute(entityType: string | null | undefined, entityId: string | null | undefined, prefix: string): string | null {
  const route = rawNotificationRoute(entityType, entityId, prefix)
  if (!route) return null
  return isHiddenPath(route, prefix === '/recruiter' ? 'recruiter' : null) ? null : route
}
