import { createContext, useContext, type ReactNode } from 'react'
import { Lock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Switch } from '@/components/ui/switch'
import type { SaveState } from '@/hooks/useToggleSave'

export function tidyDescription(text: string): string {
  return text.replace(/\s+•\s+/g, '\n• ').trim()
}

export function yearsLabel(years: number | null | undefined): string | null {
  if (!years || years <= 0) return null
  return `${years} year${years === 1 ? '' : 's'} experience`
}

const ProfileSheetContext = createContext(false)

export function ProfilePage({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mx-auto w-full max-w-[1120px] space-y-6', className)}>{children}</div>
}

export function ProfileHero({
  avatar,
  title,
  subtitle,
  badges,
  meta,
  actions,
  id,
}: {
  avatar: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  badges?: ReactNode
  meta?: ReactNode
  actions?: ReactNode
  id?: string
}) {
  return (
    <header id={id} className="flex scroll-mt-24 flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
      <div className="flex min-w-0 items-start gap-4 sm:gap-5">
        <div className="shrink-0">{avatar}</div>
        <div className="min-w-0 pt-0.5">
          <h1 className="break-words text-[22px] font-semibold leading-tight tracking-tight sm:text-[25px]">{title}</h1>
          {subtitle && <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">{subtitle}</div>}
          {meta && <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-muted-foreground">{meta}</div>}
          {badges && <div className="mt-3 flex flex-wrap items-center gap-1.5">{badges}</div>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:justify-end">{actions}</div>}
    </header>
  )
}

export function ProfileStats({ items, loading = false }: { items: { label: string; value: ReactNode; hint?: ReactNode }[]; loading?: boolean }) {
  if (items.length === 0) return null
  const spread = items.length === 3 || items.length === 4
  return (
    <dl className={cn('gap-y-4 border-y border-[hsl(var(--surface-border))] py-4 sm:flex sm:flex-wrap sm:justify-start sm:gap-x-12', spread ? 'flex justify-between gap-x-3' : 'grid grid-cols-2 gap-x-6')}>
      {items.map((item) => (
        <div key={item.label} className={cn('min-w-0', spread && 'flex flex-col-reverse justify-end gap-1.5 max-sm:text-center max-sm:first:text-left max-sm:last:text-right sm:block')}>
          <dt className="text-xs leading-tight text-muted-foreground">{item.label}</dt>
          <dd className={cn('font-mono text-lg font-semibold leading-none tabular-nums', spread ? 'sm:mt-1' : 'mt-1')} aria-busy={loading || undefined}>{loading ? <span className="text-muted-foreground">—</span> : item.value}</dd>
          {item.hint && <dd className={cn('mt-1.5 text-[11px] text-muted-foreground', spread && 'hidden sm:block')}>{item.hint}</dd>}
        </div>
      ))}
    </dl>
  )
}

export function ProfileColumns({ main, aside }: { main: ReactNode; aside?: ReactNode }) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-6">{main}</div>
      {aside && <aside className="flex min-w-0 flex-col gap-6">{aside}</aside>}
    </div>
  )
}

export function ProfileSheet({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <ProfileSheetContext.Provider value>
      <div className={cn('divide-y divide-[hsl(var(--surface-border))] overflow-hidden rounded-[24px] border border-[hsl(var(--surface-border))] bg-card empty:hidden', className)}>{children}</div>
    </ProfileSheetContext.Provider>
  )
}

export function ProfileSection({
  title,
  icon,
  action,
  empty,
  children,
  className,
}: {
  title: ReactNode
  icon?: ReactNode
  action?: ReactNode
  empty?: boolean
  children: ReactNode
  className?: string
}) {
  const inSheet = useContext(ProfileSheetContext)
  if (empty) return null
  return (
    <section className={cn(inSheet ? 'p-5 sm:p-6' : 'surface p-5 sm:p-6', className)}>
      <div className={cn('flex items-center justify-between gap-3', inSheet ? 'mb-4' : 'mb-3')}>
        <h2 className={cn('flex min-w-0 items-center gap-2 font-semibold text-foreground', inSheet ? 'text-[15px] tracking-tight' : 'text-sm')}>{icon}{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function ProfileTimeline({ items }: { items: { title?: string; sub?: string; period?: string; body?: ReactNode }[] }) {
  return (
    <ol className="space-y-6">
      {items.map((item, i) => (
        <li key={i} className="grid gap-x-6 gap-y-1 sm:grid-cols-[10.5rem_minmax(0,1fr)]">
          <div className="pt-0.5 text-xs leading-5 tabular-nums text-muted-foreground">{item.period}</div>
          <div className="min-w-0">
            {item.title && <h3 className="break-words text-sm font-semibold text-foreground">{item.title}</h3>}
            {item.sub && <p className="break-words text-[13px] text-muted-foreground">{item.sub}</p>}
            {item.body}
          </div>
        </li>
      ))}
    </ol>
  )
}

export function ProfileFacts({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="space-y-2.5 text-[13px]">
      {items.map((item) => (
        <div key={item.label} className={cn(typeof item.value === 'string' && item.value.length > 32 ? 'space-y-0.5' : 'flex items-baseline justify-between gap-4')}>
          <dt className="shrink-0 text-muted-foreground">{item.label}</dt>
          <dd className={cn('min-w-0 break-words font-medium leading-relaxed text-foreground', !(typeof item.value === 'string' && item.value.length > 32) && 'text-right')}>{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function ProfileSkeleton() {
  return (
    <ProfilePage>
      <div className="flex items-start gap-5" aria-hidden>
        <div className="size-[72px] shrink-0 animate-pulse rounded-full bg-muted" />
        <div className="flex-1 space-y-3 pt-1">
          <div className="h-6 w-56 max-w-full animate-pulse rounded-full bg-muted" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded-full bg-muted" />
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]" aria-hidden>
        <div className="h-72 animate-pulse rounded-[24px] bg-muted" />
        <div className="h-48 animate-pulse rounded-[24px] bg-muted" />
      </div>
      <span className="sr-only" role="status">Loading profile</span>
    </ProfilePage>
  )
}

export function MetaItem({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return <span className="inline-flex min-w-0 items-center gap-1.5 [&>svg]:size-3.5 [&>svg]:shrink-0">{icon}<span className="truncate">{children}</span></span>
}

export function ProfileBadge({ tone = 'muted', children }: { tone?: 'muted' | 'success'; children: ReactNode }) {
  return (
    <span className={cn(
      'inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium [&>svg]:size-3',
      tone === 'success' ? 'border-success/30 text-success' : 'border-[hsl(var(--surface-border))] text-muted-foreground',
    )}>{children}</span>
  )
}

export function ProfilePanel({ children, className }: { children: ReactNode; className?: string }) {
  const inSheet = useContext(ProfileSheetContext)
  return <div className={cn('w-full p-5 sm:p-6', !inSheet && 'surface overflow-hidden', className)}>{children}</div>
}

export function ProfileEditor({ children }: { children: ReactNode }) {
  return <div className="rounded-[24px] border border-[hsl(var(--surface-border))] bg-card p-5 sm:p-6">{children}</div>
}

export function OwnerColumns({ main, rail, railAfter, railLabel, stickyRail = true }: { main: ReactNode; rail: ReactNode; railAfter?: ReactNode; railLabel: string; stickyRail?: boolean }) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0"><ProfileSheet>{main}</ProfileSheet></div>
      <aside
        aria-label={railLabel}
        className={cn(
          'flex min-w-0 flex-col gap-6',
          stickyRail && 'lg:sticky lg:top-[calc(var(--header-height)+1.5rem)] lg:max-h-[calc(100dvh-var(--header-height)-3rem)] lg:overflow-y-auto lg:overscroll-contain lg:[scrollbar-width:thin]',
        )}
      >
        <ProfileSheet>{rail}</ProfileSheet>
        {railAfter}
      </aside>
    </div>
  )
}

export function SettingRow({ id, title, description, children }: { id: string; title: ReactNode; description?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <label htmlFor={id} className="block cursor-pointer text-sm font-medium text-foreground">{title}</label>
        {description && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      <div className="shrink-0 pt-0.5">{children}</div>
    </div>
  )
}

export function SaveNote({ state, className }: { state: SaveState; className?: string }) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        'inline-block min-w-[58px] whitespace-nowrap text-right text-xs font-medium',
        state === 'saved' ? 'text-success' : state === 'failed' ? 'text-error' : 'text-muted-foreground',
        className,
      )}
    >
      {state === 'saved' ? 'Saved' : state === 'failed' ? 'Not saved' : state === 'saving' ? 'Saving…' : ''}
    </span>
  )
}

export function ToggleRow({ id, title, description, checked, onChange, state = 'idle', locked }: {
  id: string
  title: ReactNode
  description?: ReactNode
  checked: boolean
  onChange: (value: boolean) => void
  state?: SaveState
  locked?: ReactNode
}) {
  const noteId = `${id}-note`
  return (
    <div className="flex min-h-[64px] items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <label htmlFor={id} className={cn('block text-sm font-medium text-foreground', locked ? 'cursor-default' : 'cursor-pointer')}>{title}</label>
        <p id={noteId} className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
          {locked ? <><Lock className="mr-1 inline size-3 -translate-y-px" aria-hidden />{locked}</> : description}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2 pt-0.5">
        <SaveNote state={state} />
        <Switch id={id} checked={checked} disabled={!!locked || state === 'saving'} onCheckedChange={onChange} aria-describedby={noteId} />
      </div>
    </div>
  )
}

export function EditField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}

export const editInputClass = 'h-9 w-full rounded-field border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/20'
