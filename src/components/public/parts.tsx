import { useId, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export function PageIntro({ title, children, className }: { title: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={cn('in pb-14 pt-16 sm:pb-20 sm:pt-24', className)}>
      <h1 className="max-w-[20ch] text-[clamp(2.25rem,1.5rem+2.8vw,3.75rem)] font-semibold leading-[1.04] tracking-[-0.038em]">{title}</h1>
      {children && <div className="mt-6 max-w-[58ch] text-[1.1875rem] leading-[1.55] text-v3-mute">{children}</div>}
    </div>
  )
}

export function RowGroup({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="grid gap-x-16 gap-y-5 border-t border-v3-edge py-10 sm:py-14 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
      <h2 id={id} className="text-2xl font-semibold leading-tight tracking-[-0.024em]">{title}</h2>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

export function Row({ title, children, as: Tag = 'div' }: { title: ReactNode; children: ReactNode; as?: 'div' | 'li' }) {
  return (
    <Tag className="grid gap-x-10 gap-y-1 border-t border-v3-line py-5 first:border-t-0 first:pt-0 last:pb-0 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <h3 className="text-[1.0625rem] font-semibold tracking-[-0.01em]">{title}</h3>
      <div className="text-v3-mute">{children}</div>
    </Tag>
  )
}

export function Faqs({ items, openFirst = true }: { items: { q: string; a: string }[]; openFirst?: boolean }) {
  return (
    <div className="faq">
      {items.map((f, i) => (
        <details key={f.q} open={openFirst && i === 0}>
          <summary>{f.q}<ChevronDown className="icon" strokeWidth={1.75} aria-hidden /></summary>
          <p>{f.a}</p>
        </details>
      ))}
    </div>
  )
}
