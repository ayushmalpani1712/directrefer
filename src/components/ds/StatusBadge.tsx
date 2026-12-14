import { cn } from '@/lib/utils'
import type { ReferralStatus } from '@/types/domain'
import type { ApplicationStatus } from '@/lib/v2/applications'

type Tone = 'neutral' | 'info' | 'progress' | 'success' | 'warning' | 'danger'

export type BadgeStatus = ReferralStatus | ApplicationStatus | 'withdrawn' | 'active' | 'paused' | 'draft' | 'pending' | 'approved' | 'suspended'

const STATUS: Record<string, { label: string; tone: Tone }> = {
  requested: { label: 'Requested', tone: 'info' },
  under_review: { label: 'Under review', tone: 'progress' },
  accepted: { label: 'Accepted', tone: 'success' },
  declined: { label: 'Declined', tone: 'danger' },
  referral_submitted: { label: 'Referral submitted', tone: 'success' },
  application_submitted: { label: 'Applied', tone: 'success' },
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
  suspended: { label: 'Suspended', tone: 'danger' },
}

const TONE: Record<Tone, string> = {
  neutral: 'bg-muted text-muted-foreground ring-foreground/10',
  info: 'bg-info/10 text-info ring-info/20',
  progress: 'bg-primary/10 text-primary ring-primary/20',
  success: 'bg-success/10 text-success ring-success/20',
  warning: 'bg-warning/10 text-warning ring-warning/25',
  danger: 'bg-error/10 text-error ring-error/20',
}

export function statusLabel(status: string): string {
  return STATUS[status]?.label ?? status.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
}

export function StatusBadge({ status, size = 'md', className }: { status: BadgeStatus | string; size?: 'sm' | 'md'; className?: string }) {
  const meta = STATUS[status] ?? { label: statusLabel(status), tone: 'neutral' as Tone }
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full font-medium ring-1 ring-inset',
        size === 'sm' ? 'px-2 py-0.5 text-2xs' : 'px-2.5 py-1 text-xs',
        TONE[meta.tone],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {meta.label}
    </span>
  )
}
