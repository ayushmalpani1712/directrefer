import { PauseCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PAUSED_COPY, type GatedAction } from '@/lib/platformFlags'

export function PausedNotice({ action, className }: { action: GatedAction; className?: string }) {
  return (
    <div role="status" className={cn('flex items-start gap-2.5 rounded-xl border border-v3-line bg-v3-warn-soft px-4 py-3 text-sm text-foreground', className)}>
      <PauseCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
      <p>{PAUSED_COPY[action]}</p>
    </div>
  )
}
