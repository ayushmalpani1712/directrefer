import * as React from 'react'
import { AlertTriangle, RotateCw, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from './Button'

interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description?: React.ReactNode
  action?: React.ReactNode
  className?: string
  compact?: boolean
  illustration?: React.ReactNode
  bordered?: boolean
}

export function EmptyState({ icon: Icon, title, description, action, className, compact, illustration, bordered = true }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center', compact ? 'px-4 py-6' : cn('rounded-card px-6 py-14', bordered && 'border border-[hsl(var(--surface-border))]'), className)}>
      {illustration ? (
        <div className="mb-4">{illustration}</div>
      ) : Icon && (
        <div className={cn('flex items-center justify-center', compact ? 'mb-2.5' : 'mb-3.5')}>
          <Icon className={cn('size-[22px] text-muted-foreground')} aria-hidden />
        </div>
      )}
      <h3 className={cn('font-semibold tracking-tight text-foreground', 'text-[15px]')}>{title}</h3>
      {description && <p className={`max-w-sm text-sm leading-relaxed text-muted-foreground ${compact ? 'mt-1' : 'mt-1.5'}`}>{description}</p>}
      {action && <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  )
}

interface ErrorStateProps {
  title?: string
  message?: React.ReactNode
  onRetry: () => void
  retrying?: boolean
  className?: string
}

export function ErrorState({ title = 'Something went wrong', message = 'We couldn’t load this. Check your connection and try again.', onRetry, retrying, className }: ErrorStateProps) {
  return (
    <div role="alert" className={cn('flex flex-col items-center justify-center rounded-card border border-border px-6 py-12 text-center', className)}>
      <div className="mb-3.5">
        <AlertTriangle className="size-[22px] text-error" aria-hidden />
      </div>
      <h3 className="text-[15px] font-semibold tracking-tight text-foreground">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{message}</p>
      <Button variant="secondary" size="sm" className="mt-5" onClick={onRetry} loading={retrying}>
        {!retrying && <RotateCw aria-hidden />}
        Try again
      </Button>
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton-base rounded', className)} aria-hidden />
}

export function SkeletonRows({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn('space-y-3', className)} role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="surface flex items-center gap-3 p-4">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
      ))}
    </div>
  )
}

export function SkeletonTiles({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('grid grid-cols-2 gap-x-5 gap-y-5 border-y border-v3-line py-5 sm:flex sm:flex-wrap sm:gap-x-12', className)} role="status" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="w-24 space-y-2.5">
          <Skeleton className="h-6 w-12" />
          <Skeleton className="h-3 w-full" />
        </div>
      ))}
    </div>
  )
}
