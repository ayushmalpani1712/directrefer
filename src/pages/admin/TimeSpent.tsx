import { useCallback, useEffect, useState } from 'react'
import { Download, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ds'
import { ProfileSection, ProfileSheet, ProfileStats } from '@/components/profile/ProfileShell'
import { Empty, Hint } from '@/pages/admin/Visitors'
import { barPercent } from '@/lib/admin/funnel'
import { coversWholePeriod, pageName, share, trackedFor } from '@/lib/admin/siteStats'
import { downloadCsv } from '@/lib/admin/insights'
import { ROLE_NAME, fetchTimeSpent, lengthRows, longDuration, timeNotes, timeRows, timeSummary, type TimeSpentResult } from '@/lib/admin/timeSpent'
import { cn } from '@/lib/utils'

const PERIODS = [
  { days: 1, label: 'Last 24 hours', text: 'the last 24 hours' },
  { days: 7, label: '7 days', text: 'the last 7 days' },
  { days: 30, label: '30 days', text: 'the last 30 days' },
  { days: 90, label: '90 days', text: 'the last 90 days' },
]

function dayLabel(day: string): string {
  return new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function words(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function TimeBars({ rows }: { rows: { label: string; seconds: number; note?: string }[] }) {
  const max = Math.max(...rows.map((r) => r.seconds), 1)
  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.label} className="text-[13px]">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate text-muted-foreground" title={row.label}>{row.label}</span>
            <span className="shrink-0 whitespace-nowrap text-right font-mono tabular-nums">
              {longDuration(row.seconds)}
              {row.note && <span className="ml-2 font-sans text-muted-foreground">{row.note}</span>}
            </span>
          </div>
          <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
            <span className="block h-full rounded-full bg-primary" style={{ width: `${barPercent(row.seconds, max)}%` }} />
          </span>
        </li>
      ))}
    </ul>
  )
}

