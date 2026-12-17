import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function tidyDescription(text: string): string {
  return text.replace(/\s+•\s+/g, '\n• ').trim()
}

export function yearsLabel(years: number | null | undefined): string | null {
  if (!years || years <= 0) return null
  return `${years} year${years === 1 ? '' : 's'} experience`
}

export function ProfilePage({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="min-h-screen bg-background px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className={cn('mx-auto w-full max-w-5xl space-y-5', className)}>{children}</div>
    </div>
  )
}

export function ProfileHero({
  bannerStyle,
  avatar,
  title,
  subtitle,
  badges,
  meta,
  actions,
}: {
  bannerStyle?: CSSProperties
  avatar: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  badges?: ReactNode
  meta?: ReactNode
  actions?: ReactNode
}) {
  return (
    <section className="surface overflow-hidden">
      <div className="relative h-16 sm:h-20" style={bannerStyle} aria-hidden>
        <div className="bg-grid absolute inset-0 opacity-20" />
      </div>
      <div className="px-5 pb-5 sm:px-6 sm:pb-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:gap-4">
            <div className="relative z-10 -mt-10 shrink-0 sm:-mt-12">{avatar}</div>
            <div className="min-w-0 sm:pb-0.5">
              <h1 className="break-words font-display text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
              {subtitle && <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">{subtitle}</div>}
              {badges && <div className="mt-2 flex flex-wrap items-center gap-1.5">{badges}</div>}
            </div>
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:justify-end">{actions}</div>}
        </div>
        {meta && <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-4 text-[13px] text-muted-foreground">{meta}</div>}
      </div>
    </section>
  )
}

export function ProfileColumns({ main, aside }: { main: ReactNode; aside?: ReactNode }) {
  return (
    <div className="grid items-start gap-5 lg:grid-cols-3">
      <div className="flex min-w-0 flex-col gap-5 lg:col-span-2">{main}</div>
      {aside && <aside className="flex min-w-0 flex-col gap-5">{aside}</aside>}
    </div>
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
  if (empty) return null
  return (
    <section className={cn('surface p-5 sm:p-6', className)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground">{icon}{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function MetaItem({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return <span className="inline-flex min-w-0 items-center gap-1.5 [&>svg]:size-3.5 [&>svg]:shrink-0">{icon}<span className="truncate">{children}</span></span>
}

export function ProfileBadge({ tone = 'muted', children }: { tone?: 'muted' | 'success'; children: ReactNode }) {
  return (
    <span className={cn(
      'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium [&>svg]:size-3',
      tone === 'success' ? 'border border-success/30 bg-success/10 text-success' : 'bg-muted text-muted-foreground',
    )}>{children}</span>
  )
}

export function OwnerColumns({ main, rail, railLabel, stickyRail = true }: { main: ReactNode; rail: ReactNode; railLabel: string; stickyRail?: boolean }) {
  return (
    <div className="grid items-start gap-5 lg:grid-cols-12">
      <div className="flex min-w-0 flex-col gap-5 lg:col-span-8">{main}</div>
      <aside
        aria-label={railLabel}
        className={cn(
          'flex min-w-0 flex-col gap-5 lg:col-span-4',
          stickyRail && 'lg:sticky lg:top-[calc(var(--header-height)+1.5rem)] lg:max-h-[calc(100dvh-var(--header-height)-3rem)] lg:overflow-y-auto lg:overscroll-contain lg:[scrollbar-width:thin]',
        )}
      >
        {rail}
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

export function EditField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}

export const editInputClass = 'h-9 w-full rounded-field border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/20'
