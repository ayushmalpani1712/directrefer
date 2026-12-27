import * as React from 'react'
import { Link } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { cn } from '@/lib/utils'

interface PageHeaderProps {
  title: React.ReactNode
  description?: React.ReactNode
  eyebrow?: React.ReactNode
  actions?: React.ReactNode
  back?: { to: string; label: string }
  inBar?: boolean
  className?: string
}

export function PageHeader({ title, description, eyebrow, actions, back, inBar, className }: PageHeaderProps) {
  return (
    <header className={cn('mb-6 md:mb-8', className)}>
      {back && (
        <Link to={back.to} className="focus-ring mb-3 inline-flex items-center gap-1.5 rounded-md text-body-sm text-muted-foreground transition-colors duration-fast hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow && <p className="mb-1.5 text-2xs font-semibold uppercase tracking-[0.08em] text-primary">{eyebrow}</p>}
          <h1 className={cn('font-display text-[26px] font-bold leading-tight tracking-[-0.03em] text-foreground md:text-[30px]', inBar && '[.mobile-shell_&]:sr-only')}>{title}</h1>
          {description && <p className={cn('max-w-2xl text-[15px] leading-relaxed text-muted-foreground', inBar ? 'mt-1.5 [.mobile-shell_&]:mt-0' : 'mt-1.5')}>{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  )
}
