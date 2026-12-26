import * as React from 'react'
import { cn } from '@/lib/utils'

export interface SegmentedTab<K extends string = string> {
  key: K
  label: React.ReactNode
  count?: number
  icon?: React.ComponentType<{ className?: string }>
}

interface SegmentedTabsProps<K extends string> {
  label: string
  tabs: ReadonlyArray<SegmentedTab<K>>
  value: K
  onChange: (key: K) => void
  variant?: 'segmented' | 'pill'
  stretch?: boolean
  className?: string
}

const listClass = {
  segmented: 'flex min-h-[46px] items-center gap-1 overflow-x-auto rounded-lg border border-border bg-muted/50 p-1',
  pill: '-mx-1 flex gap-1 overflow-x-auto px-1 pb-1',
}

const tabClass = {
  segmented: 'focus-ring tap-target relative flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-all',
  pill: 'focus-ring tap-target relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors',
}

const stateClass = {
  segmented: { on: 'bg-background text-foreground shadow-sm', off: 'text-muted-foreground hover:text-foreground' },
  pill: { on: 'border-primary/40 bg-primary/10 text-foreground', off: 'border-[hsl(var(--surface-border))] text-muted-foreground hover:text-foreground' },
}

const countClass = {
  segmented: 'ml-1 rounded-md border border-border px-1.5 py-0.5 text-xs font-medium tabular-nums',
  pill: 'font-mono text-[11px] tabular-nums text-muted-foreground',
}

export function SegmentedTabs<K extends string>({ label, tabs, value, onChange, variant = 'segmented', stretch = false, className }: SegmentedTabsProps<K>) {
  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const index = tabs.findIndex((t) => t.key === value)
    const next = tabs[(index + step + tabs.length) % tabs.length]
    onChange(next.key)
    const list = e.currentTarget.parentElement
    requestAnimationFrame(() => list?.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus())
  }
  return (
    <div role="tablist" aria-label={label} className={cn(listClass[variant], className)}>
      {tabs.map((t) => {
        const active = t.key === value
        const Icon = t.icon
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.key)}
            onKeyDown={onKeyDown}
            className={cn(tabClass[variant], stretch && 'flex-1 justify-center', active ? stateClass[variant].on : stateClass[variant].off)}
          >
            {Icon && <Icon className="h-3.5 w-3.5" />}
            {t.label}
            {t.count !== undefined && <span className={countClass[variant]}>{t.count}</span>}
          </button>
        )
      })}
    </div>
  )
}
