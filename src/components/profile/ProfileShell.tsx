import { createContext, useContext, type ReactNode } from 'react'
import { Lock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useCompactShell } from '@/hooks/use-mobile'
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
          <h1 className="break-words text-[26px] font-semibold leading-[1.12] tracking-[-0.03em] text-v3-ink sm:text-[34px]">{title}</h1>
          {subtitle && <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-base text-v3-ink-2">{subtitle}</div>}
          {meta && <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[15px] text-v3-mute">{meta}</div>}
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
    <dl className={cn('gap-y-4 border-y border-v3-line py-5 sm:flex sm:flex-wrap sm:justify-start sm:gap-x-14', spread ? 'flex justify-between gap-x-3' : 'grid grid-cols-2 gap-x-6')}>
      {items.map((item) => (
        <div key={item.label} className={cn('min-w-0', spread && 'flex flex-col-reverse justify-end gap-1.5 max-sm:text-center max-sm:first:text-left max-sm:last:text-right sm:block')}>
          <dt className="text-sm leading-tight text-v3-mute">{item.label}</dt>
          <dd className={cn('text-2xl font-semibold leading-none tracking-[-0.025em] tabular-nums', spread ? 'sm:mt-1' : 'mt-1')} aria-busy={loading || undefined}>{loading ? <span className="text-muted-foreground">—</span> : item.value}</dd>
          {item.hint && <dd className={cn('mt-1.5 text-[13px] text-v3-mute', spread && 'hidden sm:block')}>{item.hint}</dd>}
        </div>
      ))}
    </dl>
  )
}

export function ProfileColumns({ main, aside }: { main: ReactNode; aside?: ReactNode }) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
      <div className="flex min-w-0 flex-col gap-6">{main}</div>
      {aside && <aside className="flex min-w-0 flex-col gap-6">{aside}</aside>}
    </div>
  )
}

export function ProfileSheet({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <ProfileSheetContext.Provider value>
      <div className={cn('divide-y divide-[hsl(var(--surface-border))] overflow-hidden rounded-xl border border-v3-line bg-card shadow-xs empty:hidden', className)}>{children}</div>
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
        <h2 className={cn('flex min-w-0 items-center gap-2 font-semibold text-foreground', 'text-[17px] tracking-[-0.016em]')}>{icon}{title}</h2>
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
          <div className="pt-0.5 text-sm leading-5 tabular-nums text-v3-mute">{item.period}</div>
          <div className="min-w-0">
            {item.title && <h3 className="break-words text-base font-semibold text-v3-ink">{item.title}</h3>}
            {item.sub && <p className="break-words text-[15px] text-v3-mute">{item.sub}</p>}
            {item.body}
          </div>
        </li>
      ))}
    </ol>
  )
}

export function ProfileFacts({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="space-y-3 text-[15px]">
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
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8" aria-hidden>
        <div className="h-72 animate-pulse rounded-lg bg-muted" />
        <div className="h-48 animate-pulse rounded-lg bg-muted" />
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
      'inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium [&>svg]:size-3.5',
      tone === 'success' ? 'bg-v3-ok-soft text-v3-ok' : 'bg-v3-raised text-v3-ink-2',
    )}>{children}</span>
  )
}

export function ProfilePanel({ children, className }: { children: ReactNode; className?: string }) {
  const inSheet = useContext(ProfileSheetContext)
  return <div className={cn('w-full p-5 sm:p-6', !inSheet && 'surface overflow-hidden', className)}>{children}</div>
}

export function ProfileEditor({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-v3-line bg-v3-grey p-5 sm:p-6">{children}</div>
}

export function OwnerColumns({ main, rail, railAfter, railLabel, stickyRail = true }: { main: ReactNode; rail: ReactNode; railAfter?: ReactNode; railLabel: string; stickyRail?: boolean }) {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0">{main}</div>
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
        <label htmlFor={id} className="block cursor-pointer text-[15px] font-medium text-v3-ink">{title}</label>
        {description && <p className="mt-0.5 text-[15px] leading-relaxed text-v3-mute">{description}</p>}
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
        <label htmlFor={id} className={cn('block text-[15px] font-medium text-v3-ink', locked ? 'cursor-default' : 'cursor-pointer')}>{title}</label>
        <p id={noteId} className="mt-0.5 text-[15px] leading-relaxed text-v3-mute">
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
      <span className="mb-1.5 block text-sm font-medium text-v3-ink">{label}</span>
      {children}
    </label>
  )
}

export const editInputClass = 'h-11 w-full rounded-md border border-v3-field bg-v3-canvas px-3 text-base text-v3-ink outline-none transition-colors placeholder:text-v3-faint hover:border-v3-mute focus:border-v3-brand focus:outline focus:outline-1 focus:outline-v3-brand sm:text-[15px]'

export function ProfileTabs({ tabs, value, onChange, children }: { tabs: { value: string; label: string }[]; value: string; onChange: (value: string) => void; children: ReactNode }) {
  const compact = useCompactShell()
  return (
    <Tabs id="profile-tabs" value={value} onValueChange={onChange} orientation={compact ? 'horizontal' : 'vertical'} className="w-full scroll-mt-24 lg:grid lg:grid-cols-[152px_minmax(0,1fr)] lg:items-start lg:gap-8">
      <TabsList aria-label="Profile sections" className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b border-v3-line bg-transparent p-0 [scrollbar-width:none] lg:sticky lg:top-6 lg:flex-col lg:items-stretch lg:border-0 [&::-webkit-scrollbar]:hidden">
        {tabs.map((t) => (
          <TabsTrigger key={t.value} value={t.value} className="-mb-px h-11 flex-none shrink-0 justify-start whitespace-nowrap rounded-none border-0 border-b-2 border-transparent px-3 py-0 text-[15px] font-medium text-v3-mute transition-colors hover:text-v3-ink data-[state=active]:border-v3-ink data-[state=active]:bg-transparent data-[state=active]:text-v3-ink data-[state=active]:shadow-none lg:mb-0 lg:h-9 lg:rounded-md lg:border-b-0 lg:hover:bg-v3-grey lg:data-[state=active]:bg-v3-raised">{t.label}</TabsTrigger>
        ))}
      </TabsList>
      <div className="mt-5 min-w-0 lg:mt-0">{children}</div>
    </Tabs>
  )
}
