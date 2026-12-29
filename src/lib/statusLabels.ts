export type StatusTone = 'neutral' | 'info' | 'progress' | 'success' | 'warning' | 'danger'

const STATUS: Record<string, { label: string; tone: StatusTone }> = {
  requested: { label: 'Requested', tone: 'info' },
  under_review: { label: 'Under review', tone: 'progress' },
  accepted: { label: 'Accepted', tone: 'success' },
  declined: { label: 'Declined', tone: 'danger' },
  referral_submitted: { label: 'Referral submitted', tone: 'success' },
  application_submitted: { label: 'Confirmed', tone: 'success' },
  interviewing: { label: 'Interviewing', tone: 'progress' },
  hired: { label: 'Offer', tone: 'success' },
  not_selected: { label: 'Not selected', tone: 'neutral' },
  closed: { label: 'Closed', tone: 'neutral' },
  expired: { label: 'Expired', tone: 'neutral' },
  withdrawn: { label: 'Withdrawn', tone: 'neutral' },
  submitted: { label: 'Submitted', tone: 'info' },
  screening: { label: 'Screening', tone: 'progress' },
  shortlisted: { label: 'Shortlisted', tone: 'success' },
  interview: { label: 'Interview', tone: 'warning' },
  offered: { label: 'Offered', tone: 'success' },
  rejected: { label: 'Not selected', tone: 'danger' },
  active: { label: 'Active', tone: 'success' },
  paused: { label: 'Paused', tone: 'warning' },
  draft: { label: 'Draft', tone: 'neutral' },
  pending: { label: 'Pending', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  paid: { label: 'Paid', tone: 'progress' },
  suspended: { label: 'Suspended', tone: 'danger' },
}

export function statusLabel(status: string): string {
  return STATUS[status]?.label ?? status.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
}

export function statusTone(status: string): StatusTone {
  return STATUS[status]?.tone ?? 'neutral'
}
