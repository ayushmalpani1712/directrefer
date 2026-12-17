import type { ReactNode } from 'react'
import { ChevronDownIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Props {
  children?: ReactNode
  className?: string
}

export function Accordion({ children }: Props) {
  return <div data-slot="accordion">{children}</div>
}

export function AccordionItem({ children, className }: Props) {
  return <details data-slot="accordion-item" className={cn('border-b last:border-b-0', className)}>{children}</details>
}

export function AccordionTrigger({ children, className }: Props) {
  return (
    <summary className={cn('flex flex-1 cursor-pointer list-none items-start justify-between gap-4 rounded-md py-4 text-left text-sm font-medium', className)}>
      {children}
      <ChevronDownIcon className="text-muted-foreground pointer-events-none size-4 shrink-0 translate-y-0.5" />
    </summary>
  )
}

export function AccordionContent({ children, className }: Props) {
  return <div data-slot="accordion-content" className="overflow-hidden text-sm"><div className={cn('pt-0 pb-4', className)}>{children}</div></div>
}
