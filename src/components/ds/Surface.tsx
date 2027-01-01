import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

export const LIST_STACK = 'space-y-3'
export const LIST_CARD = 'overflow-hidden rounded-card border border-[hsl(var(--surface-border))] bg-card shadow-xs'

const surfaceVariants = cva('rounded-card', {
  variants: {
    tone: {
      default: 'surface',
      raised: 'surface-raised',
      plain: 'border border-[hsl(var(--surface-border))]',
      accent: 'rounded-card border border-v3-line bg-v3-canvas shadow-md',
    },
    padding: {
      none: '',
      sm: 'p-4',
      md: 'p-5 md:p-6',
      lg: 'p-6 md:p-8',
    },
    interactive: { true: 'surface-interactive focus-ring cursor-pointer' },
  },
  defaultVariants: { tone: 'default', padding: 'md' },
})

export interface SurfaceProps extends React.HTMLAttributes<HTMLElement>, VariantProps<typeof surfaceVariants> {
  as?: 'div' | 'section' | 'article' | 'li'
}

export function Surface({ as = 'div', tone, padding, interactive, className, ...props }: SurfaceProps) {
  return React.createElement(as, { className: cn(surfaceVariants({ tone, padding, interactive }), className), ...props })
}

export function SectionHeading({ title, description, action, className }: { title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('mb-4 flex justify-between gap-4', description ? 'items-end' : 'items-center', className)}>
      <div className="min-w-0">
        <h2 className="text-base font-semibold tracking-[-0.01em] text-foreground">{title}</h2>
        {description && <p className="mt-0.5 text-body-sm text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}
