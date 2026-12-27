import * as React from 'react'
import { Search, X } from 'lucide-react'
import { LIST_CARD, LIST_STACK, Skeleton } from '@/components/ds'
import { normalizeSkills } from '@/lib/skills'
import { cn } from '@/lib/utils'

export const Chip = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }>(
  function Chip({ active, className, children, ...props }, ref) {
    return (
      <button
        ref={ref}
        type="button"
        className={cn(
          'focus-ring tap-target relative inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[13px] font-medium transition-colors duration-150',
          active
            ? 'border-primary/40 bg-primary/[0.08] text-foreground'
            : 'border-[hsl(var(--surface-border))] bg-transparent text-muted-foreground hover:border-foreground/20 hover:text-foreground',
          className,
        )}
        {...props}
      >
        {children}
      </button>
    )
  },
)

export function ChipCount({ n }: { n: number }) {
  return <span className="font-mono text-xs font-semibold tabular-nums text-primary">{n}</span>
}

export function PeopleSearchBar({
  search, onSearch, placeholder, sort, children, count, noun, anyActive, onClear,
}: {
  search: string
  onSearch: (value: string) => void
  placeholder: string
  sort: React.ReactNode
  children?: React.ReactNode
  count?: number
  noun: [string, string]
  anyActive: boolean
  onClear: () => void
}) {
  return (
    <div className="sticky top-[calc(var(--header-height)+env(safe-area-inset-top))] z-20 -mx-4 bg-background px-4 py-3 md:-mx-5 md:px-5 md:top-[var(--header-height)] lg:-mx-7 lg:px-7">
      <div className="flex items-center gap-2.5">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
            className="h-[46px] w-full rounded-full border border-[hsl(var(--surface-border))] bg-card pl-11 pr-11 text-[15px] text-foreground text-ellipsis outline-none placeholder:text-ellipsis transition-[border-color,box-shadow] duration-150 placeholder:text-muted-foreground hover:border-foreground/15 focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
          {search && (
            <button type="button" onClick={() => onSearch('')} className="focus-ring absolute right-1 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:text-foreground" aria-label="Clear search">
              <X className="size-4" />
            </button>
          )}
        </div>
        {sort}
      </div>
      <div className="mt-2.5 flex items-center gap-3">
        <div className="-mx-1 flex min-w-0 flex-1 items-center gap-2 overflow-x-auto px-1 py-0.5 scrollbar-none" role="group" aria-label="Filters">
          {children}
        </div>
        {count !== undefined && (
          <p className="shrink-0 text-[13px] text-muted-foreground" aria-live="polite">
            <span className="font-mono font-semibold tabular-nums text-foreground">{count}</span> {count === 1 ? noun[0] : noun[1]}
          </p>
        )}
        {anyActive && (
          <button type="button" onClick={onClear} className="focus-ring tap-target relative shrink-0 rounded-md px-1.5 py-1 text-[13px] font-medium text-primary hover:underline">
            Clear
          </button>
        )}
      </div>
    </div>
  )
}

export function SkillTags({
  skills, max = 3, highlight, wrap = false, oneRow = false, label = 'Skills', className,
}: { skills: string[]; max?: number; highlight?: Set<string>; wrap?: boolean; oneRow?: boolean; label?: string; className?: string }) {
  const list = React.useMemo(() => normalizeSkills(skills), [skills])
  if (list.length === 0) return null
  const shown = list.slice(0, max)
  const hidden = list.slice(max)
  return (
    <ul className={cn('flex min-w-0 gap-1.5', oneRow ? 'flex-nowrap overflow-hidden' : 'flex-wrap', className)} aria-label={label}>
      {shown.map((s) => (
        <li
          key={s}
          title={s}
          className={cn(
            'inline-flex h-[22px] max-w-[9rem] items-center rounded-md border px-2 text-xs',
            wrap && 'max-w-full',
            oneRow && 'min-w-[3rem] shrink',
            highlight?.has(s.toLowerCase()) ? 'border-primary/40 text-primary' : 'border-[hsl(var(--surface-border))] text-muted-foreground',
          )}
        >
          <span className="truncate">{s}</span>
        </li>
      ))}
      {hidden.length > 0 && (
        <li title={hidden.join(', ')} className="inline-flex h-[22px] shrink-0 items-center font-mono text-xs tabular-nums text-muted-foreground">
          +{hidden.length}<span className="sr-only"> more</span>
        </li>
      )}
    </ul>
  )
}

export function RowSkeletons({ rows = 6 }: { rows?: number }) {
  return (
    <div className={LIST_STACK} aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className={cn(LIST_CARD, 'flex items-center gap-3.5 px-4 py-4')}>
          <Skeleton className="size-10 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2"><Skeleton className="h-4 w-40 max-w-[60%]" /><Skeleton className="h-3 w-64 max-w-[85%]" /></div>
          <Skeleton className="hidden h-5 w-40 lg:block" />
          <Skeleton className="h-8 w-20" />
        </div>
      ))}
    </div>
  )
}
