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
    <header className={cn('mb-6 md:mb-8', className)}>
      {back && (
        <Link to={back.to} className="focus-ring mb-3 inline-flex items-center gap-1.5 rounded-md text-body-sm text-muted-foreground transition-colors duration-fast hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow && <p className="mb-1.5 text-[13px] font-medium text-muted-foreground">{eyebrow}</p>}
          <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.022em] text-foreground text-balance md:text-[28px]">{title}</h1>
          {description && <p className="mt-1.5 max-w-2xl text-[14.5px] leading-relaxed text-muted-foreground text-pretty">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  )
}
