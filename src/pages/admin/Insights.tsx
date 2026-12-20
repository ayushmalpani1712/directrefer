import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Download, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ds'
import { ProfileSection, ProfileSheet, ProfileStats } from '@/components/profile/ProfileShell'
import Visitors, { Bars, Empty, Hint } from '@/pages/admin/Visitors'
import Growth from '@/pages/admin/Growth'
import { barPercent } from '@/lib/admin/funnel'
import { change, fetchSiteStats, share, type SiteStatsResult } from '@/lib/admin/siteStats'
import { attention, downloadCsv, fetchInsights, professionalSteps, replyTime, seekerSteps, weakestStep, type CsvRow, type Insights as InsightsData, type InsightsResult, type Step } from '@/lib/admin/insights'
import { cn } from '@/lib/utils'

const TABS = [
  { id: 'summary', label: 'Summary' },
  { id: 'visitors', label: 'Visitors' },
  { id: 'journey', label: 'Journey' },
  { id: 'people', label: 'People' },
  { id: 'referrals', label: 'Referrals' },
] as const

type TabId = (typeof TABS)[number]['id']

const PERIODS = [
  { days: 1, label: 'Last 24 hours', text: 'the last 24 hours' },
  { days: 7, label: '7 days', text: 'the last 7 days' },
  { days: 30, label: '30 days', text: 'the last 30 days' },
  { days: 90, label: '90 days', text: 'the last 90 days' },
]

const ROLE_NAME: Record<string, string> = { job_seeker: 'Job seekers', professional: 'Professionals', recruiter: 'Recruiters' }
const SHARE_NAME: Record<string, string> = { job: 'Job links', profile: 'Profile links' }

const pill = (active: boolean) =>
  cn(
    'h-9 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-medium transition-colors',
    active ? 'border-primary/40 bg-primary/10 text-foreground' : 'border-[hsl(var(--surface-border))] text-muted-foreground hover:text-foreground',
  )

function dayLabel(day: string): string {
  return new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function StepList({ steps }: { steps: Step[] }) {
  const total = steps[0]?.value ?? 0
  return (
    <ol className="space-y-2.5">
      {steps.map((step, index) => (
        <li key={step.label} className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto] items-center gap-3 text-[13px] sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_auto]">
          <span className={cn('break-words leading-snug', index === 0 ? 'font-medium text-foreground' : 'text-muted-foreground')}>{step.label}</span>
          <span className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
            <span className="block h-full rounded-full bg-primary" style={{ width: `${barPercent(step.value, total)}%` }} />
          </span>
          <span className="text-right font-mono tabular-nums">
            {step.value}
            {index > 0 && <span className="ml-2 text-muted-foreground">{share(step.value, total)}</span>}
          </span>
        </li>
      ))}
    </ol>
  )
}

function DownloadButton({ name, rows }: { name: string; rows: CsvRow[] }) {
  return (
    <Button variant="secondary" size="sm" onClick={() => downloadCsv(name, rows)}>
      <Download className="h-4 w-4" aria-hidden /> Download as spreadsheet
    </Button>
  )
}

function weakLine(who: string, steps: Step[]): string | null {
  const weak = weakestStep(steps)
  if (!weak) return null
  return `Fewest ${who} reach "${weak.label}": ${weak.value} of ${steps[0].value}.`
}

function SummaryTab({ data, site, period }: { data: InsightsData; site: SiteStatsResult | null; period: string }) {
  const now = data.summary.now
  const before = data.summary.before
  const stats = site?.status === 'ok' ? site.data : null
  const visits = stats?.totals.visits
  const notes = attention(data)
  const days = data.signup_days.map((d) => ({ label: dayLabel(d.day), value: d.professionals + d.job_seekers + d.recruiters, note: d.professionals ? `${d.professionals} professional${d.professionals === 1 ? '' : 's'}` : undefined }))
  return (
    <div className="space-y-6">
      <p className="max-w-[75ch] text-[15px] leading-relaxed">
        In {period}, {now.signups} {now.signups === 1 ? 'person' : 'people'} signed up, {now.requests} referral {now.requests === 1 ? 'request was' : 'requests were'} sent and {now.accepted} {now.accepted === 1 ? 'was' : 'were'} accepted.
      </p>
      <ProfileStats
        items={[
          { label: 'Visits', value: visits ?? '-', hint: stats?.previous ? change(stats.totals.visits, stats.previous.visits) : 'Times the site was opened' },
          { label: 'New sign-ups', value: now.signups, hint: change(now.signups, before.signups) },
          { label: 'Requests sent', value: now.requests, hint: change(now.requests, before.requests) },
          { label: 'Replies', value: now.answered, hint: change(now.answered, before.answered) },
          { label: 'Accepted', value: now.accepted, hint: change(now.accepted, before.accepted) },
        ]}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <ProfileSheet>
          <ProfileSection title="What needs attention">
            <Hint>Written from the numbers on this page. These cover all accounts, not only the period picked above.</Hint>
            {notes.length === 0 ? <Empty>Nothing stands out right now.</Empty> : (
              <ul className="space-y-2.5 text-sm leading-relaxed">
                {notes.map((line) => <li key={line} className="border-l-2 border-primary/50 pl-3">{line}</li>)}
              </ul>
            )}
          </ProfileSection>
          <ProfileSection title="Sign-ups by day">
            <Hint>New accounts on each day in {period}, in India time. Days with no sign-ups are left out.</Hint>
            {days.length === 0 ? <Empty>Nobody signed up in this period.</Empty> : <Bars rows={days} />}
          </ProfileSection>
        </ProfileSheet>
        <aside className="space-y-2 px-1 text-xs leading-relaxed text-muted-foreground">
          <p className="font-medium text-foreground">What each number means</p>
          <p>Visits: how many times someone opened the site. One person can make many visits.</p>
          <p>New sign-ups: accounts created in the period.</p>
          <p>Requests sent: referral requests job seekers sent to professionals.</p>
          <p>Replies: requests a professional answered in the period, with a yes or a no.</p>
          <p>Accepted: replies that were a yes.</p>
          <p>Test accounts, deleted accounts and admins are never counted.</p>
        </aside>
      </div>
    </div>
  )
}

