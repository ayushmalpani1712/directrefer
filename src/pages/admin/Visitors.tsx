import { useCallback, useEffect, useState } from 'react'
import { Download, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ds'
import { ProfileSection, ProfileSheet, ProfileStats } from '@/components/profile/ProfileShell'
import { barPercent } from '@/lib/admin/funnel'
import { change, coversWholePeriod, trackedFor, fetchSiteStats, formatDuration, pageName, share, summary, type SiteStats, type SiteStatsResult } from '@/lib/admin/siteStats'
import { downloadCsv, type CsvRow } from '@/lib/admin/insights'
import { cn } from '@/lib/utils'

const PERIODS = [
  { days: 1, label: 'Last 24 hours', text: 'the last 24 hours' },
  { days: 7, label: '7 days', text: 'the last 7 days' },
  { days: 30, label: '30 days', text: 'the last 30 days' },
  { days: 90, label: '90 days', text: 'the last 90 days' },
]

const ROLE_NAME: Record<string, string> = { job_seeker: 'Job seekers', student: 'Job seekers', professional: 'Professionals', recruiter: 'Recruiters' }

function stamp(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}

export function Hint({ children }: { children: React.ReactNode }) {
  return <p className="-mt-1 mb-3 max-w-[62ch] text-[13px] leading-relaxed text-muted-foreground">{children}</p>
}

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

export function Bars({ rows }: { rows: { label: string; value: number; note?: string }[] }) {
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

export function Empty({ children }: { children: React.ReactNode }) {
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

function visitorRows(stats: SiteStats): CsvRow[] {
  const t = stats.totals
  return [
    ['Visits', t.visits],
    ['Signed in', t.signed_in],
    ['Opened the sign-in page', t.saw_login],
    ['Pages opened', t.page_views],
    ['Left after one page', t.one_page],
    ['Typical visit in seconds', t.median_seconds],
    [],
    ['Day', 'Visits', 'Signed in'],
    ...stats.days.map((d): CsvRow => [d.day, d.visits, d.signed_in]),
    [],
    ['Page', 'Times opened', 'Average seconds'],
    ...stats.pages.map((p): CsvRow => [p.path, p.views, Math.round(p.avg_seconds)]),
    [],
    ['Last page before leaving', 'Visits'],
    ...stats.exits.map((e): CsvRow => [e.path, e.visits]),
    [],
    ['How people arrive', 'Visits'],
    ...stats.sources.map((s): CsvRow => [s.source, s.visits]),
    [],
    ['Device', 'Visits'],
    ...stats.devices.map((d): CsvRow => [d.device, d.visits]),
    [],
    ['Trouble', 'Page', 'Detail', 'Times', 'Visits'],
    ...stats.trouble.map((r): CsvRow => [TROUBLE_NAME[r.kind], r.path, r.detail, r.times, r.visits]),
  ]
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
  const period = PERIODS.find((p) => p.days === days) ?? PERIODS[1]
  const partial = stats ? !coversWholePeriod(stats.range?.first_event, stats.range?.from) : false
  const prev = stats?.previous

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
        <div className="flex flex-wrap gap-2">
          {stats && stats.totals.visits > 0 && (
            <Button variant="secondary" size="sm" onClick={() => downloadCsv('visitors', visitorRows(stats))}>
              <Download className="h-4 w-4" aria-hidden /> Download as spreadsheet
            </Button>
          )}
          <Button variant="secondary" size="sm" loading={loading} onClick={() => void load(days)}>
            <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
          </Button>
        </div>
      </div>

      {stats?.range?.from && (
        <p className="text-[13px] text-muted-foreground" aria-live="polite">
          Showing <span className="font-medium text-foreground">{stamp(stats.range.from)}</span> to now{loading ? ', updating' : ''}.
        </p>
      )}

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
          <div className="space-y-2">
            <p className="max-w-[75ch] text-[15px] leading-relaxed">{summary(t, period.text)}</p>
            {partial && stats.range?.first_event && (
              <div className="max-w-[75ch] rounded-2xl border border-warning/40 px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">
                <p className="font-medium text-foreground">
                  Only {trackedFor(stats.range.first_event)} of data exists so far, so this period cannot show more than that.
                </p>
                <p className="mt-1">
                  Tracking started on {stamp(stats.range.first_event)}. Until it has been running longer than the period you pick, 7 days, 30 days and 90 days all contain the same visits and show the same numbers. Nothing is broken: the periods will separate as days pass.
                </p>
              </div>
            )}
            {stats.range?.last_event && (
              <p className="text-xs text-muted-foreground">Latest activity recorded {stamp(stats.range.last_event)}.</p>
            )}
          </div>

          <ProfileStats
            items={[
              { label: 'Visits', value: t.visits, hint: prev ? change(t.visits, prev.visits) : 'Each time someone opens the site' },
              { label: 'Signed in', value: t.signed_in, hint: `${share(t.signed_in, t.visits)} of visits${prev ? `, ${change(t.signed_in, prev.signed_in)}` : ''}` },
              { label: 'Pages opened', value: t.page_views, hint: `${(t.page_views / t.visits).toFixed(1)} per visit` },
              { label: 'Time on site', value: formatDuration(t.median_seconds), hint: t.timed_visits !== undefined ? `Typical visit, from ${t.timed_visits} timed` : 'Typical visit' },
              { label: 'Left after one page', value: share(t.one_page, t.visits), hint: `${t.one_page} of ${t.visits} visits` },
            ]}
          />

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="min-w-0 space-y-6">
              <ProfileSheet>
                <ProfileSection title="Visits by day">
                  <Hint>How many visits started on each day, in India time. The second number is how many of them were signed in.</Hint>
                  <Bars rows={stats.days.map((d) => ({ label: dayLabel(d.day), value: d.visits, note: `${d.signed_in} signed in` }))} />
                </ProfileSection>
                <ProfileSection title="From visit to sign-in">
                  <Hint>Of everyone who opened the site, how many reached the sign-in page and how many ended up signed in. A big drop between two steps shows where people give up.</Hint>
                  <Bars
                    rows={[
                      { label: 'Opened the site', value: t.visits },
                      { label: 'Opened the sign-in page', value: t.saw_login, note: share(t.saw_login, t.visits) },
                      { label: 'Signed in', value: t.signed_in, note: share(t.signed_in, t.visits) },
                    ]}
                  />
                  {stats.roles && stats.roles.length > 0 && (
                    <p className="mt-3 text-[13px] text-muted-foreground">
                      Signed-in visits by role: {stats.roles.map((r) => `${ROLE_NAME[r.role] ?? words(r.role)} ${r.visits}`).join(', ')}.
                    </p>
                  )}
                </ProfileSection>
              </ProfileSheet>

              <ProfileSheet>
                <ProfileSection title="Where people get stuck">
                  <Hint>
                    Signs that something did not work for a visitor: clicking the same spot three or more times in under a second, an error on the page, or landing on a page that does not exist. Fix the rows with the most visits first.
                  </Hint>
                  {stats.trouble.length === 0 ? (
                    <Empty>None of these happened in this period.</Empty>
                  ) : (
                    <ul className="divide-y divide-[hsl(var(--surface-border))]">
                      {stats.trouble.map((row) => (
                        <li key={`${row.kind}-${row.path}-${row.detail}`} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                          <div className="min-w-0">
                            <p className="text-sm font-medium">{TROUBLE_NAME[row.kind]}</p>
                            <p className="mt-0.5 break-words text-[13px] text-muted-foreground">
                              On {pageName(row.path)}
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
                  <Hint>
                    How many times each page was opened, and the average time people actively spent on it. Time stops counting after a minute without any click, scroll or key press. An address with :id stands for all pages of that kind, such as every professional profile.
                  </Hint>
                  <Bars rows={stats.pages.map((p) => ({ label: pageName(p.path), value: p.views, note: formatDuration(p.avg_seconds) }))} />
                </ProfileSection>
              </ProfileSheet>
            </div>

            <aside className="min-w-0 space-y-6">
              <ProfileSheet>
                <ProfileSection title="Last page before leaving">
                  <Hint>The page each visit ended on. A page that is high here but not meant to be an ending is worth a look.</Hint>
                  <Bars rows={stats.exits.map((e) => ({ label: pageName(e.path), value: e.visits }))} />
                </ProfileSection>
                <ProfileSection title="How people arrive">
                  <Hint>Direct means they typed the address, used a bookmark, or came from an app that does not say where the link was.</Hint>
                  <Bars rows={stats.sources.map((s) => ({ label: words(s.source), value: s.visits }))} />
                </ProfileSection>
                <ProfileSection title="Devices">
                  <Hint>Based on screen width.</Hint>
                  <Bars rows={stats.devices.map((d) => ({ label: words(d.device), value: d.visits }))} />
                </ProfileSection>
              </ProfileSheet>
              <div className="space-y-2 px-1 text-xs leading-relaxed text-muted-foreground">
                <p className="font-medium text-foreground">How to read this page</p>
                <p>A visit is one sitting on the site. The same person on two days, or on a phone and a laptop, counts as two visits.</p>
                <p>Admin accounts are not counted, and a browser that has ever signed in as an admin is left out from then on, so your own checks do not inflate the numbers.</p>
                <p>Counted by DirectRefer itself. No outside company sees this data, and no names, emails or account ids are stored with it. Records are deleted after 90 days.</p>
              </div>
            </aside>
          </div>
        </>
      )}
    </div>
  )
}
