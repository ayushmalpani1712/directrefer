import { useState } from 'react'
import { Link } from 'react-router'
import { CheckCircle2, Circle, ChevronRight } from 'lucide-react'
import { Surface } from '@/components/ds'
import { onboardingFor, type OnboardingData } from '@/lib/onboarding'
import type { Role } from '@/data/constants'
import { cn } from '@/lib/utils'

function hiddenKey(role: Role) {
  return `dr_onboarding_hidden_${role}`
}

export function OnboardingChecklist({ role, data, className, compact = false }: { role: Role; data: OnboardingData; className?: string; compact?: boolean }) {
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(hiddenKey(role)) === '1'
    } catch {
      return false
    }
  })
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

  if (compact) {
    const left = items.filter((i) => !i.done)
    const r = 22
    const c = 2 * Math.PI * r
    return (
      <Surface as="section" aria-labelledby="onboarding-title" className={className}>
        <div className="flex items-center gap-4">
          <div className="relative size-14 shrink-0" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Setup progress">
            <svg viewBox="0 0 56 56" className="size-14 -rotate-90" aria-hidden>
              <circle cx="28" cy="28" r={r} fill="none" stroke="hsl(0 0% 100% / 0.08)" strokeWidth="5" />
              <circle cx="28" cy="28" r={r} fill="none" stroke="hsl(var(--primary))" strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} className="transition-[stroke-dashoffset] duration-slow ease-out drop-shadow-[0_0_6px_hsl(var(--primary)/0.6)]" />
            </svg>
            <span className="tabular absolute inset-0 flex items-center justify-center text-xs font-bold">{pct}%</span>
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="onboarding-title" className="font-display text-[17px] font-semibold tracking-[-0.015em]">Finish setting up</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">{done} of {items.length} done</p>
          </div>
          <button type="button" onClick={hide} className="focus-ring self-start rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-foreground">
            Hide
          </button>
        </div>
        <ul className="mt-4 space-y-1.5">
          {left.map((item) => (
            <li key={item.id}>
              <Link to={item.href} className="focus-ring group flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5 transition-colors hover:border-primary/30 hover:bg-primary/[0.06]">
                <Circle className="size-4 shrink-0 text-primary" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{item.label}</span>
                  <span className="block truncate text-xs text-muted-foreground">{item.hint}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </Surface>
    )
  }

  return (
    <Surface as="section" aria-labelledby="onboarding-title" className={className}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="onboarding-title" className="text-base font-semibold">Finish setting up</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{done} of {items.length} done</p>
        </div>
        <button type="button" onClick={hide} className="focus-ring rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-foreground">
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
        {items.map((item) => (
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
    </Surface>
  )
}
