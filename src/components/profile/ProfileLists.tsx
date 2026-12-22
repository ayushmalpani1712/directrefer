import type { ReactNode } from 'react'
import { parseCertification, parseStoredLanguage, splitCertifications } from '@/lib/resumeLists'
import { displayCase } from '@/lib/displayCase'
import { cn } from '@/lib/utils'

export function CertificationList({ items }: { items: string[] }) {
  const certs = splitCertifications(items).map(parseCertification)
  return (
    <ul className="space-y-3 text-sm">
      {certs.map((c, i) => (
        <li key={`${c.title}-${i}`} className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 break-words font-medium">{displayCase(c.title)}</span>
          {c.issuer && (
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">{c.issuer}</span>
          )}
          {c.status && (
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-[11px] font-medium',
                c.status === 'In progress' ? 'bg-amber-500/10 text-amber-600' : 'bg-success/10 text-success',
              )}
            >
              {c.status}
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

export function LanguageTags({ items, empty }: { items: string[]; empty?: ReactNode }) {
  if (!items.length) return <>{empty ?? null}</>
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((raw, i) => {
        const l = parseStoredLanguage(raw)
        return (
          <li
            key={`${l.name}-${i}`}
            className="inline-flex items-center rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-foreground"
          >
            {l.name}
            {l.proficiency && <span className="text-muted-foreground">{` — ${l.proficiency}`}</span>}
          </li>
        )
      })}
    </ul>
  )
}
