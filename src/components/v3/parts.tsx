import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { CompanyLogo } from '@/components/CompanyLogo'

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  return ((parts[0][0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] ?? '' : '')).toUpperCase()
}

export function firstName(name: string | undefined, fallback: string): string {
  return name?.trim().split(/\s+/)[0] || fallback
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  return <span className={cn('avatar', className)} aria-hidden="true">{initials(name)}</span>
}

export function CompanyName({ name, logoUrl }: { name: string; logoUrl?: string | null }) {
  return <><CompanyLogo name={name} logoUrl={logoUrl} className="mx-1 align-[-3px]" />{name}</>
}

export function V3Page({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('v3', className)}>{children}</div>
  )
}

export function SkelRows({ count, label }: { count: number; label: string }) {
  return (
    <ul className="list" aria-busy="true" aria-label={label}>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="item flex items-center gap-3" aria-hidden="true">
          <span className="skel size-9 rounded-full" />
          <span className="flex-1">
            <span className="skel h-3 w-40" />
            <span className="skel mt-2 h-3 w-56 max-w-full" />
          </span>
          <span className="skel hidden h-10 w-40 sm:block" />
        </li>
      ))}
    </ul>
  )
}

export function Tick() {
  return (
    <svg viewBox="0 0 16 16" className="mr-1 inline size-3.5 -translate-y-px text-v3-accent" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <circle cx="8" cy="8" r="6.25" />
      <path d="m5.5 8.2 1.7 1.7 3.3-3.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function plural(n: number, one: string, many: string): string {
  return n === 1 ? `1 ${one}` : `${n} ${many}`
}
