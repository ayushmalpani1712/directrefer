import { useCallback, useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { ArrowRight, BadgeCheck, CheckCircle2, Flag, RefreshCw, TriangleAlert, UserCog } from 'lucide-react'
import { Button } from '@/components/ds'
import { ProfileSection, ProfileSheet, ProfileStats } from '@/components/profile/ProfileShell'
import { RECRUITER_VISIBLE } from '@/data/constants'
import { useBusy } from '@/hooks/useBusy'
import { barPercent } from '@/lib/admin/funnel'
import { EMPTY_ADMIN_QUEUE, fetchAdminQueue, type AdminQueue } from '@/lib/admin/queue'
import {
  fetchAnnouncements,
  fetchAuditLogs,
  fetchPlatformAnalytics,
  fetchSystemHealth,
  type Announcement,
  type AuditLogEntry,
  type PlatformAnalytics,
  type SystemHealth,
} from '@/lib/db'
import { cn } from '@/lib/utils'

const WEEKLY = [
  { to: '/admin/growth', label: 'Numbers', hint: 'Are more people joining and asking for referrals?' },
  { to: '/admin/referrals', label: 'Referrals', hint: 'Are requests getting an answer?' },
  { to: '/admin/outreach', label: 'Invite people', hint: 'Bring in more people who can give referrals.' },
]

function when(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

function words(value: string): string {
  const text = value.replace(/_/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function Bars({ rows }: { rows: { label: string; value: number }[] }) {
  const max = Math.max(...rows.map((r) => r.value), 1)
  return (
    <ul className="space-y-2.5">
      {rows.map((row) => (
        <li key={row.label} className="grid grid-cols-[7.5rem_minmax(0,1fr)_2.5rem] items-center gap-3 text-sm">
          <span className="truncate text-muted-foreground">{row.label}</span>
          <span className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
            <span className="block h-full rounded-full bg-primary" style={{ width: `${barPercent(row.value, max)}%` }} />
          </span>
          <span className="text-right tabular-nums">{row.value}</span>
        </li>
      ))}
    </ul>
  )
}

function Section({ title, action, empty, children }: { title: string; action?: React.ReactNode; empty?: React.ReactNode; children: React.ReactNode }) {
  return (
    <ProfileSection title={title} action={action}>
      {children || <p className="text-sm text-muted-foreground">{empty}</p>}
    </ProfileSection>
  )
}

function QueueRow({ icon, label, hint, count, to }: { icon: React.ReactNode; label: string; hint: string; count: number; to: string }) {
  return (
    <Link to={to} className="tap-target group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-muted/40 sm:px-6">
      <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full border [&>svg]:h-4 [&>svg]:w-4', count > 0 ? 'border-primary/30 text-primary' : 'border-[hsl(var(--surface-border))] text-muted-foreground')}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
      <span className={cn('text-lg font-semibold tabular-nums', count === 0 && 'text-muted-foreground')}>{count}</span>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  )
}

export default function AdminOverview() {
  const refreshing = useBusy()
  const shellQueue = useOutletContext<AdminQueue | undefined>()
  const [queue, setQueue] = useState<AdminQueue>(shellQueue ?? EMPTY_ADMIN_QUEUE)
  const [analytics, setAnalytics] = useState<PlatformAnalytics | null>(null)
  const [health, setHealth] = useState<SystemHealth | null>(null)
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [actions, setActions] = useState<AuditLogEntry[]>([])
  const [loaded, setLoaded] = useState(false)

  const load = useCallback(async () => {
    const [a, h, n, l, q] = await Promise.allSettled([
      fetchPlatformAnalytics(),
      fetchSystemHealth(),
      fetchAnnouncements(),
      fetchAuditLogs(6),
      fetchAdminQueue(),
    ])
    if (a.status === 'fulfilled') setAnalytics(a.value)
    if (h.status === 'fulfilled') setHealth(h.value)
    if (n.status === 'fulfilled') setAnnouncements(n.value)
    if (l.status === 'fulfilled') setActions(l.value)
    if (q.status === 'fulfilled') setQueue(q.value)
    setLoaded(true)
  }, [])

  useEffect(() => { load() }, [load])

  const byRole = (...roles: string[]) => (analytics?.usersByRole ?? []).filter((r) => roles.includes(r.role)).reduce((sum, r) => sum + r.count, 0)
  const weekly = analytics?.weeklySignups ?? []
  const statuses = analytics?.referralStatusBreakdown ?? []
  const liveAnnouncements = announcements.filter((a) => a.is_active)
  const monthAgo = new Date(Date.now() - 30 * 86_400_000).toISOString()
  const errors = (health?.recentErrors ?? []).filter((e) => e.created_at >= monthAgo)
  const waiting = queue.verifications + queue.roleChanges + queue.reports

  return (
    <div className="space-y-6">
      <ProfileStats
        items={[
          { label: 'Accounts', value: analytics?.totalUsers ?? 0, hint: `${analytics?.activeUsersThisWeek ?? 0} joined in the last 7 days` },
          { label: 'Members', value: byRole('job_seeker', 'student', 'professional') },
          ...(RECRUITER_VISIBLE ? [{ label: 'Recruiters', value: byRole('recruiter') }] : []),
          { label: 'Referral requests', value: analytics?.totalReferrals ?? 0, hint: `${analytics?.referralsThisWeek ?? 0} in the last 7 days` },
          { label: 'Accepted', value: analytics?.acceptedReferrals ?? 0, hint: `${analytics?.conversionRate ?? 0}% of all requests` },
          { label: 'Jobs', value: analytics?.totalJobs ?? 0 },
          { label: 'Messages', value: analytics?.totalMessages ?? 0 },
        ]}
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          <ProfileSheet>
            <div className="flex items-center justify-between gap-3 p-5 sm:p-6">
              <div>
                <h2 className="text-[17px] font-semibold tracking-[-0.016em]">What to do today</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {!loaded
                    ? 'Checking what is waiting for you.'
                    : waiting > 0
                      ? `${waiting} ${waiting === 1 ? 'thing needs' : 'things need'} your yes or no. Open each row below and decide.`
                      : 'Nothing needs a decision. You are done for today.'}
                </p>
              </div>
              <Button variant="secondary" size="sm" loading={refreshing.busy} onClick={() => refreshing.run(load)}>
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />Refresh
              </Button>
            </div>
            <QueueRow icon={<BadgeCheck />} label="Work verifications" hint="People waiting for their work email or company to be checked" count={queue.verifications} to="/admin/approvals" />
            <QueueRow icon={<UserCog />} label="Role change requests" hint="People asking to change their account type" count={queue.roleChanges} to="/admin/approvals" />
            <QueueRow icon={<Flag />} label="Open reports" hint="Reports from users that have not been resolved or dismissed" count={queue.reports} to="/admin/moderation" />
            <div className="border-t border-[hsl(var(--surface-border))] p-5 sm:p-6">
              <h3 className="text-[15px] font-semibold">Once a week</h3>
              <ul className="mt-3 grid gap-2 sm:grid-cols-3">
                {WEEKLY.map((w) => (
                  <li key={w.to}>
                    <Link to={w.to} className="tap-target group flex h-full flex-col rounded-xl border border-[hsl(var(--surface-border))] p-3.5 transition-colors hover:bg-muted/40">
                      <span className="flex items-center justify-between gap-2 text-sm font-medium">{w.label}<ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
                      <span className="mt-1 text-xs text-muted-foreground">{w.hint}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </ProfileSheet>

          <ProfileSheet>
            <Section title="Sign-ups by week" empty="No sign-ups in the last 12 weeks.">
              {weekly.some((w) => w.count > 0) && <Bars rows={weekly.map((w) => ({ label: `Week of ${w.week}`, value: w.count }))} />}
            </Section>
            <Section title="Referral requests by status" empty="No referral requests yet.">
              {statuses.length > 0 && <Bars rows={statuses.map((s) => ({ label: words(s.status), value: s.count }))} />}
            </Section>
          </ProfileSheet>
        </div>

        <aside aria-label="System and recent activity" className="min-w-0 space-y-6">
          <ProfileSheet>
            <Section title="System">
              {!loaded ? <p className="text-sm text-muted-foreground" role="status">Loading</p> : (
                <dl className="space-y-2.5 text-sm">
                  <div className="flex items-center justify-between gap-4"><dt className="text-muted-foreground">Database response</dt><dd className="tabular-nums">{health && health.apiResponseTime > 0 ? `${health.apiResponseTime} ms` : 'Not measured'}</dd></div>
                  <div className="flex items-center justify-between gap-4"><dt className="text-muted-foreground">Errors in the last 24 hours</dt><dd className="tabular-nums">{health?.errors24h ?? 0}</dd></div>
                  <div className="flex items-center justify-between gap-4"><dt className="text-muted-foreground">Critical errors</dt><dd className={cn('tabular-nums', (health?.criticalErrors24h ?? 0) > 0 && 'text-destructive')}>{health?.criticalErrors24h ?? 0}</dd></div>
                </dl>
              )}
            </Section>
            <Section title="Latest errors" empty={<span className="inline-flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-success" aria-hidden />No errors in the last 30 days.</span>}>
              {errors.length > 0 && (
                <ul className="space-y-3">
                  {errors.slice(0, 5).map((err) => (
                    <li key={err.id} className="flex gap-3">
                      <TriangleAlert className={cn('mt-0.5 h-4 w-4 shrink-0', err.severity === 'critical' ? 'text-destructive' : 'text-muted-foreground')} aria-hidden />
                      <div className="min-w-0">
                        <p className="line-clamp-2 break-words text-sm">{err.message}</p>
                        <p className="mt-0.5 truncate text-[13px] text-muted-foreground">{[words(err.severity), err.page, when(err.created_at)].filter(Boolean).join(', ')}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </ProfileSheet>

          <ProfileSheet>
            <Section title="Recent admin actions" action={<Link to="/admin/audit-log" className="tap-target text-xs font-medium text-primary hover:underline">View all</Link>} empty="No admin actions logged yet.">
              {actions.length > 0 && (
                <ul className="space-y-3">
                  {actions.map((a) => (
                    <li key={a.id} className="min-w-0">
                      <p className="truncate text-sm"><span className="font-medium">{words(a.action)}</span>{a.target_name && a.target_name !== 'Unknown' ? `, ${a.target_name}` : ''}</p>
                      <p className="mt-0.5 truncate text-[13px] text-muted-foreground">{a.admin_name}, {when(a.created_at)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
            <Section title="Live announcements" action={<Link to="/admin/settings" className="tap-target text-xs font-medium text-primary hover:underline">Manage</Link>} empty="No announcement is showing to users.">
              {liveAnnouncements.length > 0 && (
                <ul className="space-y-3">
                  {liveAnnouncements.map((a) => (
                    <li key={a.id} className="min-w-0">
                      <p className="truncate text-sm font-medium">{a.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{a.content}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </ProfileSheet>
        </aside>
      </div>
    </div>
  )
}
