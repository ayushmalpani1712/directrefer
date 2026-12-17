import * as React from 'react'
import { Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { fieldControlClass } from './Field'

export interface FilterChip {
  key: string
  label: string
  active: boolean
  onToggle: () => void
  count?: number
}

interface FilterBarProps {
  search: string
  onSearch: (value: string) => void
  placeholder?: string
  chips?: FilterChip[]
  count?: number
  noun?: [string, string]
  onClear?: () => void
  trailing?: React.ReactNode
  sticky?: boolean
  className?: string
}

export function FilterBar({ search, onSearch, placeholder = 'Search', chips = [], count, noun = ['result', 'results'], onClear, trailing, sticky = true, className }: FilterBarProps) {
  const anyActive = search.trim().length > 0 || chips.some((c) => c.active)
  return (
    <div className={cn(sticky && 'sticky top-[calc(var(--header-height)+env(safe-area-inset-top))] z-20 -mx-4 bg-background/85 px-4 py-3 backdrop-blur-md md:top-[var(--header-height)] md:-mx-8 md:px-8', className)}>
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
            className={cn(fieldControlClass, 'h-11 pl-10 pr-10')}
          />
          {search && (
            <button type="button" onClick={() => onSearch('')} className="focus-ring absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:text-foreground" aria-label="Clear search">
              <X className="size-4" />
            </button>
          )}
        </div>
        {trailing}
      </div>
      {(chips.length > 0 || count !== undefined) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-2 md:flex-nowrap">
          <div className="-mx-1 flex min-w-0 basis-full gap-2 overflow-x-auto px-1 pb-0.5 scrollbar-none md:basis-auto md:flex-1" role="group" aria-label="Filters">
            {chips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                aria-pressed={chip.active}
                onClick={chip.onToggle}
                className={cn(
                  'focus-ring tap-target relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors duration-fast',
                  chip.active
                    ? 'border-primary/50 bg-primary/15 text-foreground'
                    : 'border-[hsl(var(--surface-border))] bg-[hsl(var(--surface))] text-muted-foreground hover:text-foreground',
                )}
              >
                {chip.label}
                {chip.count !== undefined && <span className="font-mono text-[11px] tabular-nums opacity-70">{chip.count}</span>}
              </button>
            ))}
          </div>
          {count !== undefined && (
            <p className="shrink-0 text-xs text-muted-foreground" aria-live="polite">
              <span className="font-mono tabular-nums">{count}</span> {count === 1 ? noun[0] : noun[1]}
            </p>
          )}
          {anyActive && onClear && (
            <button type="button" onClick={onClear} className="focus-ring shrink-0 rounded-md px-2 py-1 text-xs font-medium text-primary hover:underline">
              Clear
            </button>
          )}
        </div>
      )}
    </div>
  )
}