function JourneyTab({ data, site, period }: { data: InsightsData; site: SiteStatsResult | null; period: string }) {
  const t = site?.status === 'ok' ? site.data.totals : null
  const seekers = seekerSteps(data.job_seekers)
  const pros = professionalSteps(data.professionals)
  const lines = [weakLine('job seekers', seekers), weakLine('professionals', pros)].filter((l): l is string => Boolean(l))
  return (
    <div className="space-y-6">
      {lines.length > 0 && <p className="max-w-[75ch] text-[15px] leading-relaxed">{lines.join(' ')}</p>}
      <ProfileSheet>
        <ProfileSection title="Visitors, from opening the site to signing in">
          <Hint>Counts visits in {period}. A big drop between two rows shows where people give up.</Hint>
          {!t || t.visits === 0 ? <Empty>No visits were recorded in this period.</Empty> : (
            <StepList steps={[{ label: 'Opened the site', value: t.visits }, { label: 'Opened the sign-in page', value: t.saw_login }, { label: 'Signed in', value: t.signed_in }]} />
          )}
        </ProfileSection>
        <ProfileSection title="Job seekers, from sign-up to referred">
          <Hint>Counts every job seeker account, whenever they joined. The percentage is the share of all job seekers who signed up.</Hint>
          {data.job_seekers.registered === 0 ? <Empty>No job seekers have signed up yet.</Empty> : <StepList steps={seekers} />}
        </ProfileSection>
        <ProfileSection title="Professionals, from sign-up to a submitted referral">
          <Hint>Counts every professional account. Rows are things a professional has done, so a later row can be higher than an earlier one.</Hint>
          {data.professionals.registered === 0 ? <Empty>No professionals have signed up yet.</Empty> : <StepList steps={pros} />}
        </ProfileSection>
      </ProfileSheet>
    </div>
  )
}

