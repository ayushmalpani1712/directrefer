import { cn } from '@/lib/utils'
import { statusLabel, statusTone, type StatusTone } from '@/lib/statusLabels'

export { statusLabel }
import type { ReferralStatus } from '@/data/constants'
import type { ApplicationStatus } from '@/lib/v2/applications'

export type BadgeStatus = ReferralStatus | ApplicationStatus | 'active' | 'paused' | 'draft' | 'pending' | 'approved' | 'suspended'

const TONE: Record<StatusTone, string> = {
  neutral: 'text-muted-foreground',
  info: 'text-foreground',
  progress: 'text-v3-accent',
  success: 'text-v3-accent',
  warning: 'text-v3-warn',
  danger: 'text-v3-bad',
}

export function StatusBadge({ status, className, label }: { status: BadgeStatus | string; size?: 'sm' | 'md'; className?: string; label?: string }) {
  const meta = { label: label ?? statusLabel(status), tone: statusTone(status) }
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-medium tabular-nums',
        'text-xs',
        TONE[meta.tone],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {meta.label}
    </span>
  )
}
