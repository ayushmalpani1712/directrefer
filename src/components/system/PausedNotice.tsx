import { PauseCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PAUSED_COPY, type GatedAction } from '@/lib/platformFlags'

export function PausedNotice({ action, className }: { action: GatedAction; className?: string }) {
  return (
    <div role="status" className={cn('flex items-start gap-2.5 rounded-field border border-warning/30 bg-warning/10 px-3 py-2.5 text-sm text-foreground', className)}>
      <PauseCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
      <p>{PAUSED_COPY[action]}</p>
    </div>
  )
}
