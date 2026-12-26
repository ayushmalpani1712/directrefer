import { useEffect, useState } from 'react'
import { ProfileSection, ProfileSheet } from '@/components/profile/ProfileShell'
import { Empty, Hint } from '@/pages/admin/Visitors'
import { fetchCompanyDemand, type CompanyDemandRow } from '@/lib/companyDemand'

export function CompanyDemand() {
  const [rows, setRows] = useState<CompanyDemandRow[] | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchCompanyDemand().then((r) => { if (!cancelled) setRows(r) })
    return () => { cancelled = true }
  }, [])

  if (!rows) return null
  return (
    <ProfileSheet>
      <ProfileSection title="Companies people asked for">
        <Hint>People searched Find professionals for these companies, found nobody, and asked for a referrer. Most wanted first.</Hint>
        {rows.length === 0 ? (
          <Empty>Nobody has asked for a company yet.</Empty>
        ) : (
          <ul className="divide-y divide-[hsl(var(--surface-border))]">
            {rows.map((row) => (
              <li key={row.company_name} className="flex items-baseline justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <span className="min-w-0 break-words text-sm font-medium">{row.company_name}</span>
                <span className="shrink-0 text-[13px] text-muted-foreground">
                  <span className="font-mono tabular-nums text-foreground">{row.people}</span> {Number(row.people) === 1 ? 'person' : 'people'}
                  {' · '}last {new Date(row.last_asked).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </ProfileSection>
    </ProfileSheet>
  )
}
