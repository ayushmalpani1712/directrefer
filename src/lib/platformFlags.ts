export interface PlatformFlags {
  maintenance: boolean
  maintenanceMessage: string
  referralRequests: boolean
  jobPostings: boolean
  messaging: boolean
}

export type GatedAction = 'referralRequests' | 'jobPostings' | 'messaging'

function bool(v: unknown, fallback: boolean): boolean {
  if (v === true || v === 'true') return true
  if (v === false || v === 'false') return false
  return fallback
}

export function parseFlags(settings: Record<string, unknown>): PlatformFlags {
  return {
    maintenance: bool(settings.maintenance_mode, false),
    maintenanceMessage: typeof settings.maintenance_message === 'string' ? settings.maintenance_message : '',
    referralRequests: bool(settings.referral_requests_enabled, true),
    jobPostings: bool(settings.job_postings_enabled, true),
    messaging: bool(settings.messaging_enabled, true),
  }
}

export function actionBlocked(flags: PlatformFlags, action: GatedAction, role: string | undefined): boolean {
  if (role === 'admin') return false
  return !flags[action]
}

export const PAUSED_COPY: Record<GatedAction, string> = {
  referralRequests: 'New referral requests are paused for now. Your existing requests are unaffected.',
  jobPostings: 'Posting new jobs is paused for now. Your existing jobs stay live.',
  messaging: 'Messaging is paused for now. You can still read your conversations.',
}
