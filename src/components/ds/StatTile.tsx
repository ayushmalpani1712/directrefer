import * as React from 'react'
import { Link } from 'react-router'
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

interface StatTileProps {
  label: string
  value: React.ReactNode
  hint?: React.ReactNode
  icon?: LucideIcon
  href?: string
  className?: string
  delta?: number
}

export function StatTile({ label, value, hint, icon: Icon, href, className, delta }: StatTileProps) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-[13px] text-muted-foreground">{label}</p>
        {Icon && <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <p className="tabular text-2xl font-semibold tracking-tight text-foreground">{value}</p>
        {delta !== undefined && (
          <span
            role="img"
            aria-label={`${delta >= 0 ? 'Up' : 'Down'} ${Math.abs(delta)}%`}
            className={cn('inline-flex items-center gap-0.5 text-xs tabular-nums', delta >= 0 ? 'text-v3-ok' : 'text-v3-bad')}
          >
            {delta >= 0 ? <ArrowUpRight className="size-3" aria-hidden /> : <ArrowDownRight className="size-3" aria-hidden />}
            {Math.abs(delta)}%
          </span>
        )}
      </div>
      {hint && <p className="mt-0.5 truncate text-xs text-muted-foreground">{hint}</p>}
    </>
  )
  const cls = cn('surface block p-4 md:p-5', href && 'surface-interactive focus-ring', className)
  return href ? <Link to={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>
}

export function StatGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('grid grid-cols-2 gap-3 lg:grid-cols-4', className)}>{children}</div>
}
