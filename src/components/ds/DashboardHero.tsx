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
      <span className="flex items-center gap-2 text-body-sm font-medium text-muted-foreground">
        {Icon && <Icon className="size-4 text-primary" aria-hidden />}
        {stat.label}
      </span>
      {loading ? (
        <span className="mt-3 block h-9 w-16 animate-pulse rounded-lg bg-white/[0.06]" aria-hidden />
      ) : (
        <span className="tabular mt-2 block font-display text-[32px] font-bold leading-none tracking-[-0.035em] text-foreground md:text-[40px]">{stat.value}</span>
      )}
      {stat.hint && <span className="mt-2 block truncate text-xs text-muted-foreground">{stat.hint}</span>}
    </>
  )
  const cls = 'block min-w-0 px-5 py-5 md:px-6'
  return stat.href ? (
    <Link to={stat.href} className={cn(cls, 'focus-ring transition-colors duration-fast hover:bg-white/[0.035]')}>{body}</Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}

export function DashboardHero({ title, description, actions, stats, loading, className }: DashboardHeroProps) {
  return (
    <section className={cn('hero-panel relative overflow-hidden rounded-[28px]', className)} aria-labelledby="dashboard-title">
      <div className="hero-orb" aria-hidden />
      <div className="relative flex flex-col gap-6 p-6 md:flex-row md:items-end md:justify-between md:p-9">
        <div className="min-w-0">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-medium text-muted-foreground">
            <span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_theme(colors.emerald.400)]" aria-hidden />
            {today()}
          </p>
          <h1 id="dashboard-title" className="app-title font-display text-[32px] font-bold leading-[1.05] tracking-[-0.04em] text-balance md:text-[48px]">{title}</h1>
          {description && <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted-foreground text-pretty md:text-base">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {stats && stats.length > 0 && (
        <div className="relative grid grid-cols-2 border-t border-white/[0.07] md:grid-cols-4 [&>*]:border-white/[0.07] [&>*:nth-child(odd)]:border-r md:[&>*]:border-r md:[&>*:last-child]:border-r-0 [&>*:nth-child(-n+2)]:border-b md:[&>*:nth-child(-n+2)]:border-b-0">
          {stats.map((s) => <StatCell key={s.label} stat={s} loading={loading} />)}
        </div>
      )}
    </section>
  )
}
