import { cn } from '@/lib/utils'
import { statusLabel, statusTone, type StatusTone } from '@/lib/statusLabels'

export { statusLabel }
import type { ReferralStatus } from '@/data/constants'
import type { ApplicationStatus } from '@/lib/v2/applications'

export type BadgeStatus = ReferralStatus | ApplicationStatus | 'active' | 'paused' | 'draft' | 'pending' | 'approved' | 'suspended'

const TONE: Record<StatusTone, string> = {
  neutral: 'text-muted-foreground ring-foreground/15',
  info: 'text-foreground ring-foreground/15',
  progress: 'text-primary ring-primary/30',
  success: 'text-success ring-success/30',
  warning: 'text-warning ring-warning/35',
  danger: 'text-error ring-error/30',
}

export function StatusBadge({ status, size = 'md', className, label }: { status: BadgeStatus | string; size?: 'sm' | 'md'; className?: string; label?: string }) {
  const meta = { label: label ?? statusLabel(status), tone: statusTone(status) }
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full font-medium ring-1 ring-inset',
        size === 'sm' ? 'px-2 py-0.5 text-2xs' : 'px-2.5 py-[3px] text-xs',
        TONE[meta.tone],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {meta.label}
    </span>
  )
}
