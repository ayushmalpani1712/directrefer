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
  segmented: 'flex items-center gap-6 overflow-x-auto border-b border-border',
  pill: '-mx-1 flex gap-1 overflow-x-auto px-1 pb-1',
}

const tabClass = {
  segmented: 'focus-ring relative -mb-px flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 text-[15px] font-medium transition-colors',
  pill: 'focus-ring tap-target relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors',
}

const stateClass = {
  segmented: { on: 'border-foreground text-foreground', off: 'border-transparent text-muted-foreground hover:text-foreground' },
  pill: { on: 'border-v3-ink bg-v3-ink text-white', off: 'border-v3-edge bg-v3-canvas text-v3-ink-2 hover:border-v3-field' },
}

const countClass = {
  segmented: 'inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-v3-raised px-1.5 text-xs font-medium tabular-nums text-v3-ink-2',
  pill: 'text-xs tabular-nums opacity-70',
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
