import * as React from 'react'
import { Link } from 'react-router'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface HeroStat {
  label: string
  value: React.ReactNode
  hint?: React.ReactNode
  icon?: LucideIcon
  href?: string
}

interface DashboardHeroProps {
  title: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  stats?: HeroStat[]
  loading?: boolean
  className?: string
}

function today(): string {
  return new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
}

function StatCell({ stat, loading }: { stat: HeroStat; loading?: boolean }) {
  const Icon = stat.icon
  const body = (
    <>
      <span className="flex items-center justify-between gap-2 text-[13px] font-medium text-muted-foreground">
        {stat.label}
        {Icon && <Icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />}
      </span>
      {loading ? (
        <span className="mt-2.5 block h-7 w-12 animate-pulse rounded bg-white/[0.06]" aria-hidden />
      ) : (
        <span className="tabular mt-2 block text-[26px] font-semibold leading-none tracking-[-0.02em] text-foreground">{stat.value}</span>
      )}
      {stat.hint && <span className="mt-1.5 block truncate text-xs text-muted-foreground">{stat.hint}</span>}
    </>
  )
  const cls = 'block min-w-0 p-4 md:px-5'
  return stat.href ? (
    <Link to={stat.href} className={cn(cls, 'focus-ring transition-colors duration-fast hover:bg-white/[0.03]')}>{body}</Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}

export function DashboardHero({ title, description, actions, stats, loading, className }: DashboardHeroProps) {
  return (
    <section className={cn('space-y-5', className)} aria-labelledby="dashboard-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="mb-1.5 text-[13px] font-medium text-muted-foreground">{today()}</p>
          <h1 id="dashboard-title" className="text-[24px] font-semibold leading-tight tracking-[-0.022em] text-foreground text-balance md:text-[28px]">{title}</h1>
          {description && <p className="mt-1.5 max-w-xl text-[14.5px] leading-relaxed text-muted-foreground text-pretty">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {stats && stats.length > 0 && (
        <div className="surface grid grid-cols-2 overflow-hidden md:grid-cols-4 [&>*]:border-[hsl(var(--app-line))] [&>*:nth-child(odd)]:border-r md:[&>*]:border-r md:[&>*:last-child]:border-r-0 [&>*:nth-child(-n+2)]:border-b md:[&>*:nth-child(-n+2)]:border-b-0">
          {stats.map((s) => <StatCell key={s.label} stat={s} loading={loading} />)}
        </div>
      )}
    </section>
  )
}
