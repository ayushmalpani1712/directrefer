import * as React from 'react'
import { Link } from 'react-router'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

interface StatTileProps {
  label: string
  value: React.ReactNode
  hint?: React.ReactNode
  icon?: LucideIcon
  href?: string
  className?: string
}

export function StatTile({ label, value, hint, icon: Icon, href, className }: StatTileProps) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-body-sm font-medium text-muted-foreground">{label}</p>
        {Icon && (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-primary/[0.12] text-primary ring-1 ring-inset ring-primary/20" aria-hidden>
            <Icon className="size-4" />
          </span>
        )}
      </div>
      <p className="tabular mt-3 font-display text-[30px] font-bold leading-none tracking-[-0.03em] text-foreground md:text-[36px]">{value}</p>
      {hint && <p className="mt-2 truncate text-xs text-muted-foreground">{hint}</p>}
    </>
  )
  const cls = cn('surface stat-tile block p-4 md:p-5', href && 'surface-interactive focus-ring', className)
  return href ? <Link to={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>
}

export function StatGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('grid grid-cols-2 gap-3 lg:grid-cols-4', className)}>{children}</div>
}
