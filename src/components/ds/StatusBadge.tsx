import { cn } from '@/lib/utils'
import { statusLabel, statusTone, type StatusTone } from '@/lib/statusLabels'

export { statusLabel }
import type { ReferralStatus } from '@/data/constants'
import type { ApplicationStatus } from '@/lib/v2/applications'

export type BadgeStatus = ReferralStatus | ApplicationStatus | 'active' | 'paused' | 'draft' | 'pending' | 'approved' | 'suspended'

const TONE: Record<StatusTone, string> = {
  neutral: 'bg-v3-raised text-v3-ink-2',
  info: 'bg-v3-raised text-v3-ink-2',
  progress: 'bg-v3-brand-soft text-v3-accent',
  success: 'bg-v3-ok-soft text-v3-ok',
  warning: 'bg-v3-warn-soft text-v3-warn',
  danger: 'bg-v3-bad-soft text-v3-bad',
}

export function StatusBadge({ status, className, label }: { status: BadgeStatus | string; size?: 'sm' | 'md'; className?: string; label?: string }) {
  const meta = { label: label ?? statusLabel(status), tone: statusTone(status) }
  return (
    <span
      className={cn(
        'inline-flex min-h-6 shrink-0 items-center justify-center whitespace-nowrap rounded-full px-2.5 text-[13px] font-medium leading-none tabular-nums',
        TONE[meta.tone],
        className,
      )}
    >
      {meta.label}
    </span>
  )
}
