import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ds'
import { ProfileSection, ProfileSheet, ProfileStats } from '@/components/profile/ProfileShell'
import { Bars, Empty, Hint } from '@/pages/admin/Visitors'
import { GrowthEmails } from '@/pages/admin/GrowthEmails'
import { CompanyDemand } from '@/pages/admin/CompanyDemand'
import { share } from '@/lib/admin/siteStats'
import { biggestGap, fetchGrowthStats, smartFillRows, type GrowthResult } from '@/lib/admin/growthStats'

const ROLE_NAME: Record<string, string> = { job_seeker: 'Job seekers', professional: 'Professionals', recruiter: 'Recruiters', unknown: 'Not signed in' }

function weekLabel(week: string): string {
  return `Week of ${new Date(`${week}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`
}

export default function Growth() {
  const [result, setResult] = useState<GrowthResult | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setResult(await fetchGrowthStats())
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const g = result?.status === 'ok' ? result.data : null
  const pro = g?.professionals
  const seeker = g?.job_seekers
  const fill = g ? smartFillRows(g.smart_fill) : []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[75ch] text-[13px] leading-relaxed text-muted-foreground">
          Counts real accounts only. Test and demo accounts, deleted accounts and admins are left out.
        </p>
        <Button variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>
          <RefreshCw className="size-4" aria-hidden /> Refresh
        </Button>
      </div>

      {!result && <Empty>Loading</Empty>}
      {result?.status === 'missing' && <Empty>The growth numbers are not set up in the database yet. Migration 108 adds them.</Empty>}
      {result?.status === 'error' && <Empty>The growth numbers could not be loaded. Try Refresh.</Empty>}

      {g && pro && seeker && (
        <>
          <p className="max-w-[75ch] text-[15px] leading-relaxed">{biggestGap(pro)}</p>

          <ProfileStats
            items={[
              { label: 'Professionals', value: pro.registered, hint: 'Signed up' },
              { label: 'Complete profiles', value: pro.complete, hint: `${share(pro.complete, pro.registered)} of professionals` },
              { label: 'Verified', value: pro.verified, hint: `${share(pro.verified, pro.registered)} of professionals` },
              { label: 'Came back', value: pro.returned, hint: 'Signed in again on a later day' },
              { label: 'Job seekers', value: seeker.registered, hint: `${seeker.complete} with a complete profile` },
            ]}
          />

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="min-w-0 space-y-6">
              <ProfileSheet>
                <ProfileSection title="Professionals, from sign-up to ready">
                  <Hint>
                    Each bar is how many professionals reached that step. A complete profile has at least 9 of these 10: name, company, job title, about, skills, years of experience, city, LinkedIn, work history and college.
                  </Hint>
                  <Bars
                    rows={[
                      { label: 'Signed up', value: pro.registered },
                      { label: 'Added company and job title', value: pro.has_job, note: share(pro.has_job, pro.registered) },
                      { label: 'Added skills', value: pro.has_skills, note: share(pro.has_skills, pro.registered) },
                      { label: 'Complete profile', value: pro.complete, note: share(pro.complete, pro.registered) },
                      { label: 'Verified', value: pro.verified, note: share(pro.verified, pro.registered) },
                    ]}
                  />
                  <p className="mt-3 text-[13px] text-muted-foreground">
                    <span className="font-mono tabular-nums text-foreground">{pro.empty}</span> have an empty profile,{' '}
                    <span className="font-mono tabular-nums text-foreground">{pro.open}</span> are open to referrals and{' '}
                    <span className="font-mono tabular-nums text-foreground">{pro.asked}</span> have been asked for a referral at least once.
                  </p>
                </ProfileSection>
                <ProfileSection title="Job seekers, from sign-up to ready">
                  <Hint>A complete profile here has all 7 of: name, headline, city, skills, resume, work history and education.</Hint>
                  <Bars
                    rows={[
                      { label: 'Signed up', value: seeker.registered },
                      { label: 'Uploaded a resume', value: seeker.has_resume, note: share(seeker.has_resume, seeker.registered) },
                      { label: 'Added skills', value: seeker.has_skills, note: share(seeker.has_skills, seeker.registered) },
                      { label: 'Complete profile', value: seeker.complete, note: share(seeker.complete, seeker.registered) },
                      { label: 'Asked for a referral', value: seeker.asked, note: share(seeker.asked, seeker.registered) },
                    ]}
                  />
                </ProfileSection>
              </ProfileSheet>

              <ProfileSheet>
                <ProfileSection title="Sign-ups by week">
                  <Hint>New accounts in each of the last 12 weeks, in India time. The note shows professionals, the group to grow first.</Hint>
                  {g.weeks.length === 0 ? (
                    <Empty>No sign-ups in the last 12 weeks.</Empty>
                  ) : (
                    <Bars
                      rows={g.weeks.map((w) => ({
                        label: weekLabel(w.week),
                        value: w.professionals + w.job_seekers + w.recruiters,
                        note: `${w.professionals} professional${w.professionals === 1 ? '' : 's'}`,
                      }))}
                    />
                  )}
                </ProfileSection>
              </ProfileSheet>
            </div>

            <aside className="min-w-0 space-y-6">
              <GrowthEmails sent={g.emails} />
              <ProfileSheet>
                <ProfileSection title="Smart fill, last 30 days">
                  <Hint>How often people opened Smart fill, how often it read something usable, and how often they saved the result.</Hint>
                  {fill.length === 0 ? (
                    <Empty>No one has used Smart fill since counting began.</Empty>
                  ) : (
                    <ul className="divide-y divide-[hsl(var(--surface-border))]">
                      {fill.map((row) => (
                        <li key={row.role} className="py-3 first:pt-0 last:pb-0">
                          <p className="text-sm font-medium">{ROLE_NAME[row.role] ?? row.role}</p>
                          <p className="mt-0.5 text-[13px] text-muted-foreground">
                            Opened <span className="font-mono tabular-nums text-foreground">{row.opened}</span>, read{' '}
                            <span className="font-mono tabular-nums text-foreground">{row.read}</span>, saved{' '}
                            <span className="font-mono tabular-nums text-foreground">{row.saved}</span>, found nothing{' '}
                            <span className="font-mono tabular-nums text-foreground">{row.failed}</span>
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </ProfileSection>
                <ProfileSection title="Accounts by role">
                  <Hint>The note shows new accounts in the last 30 days.</Hint>
                  <Bars rows={g.roles.map((r) => ({ label: ROLE_NAME[r.role] ?? r.role, value: r.total, note: `${r.last_30} new` }))} />
                </ProfileSection>
              </ProfileSheet>
              <CompanyDemand />
              <div className="space-y-2 px-1 text-xs leading-relaxed text-muted-foreground">
                <p className="font-medium text-foreground">How to read this page</p>
                <p>The numbers come straight from the accounts and profiles in the database, so they are exact, not estimates.</p>
                <p>Smart fill counting starts on the day this page went live. It does not record what a resume says, only that a step happened.</p>
                <p>Visits and traffic sources are on the Visitors page. Links and messages for reaching professionals are on the Outreach page.</p>
              </div>
            </aside>
          </div>
        </>
      )}
    </div>
  )
}
