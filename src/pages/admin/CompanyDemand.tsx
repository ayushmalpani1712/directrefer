import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ds'
import { ProfileSection, ProfileSheet } from '@/components/profile/ProfileShell'
import { Empty, Hint } from '@/pages/admin/Visitors'
import { fetchCompanyDemand, type CompanyDemandResult } from '@/lib/companyDemand'

export function CompanyDemand() {
  const [result, setResult] = useState<CompanyDemandResult | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setResult(await fetchCompanyDemand())
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const rows = result?.status === 'ok' ? result.rows : []

  return (
    <ProfileSheet>
      <ProfileSection title="Companies people asked for">
        <Hint>People searched Find professionals for these companies, found nobody, and asked for a referrer. Most wanted first.</Hint>
        <div className="min-h-[72px]" aria-busy={loading}>
          {!result ? (
            <Empty>Loading</Empty>
          ) : result.status === 'missing' ? (
            <Empty>This list is not set up in the database yet. Migration 117 adds it.</Empty>
          ) : result.status === 'denied' ? (
            <Empty>Only an admin account can read this list. Sign in again with your admin account if you see this.</Empty>
          ) : result.status === 'error' ? (
            <div className="flex flex-wrap items-center gap-3">
              <Empty>The list could not be loaded.</Empty>
              <Button variant="secondary" size="sm" onClick={() => void load()} loading={loading}><RefreshCw className="size-3.5" aria-hidden /> Try again</Button>
            </div>
          ) : rows.length === 0 ? (
            <Empty>Nobody has asked for a company yet. A request appears here as soon as someone taps “Request a referrer”.</Empty>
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
        </div>
      </ProfileSection>
    </ProfileSheet>
  )
}