function CountBars({ rows, total }: { rows: { label: string; value: number }[]; total: number }) {
  const max = Math.max(...rows.map((r) => r.value), 1)
  return (
    <ul className="space-y-2.5">
      {rows.map((row) => (
        <li key={row.label} className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto] items-center gap-3 text-[13px] sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto]">
          <span className="break-words leading-snug text-muted-foreground">{row.label}</span>
          <span className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
            <span className="block h-full rounded-full bg-primary" style={{ width: `${barPercent(row.value, max)}%` }} />
          </span>
          <span className="text-right font-mono tabular-nums">
            {row.value}
            <span className="ml-2 text-muted-foreground">{share(row.value, total)}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

const visitsNote = (n: number) => `${n} ${n === 1 ? 'visit' : 'visits'}`

export default function TimeSpent() {
  const [days, setDays] = useState(7)
  const [result, setResult] = useState<TimeSpentResult | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async (period: number) => {
    setLoading(true)
    setResult(await fetchTimeSpent(period))
    setLoading(false)
  }, [])

  useEffect(() => {
    void load(days)
  }, [days, load])

  const data = result?.status === 'ok' ? result.data : null
  const t = data?.totals
  const period = PERIODS.find((p) => p.days === days) ?? PERIODS[1]
  const partial = data ? !coversWholePeriod(data.first_event, data.from) : false
  const notes = data ? timeNotes(data) : []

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
                'h-9 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-medium transition-colors',
                days === p.days ? 'border-primary/40 bg-primary/10 text-foreground' : 'border-[hsl(var(--surface-border))] text-muted-foreground hover:text-foreground',
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {data && t && t.timed_visits > 0 && (
            <Button variant="secondary" size="sm" onClick={() => downloadCsv('time-spent', timeRows(data))}>
              <Download className="h-4 w-4" aria-hidden /> Download as spreadsheet
            </Button>
          )}
          <Button variant="secondary" size="sm" loading={loading} onClick={() => void load(days)}>
            <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
          </Button>
        </div>
      </div>

      {!result && <Empty>Loading</Empty>}
      {result?.status === 'missing' && <Empty>These numbers are not set up in the database yet. They appear once the database update for this page has been applied.</Empty>}
      {result?.status === 'error' && <Empty>The numbers could not be loaded. Try Refresh.</Empty>}

      {data && t && (
        <>
          <div className="space-y-2">
            <p className="max-w-[75ch] text-[15px] leading-relaxed">{timeSummary(t, period.text)}</p>
            {partial && data.first_event && (
              <p className="max-w-[75ch] rounded-2xl border border-warning/40 px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">
                <span className="font-medium text-foreground">Only {trackedFor(data.first_event)} of data exists so far.</span> Longer periods show the same numbers until tracking has been running that long.
              </p>
            )}
          </div>

          {t.timed_visits > 0 && (
            <>
              <ProfileStats
                items={[
                  { label: 'Total time', value: longDuration(t.total_seconds), hint: 'All visits added together' },
                  { label: 'Typical visit', value: longDuration(t.median_seconds), hint: 'Half of visits were longer, half shorter' },
                  { label: 'Average visit', value: longDuration(t.average_seconds), hint: 'Pulled up by long visits' },
                  { label: 'Longest visit', value: longDuration(t.longest_seconds), hint: 'A single visit' },
                  { label: 'Visits timed', value: t.timed_visits, hint: `of ${t.visits} visits` },
                ]}
              />

              <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
                <div className="min-w-0 space-y-6">
                  <ProfileSheet>
                    {notes.length > 0 && (
                      <ProfileSection title="Read this first">
                        <ul className="space-y-2.5 text-sm leading-relaxed">
                          {notes.map((line) => <li key={line} className="border-l-2 border-primary/50 pl-3">{line}</li>)}
                        </ul>
                      </ProfileSection>
                    )}
                    <ProfileSection title="How long visits last">
                      <Hint>Every timed visit sits in exactly one row. A lot of visits in the top row means people leave quickly.</Hint>
                      <CountBars rows={lengthRows(data.lengths)} total={t.timed_visits} />
                    </ProfileSection>
                    <ProfileSection title="Time by day">
                      <Hint>Total active time of the visits that started on each day, in India time. The note is the typical visit that day.</Hint>
                      <TimeBars rows={data.days.map((d) => ({ label: dayLabel(d.day), seconds: d.total_seconds, note: `typical ${longDuration(d.median_seconds)}` }))} />
                    </ProfileSection>
                  </ProfileSheet>

                  <ProfileSheet>
                    <ProfileSection title="Where the time goes">
                      <Hint>The pages people spent the most total time on. An address with :id stands for all pages of that kind. The note is the average time each time the page was open.</Hint>
                      {data.pages.length === 0 ? <Empty>No page time recorded.</Empty> : (
                        <TimeBars rows={data.pages.map((p) => ({ label: pageName(p.path), seconds: p.total_seconds, note: `avg ${longDuration(p.average_seconds)}` }))} />
                      )}
                    </ProfileSection>
                  </ProfileSheet>
                </div>

                <aside className="min-w-0 space-y-6">
                  <ProfileSheet>
                    <ProfileSection title="Signed in or not">
                      <Hint>Total time, with the number of visits behind it.</Hint>
                      <TimeBars rows={data.sign_in.map((g) => ({ label: g.signed_in ? 'Signed in' : 'Not signed in', seconds: g.total_seconds, note: visitsNote(g.visits) }))} />
                    </ProfileSection>
                    <ProfileSection title="By role">
                      <Hint>Signed-in visits only.</Hint>
                      {data.roles.length === 0 ? <Empty>No signed-in time recorded.</Empty> : (
                        <TimeBars rows={data.roles.map((g) => ({ label: ROLE_NAME[g.role] ?? words(g.role), seconds: g.total_seconds, note: visitsNote(g.visits) }))} />
                      )}
                    </ProfileSection>
                    <ProfileSection title="By device">
                      <Hint>Based on screen width.</Hint>
                      <TimeBars rows={data.devices.map((g) => ({ label: words(g.device), seconds: g.total_seconds, note: visitsNote(g.visits) }))} />
                    </ProfileSection>
                  </ProfileSheet>
                  <div className="space-y-2 px-1 text-xs leading-relaxed text-muted-foreground">
                    <p className="font-medium text-foreground">How time is measured</p>
                    <p>Only active time counts. The clock stops after a minute without a click, scroll or key press, and while the tab is in the background.</p>
                    <p>Time is counted per visit, not per person. The same person on two days counts as two visits, because no names or account ids are stored with this data.</p>
                    <p>Admin accounts and automated tests are not counted. Records are deleted after 90 days.</p>
                  </div>
                </aside>
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}
