import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Briefcase, Building2, IndianRupee, MapPin } from 'lucide-react'
import { Button } from '@/components/ds'
import { Logo } from '@/components/Logo'
import { ProfileSection, ProfileSheet } from '@/components/profile/ProfileShell'
import { applyHead } from '@/lib/applyHead'
import { PUBLIC_JOBS_VIEW } from '@/lib/publicColumns'
import { supabase } from '@/lib/supabase'

interface PublicJobRow {
  id: string
  title: string
  department: string | null
  location: string | null
  type: string | null
  salary_range: string | null
  description: string | null
  posted_at: string | null
  company_id: string | null
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function postedLabel(iso: string | null, now = Date.now()): string {
  if (!iso) return ''
  const days = Math.floor((now - new Date(iso).getTime()) / 86_400_000)
  if (!Number.isFinite(days) || days < 0) return ''
  if (days === 0) return 'Posted today'
  return days === 1 ? 'Posted 1 day ago' : `Posted ${days} days ago`
}

export default function PublicJob() {
  const { id } = useParams()
  const [job, setJob] = useState<PublicJobRow | null>(null)
  const [company, setCompany] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let live = true
    const load = async () => {
      setLoading(true)
      let row: PublicJobRow | null = null
      if (id && UUID.test(id)) {
        const { data } = await supabase
          .from(PUBLIC_JOBS_VIEW)
          .select('id, title, department, location, type, salary_range, description, posted_at, company_id')
          .eq('id', id)
          .maybeSingle()
        row = (data as PublicJobRow | null) ?? null
      }
      let name = ''
      if (row?.company_id) {
        const { data } = await supabase.from('companies').select('name').eq('id', row.company_id).maybeSingle()
        name = (data as { name?: string } | null)?.name ?? ''
      }
      if (!live) return
      setJob(row)
      setCompany(name)
      setLoading(false)
      applyHead({
        title: row ? `${row.title}${name ? ` at ${name}` : ''} | DirectRefer` : 'Job not open | DirectRefer',
        description: row ? 'Sign in to DirectRefer to apply or ask a professional for a referral.' : 'This job is not open any more.',
        robots: row ? 'index, follow' : 'noindex, follow',
        pathname: window.location.pathname,
      })
    }
    void load()
    return () => { live = false }
  }, [id])

  const meta = job ? [
    company ? { icon: Building2, text: company } : null,
    job.location ? { icon: MapPin, text: job.location } : null,
    job.type || job.department ? { icon: Briefcase, text: [job.type, job.department].filter(Boolean).join(', ') } : null,
    job.salary_range ? { icon: IndianRupee, text: job.salary_range } : null,
  ].filter((m): m is { icon: typeof MapPin; text: string } => m !== null) : []

  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b border-[hsl(var(--surface-border))]">
        <div className="mx-auto flex h-14 w-full max-w-[1320px] items-center justify-between gap-4 px-4 sm:h-16 sm:px-6">
          <Logo />
          <div className="flex items-center gap-4 text-sm font-medium">
            <Link to="/login" className="text-muted-foreground transition-colors hover:text-foreground">Sign in</Link>
            <Link to="/login" className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-[13px] text-primary-foreground transition-opacity hover:opacity-90">Get started</Link>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        {loading ? (
          <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-label="Loading">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          </div>
        ) : !job ? (
          <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
            <h1 className="font-display text-2xl font-semibold tracking-tight">This job is not open any more</h1>
            <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">It may have been filled or taken down. You can still find professionals to ask for a referral.</p>
            <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
              <Button asChild><Link to="/login">Sign in</Link></Button>
              <Button variant="secondary" asChild><Link to="/">Back to home</Link></Button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div>
              <h1 className="break-words font-display text-[28px] font-semibold leading-tight tracking-tight">{job.title}</h1>
              {meta.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                  {meta.map((m) => (
                    <li key={m.text} className="inline-flex min-w-0 items-center gap-1.5">
                      <m.icon className="size-4 shrink-0" aria-hidden /> <span className="break-words">{m.text}</span>
                    </li>
                  ))}
                </ul>
              )}
              {postedLabel(job.posted_at) && <p className="mt-2 text-[13px] text-muted-foreground">{postedLabel(job.posted_at)}</p>}
            </div>

            <div className="flex flex-col gap-3 rounded-[24px] border border-[hsl(var(--surface-border))] bg-card px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm leading-relaxed">Sign in to apply, or to ask a professional at the company for a referral. An account is free.</p>
              <Button asChild className="shrink-0"><Link to="/login">Sign in to apply</Link></Button>
            </div>

            <ProfileSheet>
              <ProfileSection title="About the job" empty={!job.description?.trim()}>
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{job.description}</p>
              </ProfileSection>
            </ProfileSheet>
          </div>
        )}
      </main>
    </div>
  )
}
