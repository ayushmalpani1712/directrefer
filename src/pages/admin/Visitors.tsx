import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ds'
import { ProfileSection, ProfileSheet, ProfileStats } from '@/components/profile/ProfileShell'
import { barPercent } from '@/lib/admin/funnel'
import { fetchSiteStats, formatDuration, pageName, share, type SiteStats, type SiteStatsResult } from '@/lib/admin/siteStats'
import { cn } from '@/lib/utils'

const PERIODS = [
  { days: 1, label: 'Last 24 hours' },
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
]

const TROUBLE_NAME: Record<SiteStats['trouble'][number]['kind'], string> = {
  rage_click: 'Clicked again and again',
  error: 'Page error',
  not_found: 'Page not found',
}

function dayLabel(day: string): string {
  return new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function words(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function Bars({ rows }: { rows: { label: string; value: number; note?: string }[] }) {
  const max = Math.max(...rows.map((r) => r.value), 1)
  return (
    <ul className="space-y-2.5">
      {rows.map((row) => (
        <li key={row.label} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_auto] items-center gap-3 text-[13px] sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto]">
          <span className="truncate text-muted-foreground" title={row.label}>{row.label}</span>
          <span className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
            <span className="block h-full rounded-full bg-primary" style={{ width: `${barPercent(row.value, max)}%` }} />
          </span>
          <span className="text-right font-mono tabular-nums">
            {row.value}
            {row.note && <span className="ml-2 text-muted-foreground">{row.note}</span>}
          </span>
        </li>
      ))}
    </ul>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-[13px] text-muted-foreground">{children}</p>
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[24px] border border-[hsl(var(--surface-border))] bg-card p-6">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      <p className="mt-1.5 max-w-[60ch] text-sm text-muted-foreground">{children}</p>
    </div>
  )
}

export default function Visitors() {
  const [days, setDays] = useState(7)
  const [result, setResult] = useState<SiteStatsResult | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async (period: number) => {
    setLoading(true)
    setResult(await fetchSiteStats(period))
    setLoading(false)
  }, [])

  useEffect(() => {
    void load(days)
  }, [days, load])

  const stats = result?.status === 'ok' ? result.data : null
  const t = stats?.totals

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Period" className="flex flex-wrap gap-1.5">
          {PERIODS.map((p) => (
            <button
              key={p.days}
              type="button"
              aria-pressed={days === p.days}
              onClick={() => setDays(p.days)}
              className={cn(
                'h-9 rounded-full border px-3.5 text-[13px] font-medium transition-colors',
                days === p.days
                  ? 'border-primary/40 bg-primary/10 text-foreground'
                  : 'border-[hsl(var(--surface-border))] text-muted-foreground hover:text-foreground',
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <Button variant="secondary" size="sm" loading={loading} onClick={() => void load(days)}>
          <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
        </Button>
      </div>

      {!result && <Empty>Loading</Empty>}

      {result?.status === 'missing' && (
        <Notice title="Visitor tracking is not switched on yet">
          The database part of the tracker has not been added. Once it is, this page fills in by itself as people use the site.
        </Notice>
      )}

      {result?.status === 'error' && (
        <Notice title="Could not load visitor numbers">Try Refresh. If it keeps failing, the database did not answer.</Notice>
      )}

      {stats && t && t.visits === 0 && (
        <Notice title="No visits recorded in this period">
          Numbers appear here as people open the site. Admin accounts and automated tests are not counted.
        </Notice>
      )}

      {stats && t && t.visits > 0 && (
        <>
          <ProfileStats
            items={[
              { label: 'Visits', value: t.visits, hint: 'One person on two days counts twice' },
              { label: 'Signed in', value: t.signed_in, hint: `${share(t.signed_in, t.visits)} of visits` },
              { label: 'Pages opened', value: t.page_views },
              { label: 'Time on site', value: formatDuration(t.median_seconds), hint: 'Typical visit' },
              { label: 'Left after one page', value: share(t.one_page, t.visits), hint: `${t.one_page} visits` },
            ]}
          />

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-6">
              <ProfileSheet>
                <ProfileSection title="Visits by day">
                  <Bars rows={stats.days.map((d) => ({ label: dayLabel(d.day), value: d.visits, note: `${d.signed_in} signed in` }))} />
                </ProfileSection>
                <ProfileSection title="From visit to sign-in">
                  <Bars
                    rows={[
                      { label: 'Opened the site', value: t.visits },
                      { label: 'Opened the sign-in page', value: t.saw_login, note: share(t.saw_login, t.visits) },
                      { label: 'Signed in', value: t.signed_in, note: share(t.signed_in, t.visits) },
                    ]}
                  />
                </ProfileSection>
              </ProfileSheet>

              <ProfileSheet>
                <ProfileSection title="Where people get stuck">
                  {stats.trouble.length === 0 ? (
                    <Empty>No repeated clicks, page errors or missing pages in this period.</Empty>
                  ) : (
                    <ul className="divide-y divide-[hsl(var(--surface-border))]">
                      {stats.trouble.map((row) => (
                        <li key={`${row.kind}-${row.path}-${row.detail}`} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                          <div className="min-w-0">
                            <p className="text-sm font-medium">{TROUBLE_NAME[row.kind]}</p>
                            <p className="mt-0.5 break-words text-[13px] text-muted-foreground">
                              {pageName(row.path)}
                              {row.detail && ` · ${row.detail}`}
                            </p>
                          </div>
                          <p className="shrink-0 text-right text-[13px] text-muted-foreground">
                            <span className="font-mono tabular-nums text-foreground">{row.visits}</span> {row.visits === 1 ? 'visit' : 'visits'}
                            <span className="block font-mono tabular-nums">{row.times} times</span>
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </ProfileSection>
              </ProfileSheet>

              <ProfileSheet>
                <ProfileSection title="Most opened pages">
                  <Bars rows={stats.pages.map((p) => ({ label: pageName(p.path), value: p.views, note: formatDuration(p.avg_seconds) }))} />
                  <p className="mt-3 text-xs text-muted-foreground">The time next to each page is the average time people kept it open and in view.</p>
                </ProfileSection>
              </ProfileSheet>
            </div>

            <aside className="space-y-6">
              <ProfileSheet>
                <ProfileSection title="Last page before leaving">
                  <Bars rows={stats.exits.map((e) => ({ label: pageName(e.path), value: e.visits }))} />
                </ProfileSection>
                <ProfileSection title="How people arrive">
                  <Bars rows={stats.sources.map((s) => ({ label: words(s.source), value: s.visits }))} />
                </ProfileSection>
                <ProfileSection title="Devices">
                  <Bars rows={stats.devices.map((d) => ({ label: words(d.device), value: d.visits }))} />
                </ProfileSection>
              </ProfileSheet>
              <p className="px-1 text-xs leading-relaxed text-muted-foreground">
                Counted by DirectRefer itself. No outside company sees this data, and no names, emails or account ids are stored with it. Records are deleted after 90 days.
              </p>
            </aside>
          </div>
        </>
      )}
    </div>
  )
}
