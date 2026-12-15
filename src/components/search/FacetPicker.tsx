import { useId, useMemo, useState } from 'react'
import { Check, Search } from 'lucide-react'
import { cn } from '@/lib/utils'

export function FacetPicker({
  title, options, selected, onChange, limit = 8,
}: { title: string; options: { value: string; count?: number }[]; selected: string[]; onChange: (next: string[]) => void; limit?: number }) {
  const id = useId()
  const [q, setQ] = useState('')
  const [all, setAll] = useState(false)
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const base = needle ? options.filter((o) => o.value.toLowerCase().includes(needle)) : options
    const picked = base.filter((o) => selected.includes(o.value))
    const rest = base.filter((o) => !selected.includes(o.value))
    const merged = [...picked, ...rest]
    return all || needle ? merged : merged.slice(0, Math.max(limit, picked.length))
  }, [options, selected, q, all, limit])
  const toggle = (v: string) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v])

  if (options.length === 0) return null
  return (
    <fieldset aria-labelledby={`${id}-t`}>
      <div className="mb-2 flex items-center justify-between">
        <legend id={`${id}-t`} className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</legend>
        {selected.length > 0 && (
          <button type="button" onClick={() => onChange([])} className="focus-ring rounded text-xs text-primary hover:underline">Clear</button>
        )}
      </div>
      {options.length > limit && (
        <div className="relative mb-2">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`Search ${title.toLowerCase()}`}
            aria-label={`Search ${title.toLowerCase()}`}
            className="focus-ring h-9 w-full rounded-field border border-[hsl(var(--surface-border))] bg-transparent pl-8 pr-2 text-sm placeholder:text-muted-foreground"
          />
        </div>
      )}
      <ul className="space-y-0.5">
        {shown.map((o) => {
          const on = selected.includes(o.value)
          return (
            <li key={o.value}>
              <label className={cn('flex min-h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-[hsl(var(--surface-hover))]', on && 'text-foreground')}>
                <input type="checkbox" className="peer sr-only" checked={on} onChange={() => toggle(o.value)} />
                <span className={cn('flex size-4 shrink-0 items-center justify-center rounded border peer-focus-visible:ring-2 peer-focus-visible:ring-primary/60', on ? 'border-primary bg-primary text-white' : 'border-foreground/25')} aria-hidden>
                  {on && <Check className="size-3" strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1 truncate">{o.value}</span>
                {o.count !== undefined && <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{o.count}</span>}
              </label>
            </li>
          )
        })}
      </ul>
      {!q && options.length > limit && (
        <button type="button" onClick={() => setAll((v) => !v)} className="focus-ring mt-1 rounded px-2 text-xs text-primary hover:underline">
          {all ? 'Show fewer' : `Show all ${options.length}`}
        </button>
      )}
    </fieldset>
  )
}

export function facetOptions(values: (string | undefined | null)[]): { value: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const v of values) {
    const s = v?.trim()
    if (s) counts.set(s, (counts.get(s) ?? 0) + 1)
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([value, count]) => ({ value, count }))
}
