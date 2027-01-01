import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react'
import { PublicFrame } from '@/components/public/PublicFrame'

type WithChildren = ReactElement<{ id?: string; className?: string; children?: ReactNode }>

function headingOf(section: WithChildren): string {
  const h2 = Children.toArray(section.props.children).find((c): c is WithChildren => isValidElement(c) && c.type === 'h2')
  return h2 ? Children.toArray(h2.props.children).join('') : ''
}

export function LegalFrame({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  const sections = Children.toArray(children).filter((c): c is WithChildren => isValidElement(c)).map((section, i) => ({ id: `section-${i + 1}`, title: headingOf(section), section }))
  return (
    <PublicFrame>
      <div className="in pb-10 pt-14 sm:pt-20">
        <h1 className="text-[clamp(2.25rem,1.5rem+2.8vw,3.5rem)] font-semibold leading-[1.04] tracking-[-0.038em]">{title}</h1>
        <p className="mt-4 text-v3-mute">{updated}</p>
      </div>
      <div className="in grid gap-x-16 gap-y-8 pb-28 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
        <nav aria-label="On this page" className="lg:border-t lg:border-v3-line lg:pt-6">
          <details className="rounded-xl border border-v3-line lg:hidden">
            <summary className="flex min-h-12 cursor-pointer items-center px-4 font-medium">On this page</summary>
            <ol className="px-4 pb-3">{sections.map((s) => <li key={s.id}><a href={`#${s.id}`} className="flex min-h-10 items-center text-[15px] text-v3-mute hover:text-v3-ink">{s.title}</a></li>)}</ol>
          </details>
          <ol className="sticky top-24 hidden max-h-[calc(100dvh-8rem)] overflow-y-auto lg:block">{sections.map((s) => <li key={s.id}><a href={`#${s.id}`} className="block rounded-sm py-1.5 text-[15px] leading-snug text-v3-mute hover:text-v3-ink">{s.title}</a></li>)}</ol>
        </nav>
        <div className="legal-text max-w-[68ch]">{sections.map(({ id, section }) => cloneElement(section, { key: id, id, className: 'space-y-3' }))}</div>
      </div>
    </PublicFrame>
  )
}
