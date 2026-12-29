import { useState } from 'react'
import { Link } from 'react-router'
import { CheckCircle2, Circle, ChevronRight, Sparkles } from 'lucide-react'
import { Button, Surface } from '@/components/ds'
import { SmartFill } from '@/components/SmartFill'
import { useOnboardingData } from '@/hooks/useOnboardingData'
import { onboardingFor, type OnboardingData } from '@/lib/onboarding'
import type { ProfileKind } from '@/data/constants'
import { ownsKind } from '@/lib/capabilities'
import { cn } from '@/lib/utils'

function hiddenKey(role: ProfileKind) {
  return `dr_onboarding_hidden_${role}`
}

export function OnboardingChecklist({ role, data, className }: { role: ProfileKind; data: OnboardingData; className?: string }) {
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(hiddenKey(role)) === '1'
    } catch {
      return false
    }
  })
  const [smartOpen, setSmartOpen] = useState(false)
  const real = useOnboardingData()
  const canImport = role !== 'recruiter' && ownsKind(real.realRole, real.role, role)
  const { items, pct, complete } = onboardingFor(role, data)
  if (hidden || complete || items.length === 0) return null
  const done = items.filter((i) => i.done).length

  const hide = () => {
    setHidden(true)
    try {
      localStorage.setItem(hiddenKey(role), '1')
    } catch {
      return
    }
  }

  return (
    <Surface as="section" aria-labelledby="onboarding-title" className={className}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="onboarding-title" className="text-base font-semibold">Finish setting up</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{done} of {items.length} done</p>
        </div>
        <button type="button" onClick={hide} className="tap-target focus-ring rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-foreground">
          Hide
        </button>
      </div>
      <div
        className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label="Setup progress"
      >
        <div className="h-full rounded-full bg-primary transition-[width] duration-slow ease-out" style={{ width: `${pct}%` }} />
      </div>
      <ul className="mt-4 divide-y divide-[hsl(var(--surface-border))]">
        {items.filter((item) => !item.done).map((item) => (
          <li key={item.id}>
            <Link
              to={item.href}
              className={cn(
                'focus-ring group -mx-2 flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-[hsl(var(--surface-hover))]',
                item.done && 'pointer-events-none',
              )}
              aria-disabled={item.done || undefined}
              tabIndex={item.done ? -1 : undefined}
            >
              {item.done
                ? <CheckCircle2 className="size-5 shrink-0 text-success" aria-hidden />
                : <Circle className="size-5 shrink-0 text-muted-foreground" aria-hidden />}
              <span className="min-w-0 flex-1">
                <span className={cn('block text-sm font-medium', item.done && 'text-muted-foreground line-through decoration-muted-foreground/40')}>
                  {item.label}
                  {item.done && <span className="sr-only"> (done)</span>}
                </span>
                {!item.done && <span className="block text-xs text-muted-foreground">{item.hint}</span>}
              </span>
              {!item.done && <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />}
            </Link>
          </li>
        ))}
      </ul>
      {canImport && (
        <>
          <Button
            type="button"
            variant="secondary"
            block
            className="mt-3"
            disabled={!real.loaded}
            onClick={() => {
              if (real.loaded) setSmartOpen(true)
            }}
          >
            <Sparkles aria-hidden />
            Fill from resume or LinkedIn
          </Button>
          {real.loaded && <SmartFill open={smartOpen} onOpenChange={setSmartOpen} />}
        </>
      )}
    </Surface>
  )
}
