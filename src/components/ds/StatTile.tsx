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
        <p className="truncate text-[13px] font-medium text-muted-foreground">{label}</p>
        {Icon && <Icon className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden />}
      </div>
      <p className="tabular mt-2 text-[26px] font-semibold leading-none tracking-[-0.02em] text-foreground">{value}</p>
      {hint && <p className="mt-1.5 truncate text-xs text-muted-foreground">{hint}</p>}
    </>
  )
  const cls = cn('surface block p-4', href && 'surface-interactive focus-ring', className)
  return href ? <Link to={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>
}

export function StatGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('grid grid-cols-2 gap-3 lg:grid-cols-4', className)}>{children}</div>
}
