import { useMemo, useState } from 'react'
import { normalizeSkills } from '@/lib/skills'
import { cn } from '@/lib/utils'

export const PROFILE_SKILL_CAP = 12

export function useChipCap<T>(items: T[], cap: number = PROFILE_SKILL_CAP) {
  const [open, setOpen] = useState(false)
  const hidden = Math.max(0, items.length - cap)
  return { shown: open ? items : items.slice(0, cap), hidden, open, toggle: () => setOpen((v) => !v) }
}

export function ChipCapToggle({ hidden, open, onToggle, noun = 'skills' }: { hidden: number; open: boolean; onToggle: () => void; noun?: string }) {
  if (hidden <= 0) return null
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-label={open ? `Show fewer ${noun}` : `Show ${hidden} more ${noun}`}
      className="focus-ring relative z-10 rounded-md px-1.5 py-0.5 text-xs font-medium leading-5 text-primary hover:underline"
    >
      {open ? 'Show less' : `+${hidden} more`}
    </button>
  )
}

const CHIP = 'inline-block rounded-full border px-2.5 py-0.5 text-xs leading-5'
const COMPACT = 'max-w-[11rem] truncate'
const FULL = 'max-w-full break-words'

export function SkillChips({
  skills,
  max = 4,
  expandable = false,
  highlight,
  className,
  label = 'Skills',
  wrap = false,
}: {
  skills: string[]
  max?: number
  expandable?: boolean
  highlight?: Set<string>
  className?: string
  label?: string
  wrap?: boolean
}) {
  const list = useMemo(() => normalizeSkills(skills), [skills])
  const [open, setOpen] = useState(false)
  if (list.length === 0) return null

  const shown = open ? list : list.slice(0, max)
  const hidden = list.slice(max)

  return (
    <ul className={cn('flex flex-wrap gap-1.5', className)} aria-label={label}>
      {shown.map((s) => {
        const on = highlight?.has(s.toLowerCase())
        return (
          <li key={s} title={s} className={cn(CHIP, wrap ? FULL : COMPACT, on ? 'border-primary/30 text-primary' : 'border-[hsl(var(--surface-border))] text-muted-foreground')}>{s}</li>
        )
      })}
      {hidden.length > 0 && (
        <li className="inline-flex">
          {expandable ? (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-label={open ? 'Show fewer skills' : `Show ${hidden.length} more skills`}
              className="focus-ring relative z-10 rounded-md px-1.5 py-0.5 text-xs font-medium leading-5 text-primary hover:underline"
            >
              {open ? 'Show less' : `+${hidden.length} more`}
            </button>
          ) : (
            <span title={hidden.join(', ')} className="px-1 py-0.5 text-xs leading-5 text-muted-foreground">+{hidden.length} more</span>
          )}
        </li>
      )}
    </ul>
  )
}

export function ExpandableText({ text, lines = 4, threshold = 280, className }: { text: string; lines?: 3 | 4 | 6; threshold?: number; className?: string }) {
  const [open, setOpen] = useState(false)
  const long = text.length > threshold
  const clamp = { 3: 'line-clamp-3', 4: 'line-clamp-4', 6: 'line-clamp-6' }[lines]
  return (
    <div className={className}>
      <p className={cn('whitespace-pre-line break-words text-sm leading-relaxed text-foreground/90', long && !open && clamp)}>{text}</p>
      {long && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="focus-ring mt-1.5 rounded text-sm font-medium text-primary hover:underline"
        >
          {open ? 'Show less' : 'Show more'}
        </button>
      )}
    </div>
  )
}