function PeopleTab({ data }: { data: InsightsData }) {
  const p = data.people
  return (
    <div className="space-y-6">
      <ProfileStats
        items={[
          { label: 'Accounts', value: p.total, hint: 'Real accounts in total' },
          { label: 'Signed in, last 7 days', value: p.active_7, hint: `${share(p.active_7, p.total)} of accounts` },
          { label: 'Signed in, last 30 days', value: p.active_30, hint: `${share(p.active_30, p.total)} of accounts` },
          { label: 'Came back', value: p.came_back, hint: 'Signed in again on a later day' },
          { label: 'Quiet for 30 days', value: p.quiet_30, hint: 'Joined over 30 days ago, no sign-in since' },
        ]}
      />
      <ProfileSheet>
        <ProfileSection title="Activity by role">
          <Hint>Based on the last time each account signed in. Someone who stays signed in for weeks without signing in again can look quiet here.</Hint>
          {p.roles.length === 0 ? <Empty>No accounts yet.</Empty> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-[13px]">
                <thead className="text-xs text-muted-foreground">
                  <tr>
                    <th className="pb-2 font-medium">Role</th>
                    <th className="pb-2 text-right font-medium">Accounts</th>
                    <th className="pb-2 text-right font-medium">Last 7 days</th>
                    <th className="pb-2 text-right font-medium">Last 30 days</th>
                    <th className="pb-2 text-right font-medium">Came back</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[hsl(var(--surface-border))]">
                  {p.roles.map((r) => (
                    <tr key={r.role}>
                      <td className="py-2.5">{ROLE_NAME[r.role] ?? r.role}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{r.total}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{r.active_7}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{r.active_30}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{r.came_back}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ProfileSection>
      </ProfileSheet>
    </div>
  )
}

function ReferralsTab({ data }: { data: InsightsData }) {
  const r = data.referrals
  const links = data.shares.reduce((sum, s) => sum + s.links, 0)
  return (
    <div className="space-y-6">
      <p className="max-w-[75ch] text-[15px] leading-relaxed">
        {r.total === 0
          ? 'No referral requests have been sent yet.'
          : `${r.total} referral ${r.total === 1 ? 'request has' : 'requests have'} been sent so far. ${r.accepted} ${r.accepted === 1 ? 'was' : 'were'} accepted, ${r.expired} ran out of time and ${r.waiting} ${r.waiting === 1 ? 'is' : 'are'} still waiting.`}
      </p>
      <ProfileStats
        items={[
          { label: 'Requests', value: r.total, hint: 'All time' },
          { label: 'Accepted', value: r.accepted, hint: `${share(r.accepted, r.total)} of requests` },
          { label: 'Waiting', value: r.waiting, hint: 'No reply yet' },
          { label: 'Ran out of time', value: r.expired, hint: `${share(r.expired, r.total)} of requests` },
          { label: 'Typical reply time', value: replyTime(r.reply_hours), hint: r.replied ? `From ${r.replied} ${r.replied === 1 ? 'reply' : 'replies'}` : 'No replies yet' },
        ]}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <ProfileSheet>
          <ProfileSection title="Where requests stand">
            <Hint>Every request sits in exactly one of these rows. A request runs out of time after 14 days without a reply.</Hint>
            {r.total === 0 ? <Empty>Nothing to show yet.</Empty> : (
              <Bars
                rows={[
                  { label: 'Waiting for a reply', value: r.waiting, note: share(r.waiting, r.total) },
                  { label: 'Accepted', value: r.accepted, note: share(r.accepted, r.total) },
                  { label: 'Declined', value: r.declined, note: share(r.declined, r.total) },
                  { label: 'Ran out of time', value: r.expired, note: share(r.expired, r.total) },
                ]}
              />
            )}
            {r.total > 0 && (
              <p className="mt-3 text-[13px] text-muted-foreground">
                Of the accepted requests, {r.referred} {r.referred === 1 ? 'has' : 'have'} a referral marked as submitted.
              </p>
            )}
          </ProfileSection>
          <ProfileSection title="Requests by week">
            <Hint>Requests sent in each of the last 12 weeks, and how many of that week's requests were accepted. Weeks with no requests are left out.</Hint>
            {data.referral_weeks.length === 0 ? <Empty>No requests in the last 12 weeks.</Empty> : (
              <Bars rows={data.referral_weeks.map((w) => ({ label: `Week of ${dayLabel(w.week)}`, value: w.sent, note: `${w.accepted} accepted` }))} />
            )}
          </ProfileSection>
        </ProfileSheet>
        <aside className="min-w-0">
          <ProfileSheet>
            <ProfileSection title="Shared links">
              <Hint>Links people made with the Share button, and how many times those links were opened.</Hint>
              {links === 0 ? <Empty>Nobody has made a share link yet.</Empty> : (
                <Bars rows={data.shares.map((s) => ({ label: SHARE_NAME[s.kind] ?? s.kind, value: s.opens, note: `${s.links} ${s.links === 1 ? 'link' : 'links'}` }))} />
              )}
            </ProfileSection>
          </ProfileSheet>
        </aside>
      </div>
    </div>
  )
}

function csvFor(tab: TabId, data: InsightsData, site: SiteStatsResult | null): CsvRow[] {
  const t = site?.status === 'ok' ? site.data.totals : null
  if (tab === 'summary') {
    return [
      ['Number', `Last ${data.days} days`, 'The period before'],
      ['Visits', t?.visits ?? '', site?.status === 'ok' ? site.data.previous?.visits ?? '' : ''],
      ['New sign-ups', data.summary.now.signups, data.summary.before.signups],
      ['Requests sent', data.summary.now.requests, data.summary.before.requests],
      ['Replies', data.summary.now.answered, data.summary.before.answered],
      ['Accepted', data.summary.now.accepted, data.summary.before.accepted],
      [],
      ['Day', 'Professionals', 'Job seekers', 'Recruiters'],
      ...data.signup_days.map((d): CsvRow => [d.day, d.professionals, d.job_seekers, d.recruiters]),
    ]
  }
  if (tab === 'journey') {
    return [
      ['Group', 'Step', 'Count'],
      ...(t ? [['Visitors', 'Opened the site', t.visits], ['Visitors', 'Opened the sign-in page', t.saw_login], ['Visitors', 'Signed in', t.signed_in]] as CsvRow[] : []),
      ...seekerSteps(data.job_seekers).map((s): CsvRow => ['Job seekers', s.label, s.value]),
      ...professionalSteps(data.professionals).map((s): CsvRow => ['Professionals', s.label, s.value]),
    ]
  }
  if (tab === 'people') {
    return [
      ['Role', 'Accounts', 'Signed in last 7 days', 'Signed in last 30 days', 'Came back'],
      ...data.people.roles.map((r): CsvRow => [ROLE_NAME[r.role] ?? r.role, r.total, r.active_7, r.active_30, r.came_back]),
      ['All', data.people.total, data.people.active_7, data.people.active_30, data.people.came_back],
      [],
      ['Quiet for 30 days', data.people.quiet_30],
    ]
  }
  const r = data.referrals
  return [
    ['Requests', r.total],
    ['Waiting', r.waiting],
    ['Accepted', r.accepted],
    ['Declined', r.declined],
    ['Ran out of time', r.expired],
    ['Referral submitted', r.referred],
    ['Typical reply time in hours', r.reply_hours ?? ''],
    [],
    ['Week', 'Sent', 'Accepted', 'Declined', 'Ran out of time', 'Waiting'],
    ...data.referral_weeks.map((w): CsvRow => [w.week, w.sent, w.accepted, w.declined, w.expired, w.waiting]),
    [],
    ['Shared links', 'Links', 'Opens'],
    ...data.shares.map((s): CsvRow => [SHARE_NAME[s.kind] ?? s.kind, s.links, s.opens]),
  ]
}

export default function Insights() {
  const [params, setParams] = useSearchParams()
  const wanted = params.get('tab')
  const tab: TabId = TABS.some((t) => t.id === wanted) ? (wanted as TabId) : 'summary'
  const [days, setDays] = useState(7)
  const [result, setResult] = useState<InsightsResult | null>(null)
  const [site, setSite] = useState<SiteStatsResult | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async (period: number) => {
    setLoading(true)
    const [a, b] = await Promise.all([fetchInsights(period), fetchSiteStats(period)])
    setResult(a)
    setSite(b)
    setLoading(false)
  }, [])

  useEffect(() => {
    void load(days)
  }, [days, load])

  const data = result?.status === 'ok' ? result.data : null
  const period = PERIODS.find((p) => p.days === days) ?? PERIODS[1]
  const usesPeriod = tab === 'summary' || tab === 'journey'

  return (
    <div className="space-y-6">
      <div role="tablist" aria-label="Visitors and growth" className="-mx-4 flex gap-1.5 overflow-x-auto border-b border-[hsl(var(--surface-border))] px-4 pb-3 [-ms-overflow-style:none] [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`insights-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="insights-panel"
            onClick={() => setParams(t.id === 'summary' ? {} : { tab: t.id }, { replace: true })}
            className={cn(
              '-mb-[13px] h-10 shrink-0 whitespace-nowrap border-b-2 px-3 text-sm font-medium transition-colors',
              tab === t.id ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div id="insights-panel" role="tabpanel" aria-labelledby={`insights-tab-${tab}`} className="space-y-6">
        {tab === 'visitors' ? <Visitors /> : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              {usesPeriod ? (
                <div role="group" aria-label="Period" className="flex flex-wrap gap-1.5">
                  {PERIODS.map((p) => (
                    <button key={p.days} type="button" aria-pressed={days === p.days} onClick={() => setDays(p.days)} className={pill(days === p.days)}>{p.label}</button>
                  ))}
                </div>
              ) : (
                <p className="max-w-[60ch] text-[13px] leading-relaxed text-muted-foreground">Counts every real account and request so far. Test accounts, deleted accounts and admins are left out.</p>
              )}
              <div className="flex flex-wrap gap-2">
                {data && <DownloadButton name={tab} rows={csvFor(tab, data, site)} />}
                <Button variant="secondary" size="sm" loading={loading} onClick={() => void load(days)}>
                  <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
                </Button>
              </div>
            </div>

            {!result && <Empty>Loading</Empty>}
            {result?.status === 'missing' && <Empty>These numbers are not set up in the database yet. They appear once the database update for this page has been applied.</Empty>}
            {result?.status === 'error' && <Empty>The numbers could not be loaded. Try Refresh.</Empty>}

            {data && tab === 'summary' && <SummaryTab data={data} site={site} period={period.text} />}
            {data && tab === 'journey' && <JourneyTab data={data} site={site} period={period.text} />}
            {data && tab === 'people' && <PeopleTab data={data} />}
            {data && tab === 'referrals' && <ReferralsTab data={data} />}
            {tab === 'people' && <Growth />}
          </>
        )}
      </div>
    </div>
  )
}
