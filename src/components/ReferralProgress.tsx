import { PIPELINE_STAGES } from '@/data/constants'
import { cn } from '@/lib/utils'

export function progressStep(stage: string): number {
  const i = PIPELINE_STAGES.findIndex((s) => s.key === stage)
  return Math.max(0, i) + 1
}

export function ReferralProgress({ stage, className }: { stage: string; className?: string }) {
  const step = progressStep(stage)
  const total = PIPELINE_STAGES.length
  return (
    <div className={cn('mt-3', className)}>
      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
        <span className="font-semibold uppercase tracking-wider">Your referral status</span>
        <span className="font-medium text-primary">{step} of {total}</span>
      </div>
      <div
        role="progressbar"
        aria-label="Your referral status"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={step}
        aria-valuetext={PIPELINE_STAGES[step - 1].label}
        className="mt-2 flex gap-1"
      >
        {PIPELINE_STAGES.map((s, i) => (
          <div key={s.key} className={cn('h-1.5 flex-1 rounded-full', i < step ? 'bg-primary' : 'bg-muted')} />
        ))}
      </div>
      <p className="mt-1.5 text-xs font-medium text-foreground">{PIPELINE_STAGES[step - 1].label}</p>
    </div>
  )
}
