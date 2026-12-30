import { useBusy } from '@/hooks/useBusy'
import { useState, useEffect, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { motion } from 'framer-motion'
import {
  BadgeCheck, Building2, Globe, Send, Users,
} from 'lucide-react'
import { Button, ExpandableText, BackButton } from '@/components/ds'
import { MetaItem, ProfileColumns, ProfileFacts, ProfileHero, ProfilePage, ProfileSection, ProfileSheet, ProfileSkeleton, ProfileStats } from '@/components/profile/ProfileShell'

import { CompanyChip, ReportDialog } from '@/components/ui-kit'
import { useApp } from '@/context/AppContext'
import { usePageLoading } from '@/hooks/usePageLoading'
import { supabase } from '@/lib/supabase'
import { RECRUITER_VISIBLE } from '@/data/constants'
import { useMessagesPath } from '@/hooks/useMessagesPath'
import NotFound from '@/pages/NotFound'
import { SignInToView } from '@/components/SignInToView'
import { useAuth } from '@/context/AuthContext'
import { cleanCompanyName } from '@/lib/identityLabels'

interface RecruiterData {
  user: { id: string; slug?: string; full_name: string; avatar_url?: string; linkedin?: string; verified?: boolean }
  reachable: boolean
  company_name: string
  hiring_department: string
  company_size: string
  company_website: string
  company_description: string
  benefits: string[]
  office_locations: string[]
}

async function resolveUserId(paramId: string): Promise<string | null> {
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  if (UUID_RE.test(paramId)) return paramId
  const { data } = await supabase.from('public_profiles').select('id').eq('slug', paramId).maybeSingle()
  if (data?.id) return data.id
  const { data: fallback } = await supabase.from('public_profiles').select('id').ilike('slug', `%/${paramId}`).maybeSingle()
  return fallback?.id ?? null
}

export default function RecruiterPublic() {
  const { id: paramId } = useParams()
  const navigate = useNavigate()
  const loading = usePageLoading(400)
  const { jobs, startConversation, role } = useApp()
  const messagesPath = useMessagesPath()
  const messaging = useBusy()
  const { user, loading: authLoading } = useAuth()
  const [recruiter, setRecruiter] = useState<RecruiterData | null>(null)
  const [loadingData, setLoadingData] = useState(true)

  useEffect(() => {
    if (!paramId) return
    const load = async () => {
      setLoadingData(true)
      try {
        const userId = await resolveUserId(paramId)
        if (!userId) { setLoadingData(false); return }
        const { data: profile } = await supabase
          .from('profiles_recruiter')
          .select('user_id, company_name, hiring_department, company_size, company_website, company_description, benefits, office_locations')
          .eq('user_id', userId)
          .maybeSingle()
        if (!profile) {
          setLoadingData(false)
          return
        }
        const { data: userData } = await supabase
          .from('public_profiles')
          .select('id, full_name, slug, banner_theme, verified')
          .eq('id', userId)
          .maybeSingle()
        const companyName = (profile.company_name ?? '').trim()
        if (!userData && !companyName) {
          setLoadingData(false)
          return
        }
        setRecruiter({
          user: (userData as RecruiterData['user'] | null) ?? { id: userId, full_name: '' },
          reachable: !!userData,
          company_name: cleanCompanyName(companyName) || (userData as { full_name?: string } | null)?.full_name || 'Recruiter',
          hiring_department: profile.hiring_department ?? '',
          company_size: profile.company_size ?? '',
          company_website: profile.company_website ?? '',
          company_description: profile.company_description ?? '',
          benefits: Array.isArray(profile.benefits) ? profile.benefits : [],
          office_locations: Array.isArray(profile.office_locations) ? profile.office_locations : [],
        })
      } catch (err) {
        console.error('Failed to load recruiter profile:', err)
      }
      setLoadingData(false)
    }
    load()
  }, [paramId])

  if (!RECRUITER_VISIBLE) return <Navigate to="/" replace />

  if (loading || loadingData) return <ProfileSkeleton />

  if (!recruiter) return !user && !authLoading ? <SignInToView /> : <NotFound />

  const c = recruiter
  const activeJobs = jobs.filter((j) => j.stage === 'Active' && j.recruiterId === recruiter?.user.id)
  const facts: { label: string; value: ReactNode }[] = [
    c.hiring_department ? { label: 'Hiring for', value: c.hiring_department } : null,
    c.company_size ? { label: 'Company size', value: `${c.company_size} employees` } : null,
    c.office_locations.length > 0 ? { label: 'Offices', value: c.office_locations.join(', ') } : null,
    c.company_website ? {
      label: 'Website',
      value: <a href={`https://${c.company_website}`} target="_blank" rel="noopener noreferrer" className="tap-target break-all text-primary hover:underline">{c.company_website}</a>,
    } : null,
  ].filter((f) => f !== null)

  return (
    <ProfilePage>
      <BackButton />

      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        <ProfileHero
          avatar={<CompanyChip name={c.company_name} className="size-16 rounded-full text-lg sm:size-[72px] sm:text-xl" />}
          title={<span className="inline-flex max-w-full items-center gap-2"><span className="break-words">{c.company_name}</span>{c.user.verified && <BadgeCheck className="h-5 w-5 shrink-0 text-primary" aria-label="Verified" />}</span>}
          subtitle={c.hiring_department ? <span className="inline-flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5" aria-hidden="true" /> {c.hiring_department}</span> : undefined}
          meta={(c.company_size || c.company_website) ? <>
            {c.company_size && <MetaItem icon={<Users aria-hidden="true" />}>{c.company_size} employees</MetaItem>}
            {c.company_website && (
              <a href={`https://${c.company_website}`} target="_blank" rel="noopener noreferrer" className="tap-target inline-flex min-w-0 items-center gap-1.5 text-primary hover:underline">
                <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden /> <span className="truncate">{c.company_website}</span>
              </a>
            )}
          </> : undefined}
          actions={<>
            {c.reachable && (
              <Button loading={messaging.busy} onClick={() => messaging.run(async () => {
                const convId = await startConversation(recruiter?.user.id ?? '')
                if (convId) navigate(`${messagesPath}?conversation=${convId}`)
              })}>
                <Send className="mr-1.5 h-4 w-4" aria-hidden /> Contact recruiter
              </Button>
            )}
            <ReportDialog targetUserId={recruiter?.user.id ?? ''} targetUserName={c.company_name} />
          </>}
        />
      </motion.div>

      <ProfileStats items={[{ label: 'Active jobs', value: activeJobs.length }]} />

      <ProfileColumns
        main={<>
          <ProfileSheet>
            <ProfileSection title={`About ${c.company_name}`} empty={!c.company_description?.trim()}>
              <ExpandableText text={c.company_description ?? ''} />
            </ProfileSection>

            <ProfileSection title={<>Open positions <span className="font-mono text-xs font-normal tabular-nums text-muted-foreground">{activeJobs.length}</span></>}>
              {activeJobs.length === 0 ? (
                <p className="text-sm text-muted-foreground">No active job postings right now.</p>
              ) : (
                <ul className="divide-y divide-[hsl(var(--surface-border))]">
                  {activeJobs.map((j) => (
                    <li key={j.id} className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <div className="break-words text-sm font-semibold">{j.title}</div>
                        <div className="mt-0.5 text-xs text-muted-foreground">{[j.location, j.type, j.salary].filter(Boolean).join(' · ')}</div>
                      </div>
                      {(!user || role === 'individual') && (
                        <Button size="sm" variant="secondary" className="shrink-0 self-start sm:self-auto" asChild>
                          <Link to={`/app/request-referral/${recruiter?.user.id}`}><Send className="mr-1 h-3 w-3" aria-hidden /> Get referral</Link>
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </ProfileSection>

            <ProfileSection title="Benefits and perks" empty={recruiter.benefits.length === 0}>
              <div className="flex flex-wrap gap-2">
                {recruiter.benefits.map((b) => (
                  <span key={b} className="inline-flex min-h-7 items-center rounded-md border border-[hsl(var(--surface-border))] px-3 py-0.5 text-xs font-medium text-muted-foreground">{b}</span>
                ))}
              </div>
            </ProfileSection>
          </ProfileSheet>
        </>}
        aside={<>
          <ProfileSheet>
            <ProfileSection title="Company details" empty={facts.length === 0}>
              <ProfileFacts items={facts} />
            </ProfileSection>

            {c.user.verified && (
              <ProfileSection title={<><BadgeCheck className="h-4 w-4 text-primary" aria-hidden="true" /> Verified account</>}>
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  This recruiter's account has been verified by DirectRefer.
                </p>
              </ProfileSection>
            )}
          </ProfileSheet>
        </>}
      />
    </ProfilePage>
  )
}
