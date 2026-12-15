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
  className?: string
}

export function PageHeader({ title, description, eyebrow, actions, back, className }: PageHeaderProps) {
  return (
    <header className={cn('mb-7 md:mb-10', className)}>
      {back && (
        <Link to={back.to} className="focus-ring mb-3 inline-flex items-center gap-1.5 rounded-md text-body-sm text-muted-foreground transition-colors duration-fast hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow && (
            <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/[0.08] px-2.5 py-1 text-2xs font-semibold uppercase tracking-[0.1em] text-primary">
              <span className="size-1.5 rounded-full bg-primary shadow-[0_0_8px_hsl(var(--primary))]" aria-hidden />
              {eyebrow}
            </p>
          )}
          <h1 className="app-title font-display text-[30px] font-bold leading-[1.08] tracking-[-0.035em] text-balance md:text-[42px]">{title}</h1>
          {description && <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted-foreground text-pretty md:text-base">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  )
}
