import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { BrandLoader } from '@/components/ds'
import { PublicFrame } from '@/components/public/PublicFrame'
import { PageIntro } from '@/components/public/parts'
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

  const facts = job ? [
    { label: 'Company', text: company },
    { label: 'Location', text: job.location ?? '' },
    { label: 'Type', text: [job.type, job.department].filter(Boolean).join(', ') },
    { label: 'Salary', text: job.salary_range ?? '' },
    { label: 'Posted', text: postedLabel(job.posted_at).replace(/^Posted /, '').replace(/^./, (c) => c.toUpperCase()) },
  ].filter((f) => f.text) : []

  return (
    <PublicFrame>
      {loading ? (
        <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-label="Loading"><BrandLoader /></div>
      ) : !job ? (
        <PageIntro title="This job is not open any more">
          <p>It may have been filled or taken down. You can still find professionals to ask for a referral.</p>
          <p className="acts mt-8"><Link className="btn" to="/login">Sign in</Link><Link className="btn btn--line" to="/">Back to home</Link></p>
        </PageIntro>
      ) : (
        <>
          <header className="in flex flex-wrap items-end justify-between gap-x-12 gap-y-6 pb-10 pt-12 sm:pt-20">
            <div className="min-w-0">
              <h1 className="max-w-[24ch] break-words text-[clamp(2rem,1.4rem+2.2vw,3.25rem)] font-semibold leading-[1.06] tracking-[-0.036em]">{job.title}</h1>
              <p className="mt-3 text-lg text-v3-mute">{[company, job.location].filter(Boolean).join(', ')}</p>
            </div>
            <Link className="btn" to="/login">Sign in to apply</Link>
          </header>
          <div className="in grid gap-x-16 gap-y-10 border-t border-v3-line pb-28 pt-10 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
            {job.description?.trim() ? (
              <section className="max-w-[68ch]">
                <h2 className="text-2xl font-semibold tracking-[-0.024em]">About the job</h2>
                <p className="mt-4 whitespace-pre-wrap break-words text-[1.0625rem] leading-[1.65] text-v3-ink-2">{job.description}</p>
              </section>
            ) : <div />}
            <aside className="lg:order-last">
              <div className="card p-6">
                <dl className="space-y-4">
                  {facts.map((m) => <div key={m.label}><dt className="text-sm text-v3-mute">{m.label}</dt><dd className="break-words font-medium">{m.text}</dd></div>)}
                </dl>
                <p className="mt-5 border-t border-v3-line pt-5 text-[15px] text-v3-mute">Sign in to apply, or to ask a professional at the company for a referral. An account is free.</p>
              </div>
            </aside>
          </div>
        </>
      )}
    </PublicFrame>
  )
}
