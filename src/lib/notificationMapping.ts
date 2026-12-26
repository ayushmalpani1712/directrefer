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

const RECEIVED_TYPES = new Set(['reminder', 'referral_request', 'referral_reminder'])

function referralRoute(prefix: string, type: string | null | undefined): string | null {
  if (prefix === '/admin') return '/admin/referrals'
  if (prefix !== '/app') return null
  return type && RECEIVED_TYPES.has(type) ? '/app/requests' : '/app/referrals'
}

function rawNotificationRoute(entityType: string | null | undefined, entityId: string | null | undefined, prefix: string, type?: string | null): string | null {
  if (!entityType || !entityId) return null
  switch (entityType) {
    case 'referral': return referralRoute(prefix, type)
    case 'application': return '/app/applications'
    case 'screening': return `/app/screening-results/${entityId}`
    case 'match': return '/app/talent'
    case 'message': return '/messages'
    case 'system': return `${prefix}/settings`
    default: return null
  }
}

export function notificationRoute(entityType: string | null | undefined, entityId: string | null | undefined, prefix: string, type?: string | null): string | null {
  const route = rawNotificationRoute(entityType, entityId, prefix, type)
  if (!route) return null
  return isHiddenPath(route, prefix === '/recruiter' ? 'recruiter' : null) ? null : route
}
