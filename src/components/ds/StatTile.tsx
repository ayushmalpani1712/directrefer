import * as React from 'react'
import { Link } from 'react-router'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/utils'

type StatSize = 'md' | 'sm'

export interface StatItem {
  label: string
  value: React.ReactNode
  hint?: React.ReactNode
  href?: string
  linkLabel?: string
  title?: string
  delta?: number
}

interface StatTileProps extends StatItem {
  size?: StatSize
  loading?: boolean
  className?: string
}

const MOBILE_COLS: Record<number, string> = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4' }

export function StatTile({ label, value, hint, href, linkLabel, title, delta, size = 'md', loading = false, className }: StatTileProps) {
  return (
    <div className={cn('flex min-w-0 flex-col text-left', className)} title={title}>
      <dt className="order-2 mt-2 text-[13px] leading-tight text-v3-mute">{label}</dt>
      <dd className="order-1 flex items-baseline gap-2" aria-busy={loading || undefined}>
        <span className={cn('font-semibold leading-none tabular-nums text-foreground', size === 'sm' ? 'text-lg tracking-[-0.015em]' : 'text-2xl tracking-[-0.025em]')}>
          {loading ? <span className="text-muted-foreground">—</span> : href ? <Link to={href} className="tap-target focus-ring rounded-sm hover:text-v3-accent" aria-label={linkLabel}>{value}</Link> : value}
        </span>
        {delta !== undefined && !loading && (
          <span
            role="img"
            aria-label={`${delta >= 0 ? 'Up' : 'Down'} ${Math.abs(delta)}%`}
            className={cn('inline-flex items-center gap-0.5 text-xs tabular-nums', delta >= 0 ? 'text-v3-ok' : 'text-v3-bad')}
          >
            {delta >= 0 ? <ArrowUpRight className="size-3" aria-hidden /> : <ArrowDownRight className="size-3" aria-hidden />}
            {Math.abs(delta)}%
          </span>
        )}
      </dd>
      {hint && <dd className="order-3 mt-1 hidden text-[13px] leading-tight text-v3-mute sm:block">{hint}</dd>}
    </div>
  )
}

export function StatGrid({ children, className, band = false }: { children: React.ReactNode; className?: string; band?: boolean }) {
  const count = React.Children.toArray(children).length
  return (
    <dl className={cn('grid gap-x-5 gap-y-5 sm:flex sm:flex-wrap sm:gap-x-12', MOBILE_COLS[count] ?? 'grid-cols-2', band && 'border-y border-v3-line py-5', className)}>
      {children}
    </dl>
  )
}

export function Stats({ items, size = 'md', loading = false, band = false, className }: { items: StatItem[]; size?: StatSize; loading?: boolean; band?: boolean; className?: string }) {
  if (items.length === 0) return null
  return (
    <StatGrid band={band} className={className}>
      {items.map((item) => <StatTile key={item.label} {...item} size={size} loading={loading} />)}
    </StatGrid>
  )
}
