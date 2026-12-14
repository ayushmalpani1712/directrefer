import { Check, X } from 'lucide-react'
import { cn } from '@/lib/utils'

export type TimelineStepState = 'done' | 'current' | 'upcoming' | 'failed'

export interface TimelineStep {
  key: string
  label: string
  state: TimelineStepState
  at?: string
  by?: string
  detail?: string
}

export function Timeline({ steps, className }: { steps: TimelineStep[]; className?: string }) {
  return (
    <ol className={cn('relative', className)}>
      {steps.map((step, i) => {
        const last = i === steps.length - 1
        return (
          <li key={step.key} className="relative flex gap-3 pb-5 last:pb-0" aria-current={step.state === 'current' ? 'step' : undefined}>
            {!last && (
              <span
                className={cn('absolute left-[11px] top-6 h-[calc(100%-1.25rem)] w-px', step.state === 'done' ? 'bg-primary/50' : 'bg-foreground/10')}
                aria-hidden
              />
            )}
            <span
              className={cn(
                'relative z-10 mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full ring-1 ring-inset',
                step.state === 'done' && 'bg-primary text-white ring-primary',
                step.state === 'current' && 'bg-primary/15 text-primary ring-primary/50',
                step.state === 'upcoming' && 'bg-background text-muted-foreground ring-foreground/15',
                step.state === 'failed' && 'bg-error/15 text-error ring-error/40',
              )}
              aria-hidden
            >
              {step.state === 'done' && <Check className="size-3.5" strokeWidth={3} />}
              {step.state === 'failed' && <X className="size-3.5" strokeWidth={3} />}
              {step.state === 'current' && <span className="size-2 rounded-full bg-primary motion-safe:animate-pulse" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cn('text-sm font-medium', step.state === 'upcoming' ? 'text-muted-foreground' : 'text-foreground')}>
                {step.label}
                <span className="sr-only">
                  {step.state === 'done' ? ' (done)' : step.state === 'current' ? ' (current step)' : step.state === 'failed' ? ' (stopped)' : ' (not yet)'}
                </span>
              </p>
              {(step.at || step.by) && (
                <p className="mt-0.5 text-xs text-muted-foreground">{[step.at, step.by].filter(Boolean).join(' · ')}</p>
              )}
              {step.detail && <p className="mt-1 text-body-sm text-muted-foreground">{step.detail}</p>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
