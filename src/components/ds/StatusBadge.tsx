import { cn } from '@/lib/utils'
import { statusLabel, statusTone, type StatusTone } from '@/lib/statusLabels'

export { statusLabel }
import type { ReferralStatus } from '@/data/constants'
import type { ApplicationStatus } from '@/lib/v2/applications'

export type BadgeStatus = ReferralStatus | ApplicationStatus | 'active' | 'paused' | 'draft' | 'pending' | 'approved' | 'suspended'

const TONE: Record<StatusTone, string> = {
  neutral: 'bg-muted text-muted-foreground ring-foreground/10',
  info: 'bg-info/10 text-info ring-info/20',
  progress: 'bg-primary/10 text-primary ring-primary/20',
  success: 'bg-success/10 text-success ring-success/20',
  warning: 'bg-warning/10 text-warning ring-warning/25',
  danger: 'bg-error/10 text-error ring-error/20',
}

export function StatusBadge({ status, size = 'md', className }: { status: BadgeStatus | string; size?: 'sm' | 'md'; className?: string }) {
  const meta = { label: statusLabel(status), tone: statusTone(status) }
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
