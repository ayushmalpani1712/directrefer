import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { PublicFrame } from '@/components/public/PublicFrame'
import { PageIntro, RowGroup } from '@/components/public/parts'
import { CompanyChip } from '@/components/ui-kit'
import { getCompanyBySlug, getRoleBySlug, getLocationBySlug, COMPANIES, type CompanyData } from '@/data/referral-seo'
import { applyHead, SITE_NAME } from '@/lib/applyHead'
import { companyAdvice, companyMeta, companyStats, isSameCompany, NO_STATS, type CompanyStats, type PublicJobRow, type PublicProRow, type PublicUserRow } from '@/lib/companyReferral'
import { initialData } from '@/lib/initialData'
import { PROFESSIONAL_PUBLIC_VIEW, PUBLIC_JOBS_VIEW } from '@/lib/publicColumns'
import { supabase } from '@/lib/supabase'

async function loadCompanyStats(company: CompanyData): Promise<CompanyStats> {
  const [pros, jobs] = await Promise.all([
    supabase.from(PROFESSIONAL_PUBLIC_VIEW).select('user_id, company_name, open_for_referrals').not('company_name', 'is', null),
    supabase.from(PUBLIC_JOBS_VIEW).select('id, title, department, location').eq('status', 'active').limit(100),
  ])
  const proRows = ((pros.data ?? []) as unknown as PublicProRow[]).filter((p) => isSameCompany(p.company_name, company.name))
  const users = proRows.length > 0
    ? await supabase.from('public_profiles').select('id, verified, professional_verified, work_email_verified').in('id', proRows.map((p) => p.user_id))
    : { data: [] }
  return companyStats(company, proRows, (users.data ?? []) as unknown as PublicUserRow[], (jobs.data ?? []) as unknown as PublicJobRow[])
}

function CompanyGrid({ companies }: { companies: CompanyData[] }) {
  return (
    <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
      {companies.map((c) => (
        <li key={c.slug} className="border-t border-v3-line">
          <Link to={`/referral/${c.slug}`} viewTransition className="group flex min-h-[76px] items-center gap-3.5 py-3">
            <CompanyChip name={c.name} />
            <span className="min-w-0">
              <span className="block font-semibold group-hover:text-v3-accent">{c.name}</span>
              <span className="block text-sm text-v3-mute">{c.industry}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export default function CompanyReferral() {
  const { company, role, location } = useParams<{ company: string; role?: string; location?: string }>()

  const companyData = company ? getCompanyBySlug(company) : undefined
  const roleData = role ? getRoleBySlug(role) : undefined
  const locationData = location ? getLocationBySlug(location) : undefined

  const title = useMemo(() => {
    if (!companyData) return 'Page Not Found'
    if (roleData && locationData) return `Get Referred at ${companyData.name} as ${roleData.label} in ${locationData.label}`
    if (roleData) return `Get Referred at ${companyData.name} as ${roleData.label}`
    if (locationData) return `Get Referred at ${companyData.name} in ${locationData.label}`
    return `Get Referred at ${companyData.name}`
  }, [companyData, roleData, locationData])

  const description = useMemo(() => {
    if (!companyData) return ''
    return `Looking for a referral at ${companyData.name}${roleData ? ` as ${roleData.label}` : ''}${locationData ? ` in ${locationData.label}` : ''}? Search DirectRefer for ${companyData.name} professionals who are open to referrals.`
  }, [companyData, roleData, locationData])

  const [stats, setStats] = useState<CompanyStats>(() => initialData()?.companyStats ?? NO_STATS)

  useEffect(() => {
    if (!companyData) return
    let alive = true
    loadCompanyStats(companyData).then((next) => { if (alive) setStats(next) }).catch(() => { if (alive) setStats(NO_STATS) })
    return () => { alive = false }
  }, [companyData])

  useEffect(() => {
    if (!companyData) return
    const meta = companyMeta(companyData, stats)
    const narrowed = Boolean(roleData || locationData)
    applyHead({
      title: `${narrowed ? title : meta.title} | ${SITE_NAME}`,
      description: narrowed ? description.slice(0, 160) : meta.description,
      robots: narrowed || meta.noindex ? 'noindex, follow' : 'index, follow',
      pathname: window.location.pathname,
    })
  }, [companyData, roleData, locationData, stats, title, description])

  if (!company) {
    return (
      <PublicFrame>
        <PageIntro title="Ask for a referral by company" className="!pb-12">Choose the company you want to join. Each page explains what to put in your request and shows if a verified professional there is open to referrals.</PageIntro>
        <div className="in pb-24">
          <CompanyGrid companies={COMPANIES} />
          <p className="mt-10 text-sm text-v3-mute">DirectRefer is not affiliated with these companies. Company names belong to their owners.</p>
        </div>
      </PublicFrame>
    )
  }

  if (!companyData) {
    return (
      <PublicFrame>
        <PageIntro title="Company not found">
          <p>The company you’re looking for doesn’t exist on our platform yet.</p>
          <p className="acts mt-8"><Link className="btn" to="/referral">Browse all companies</Link></p>
        </PageIntro>
      </PublicFrame>
    )
  }

  const relatedCompanies = COMPANIES.filter(c => c.slug !== company).slice(0, 9)
  const advice = companyAdvice(companyData)
  const crumbs = [roleData?.label, locationData?.label].filter(Boolean)
  const inline = 'tap-target font-medium text-v3-ink underline underline-offset-[3px] hover:text-v3-accent'

  return (
    <PublicFrame>
      <div className="in pb-14 pt-8 sm:pb-20 sm:pt-12">
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1.5 text-[15px] text-v3-mute">
            <li><Link to="/" className="tap-target hover:text-v3-ink">Home</Link></li>
            <li className="flex items-center gap-1.5"><ChevronRight className="size-4" strokeWidth={1.75} aria-hidden /><Link to="/referral" className="tap-target hover:text-v3-ink">Referrals</Link></li>
            {[companyData.name, ...crumbs].map((c) => <li key={c} className="flex items-center gap-1.5 text-v3-ink"><ChevronRight className="size-4 text-v3-mute" strokeWidth={1.75} aria-hidden />{c}</li>)}
          </ol>
        </nav>
        <div className="mt-10 grid items-end gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div>
            <h1 className="max-w-[18ch] text-[clamp(2.25rem,1.5rem+2.8vw,3.75rem)] font-semibold leading-[1.04] tracking-[-0.038em]">{title}</h1>
            <p className="mt-4 text-v3-mute">{companyData.industry}, {companyData.headquarters}</p>
          </div>
          <div>
            <p className="text-lg text-v3-mute">{description}</p>
            <p className="acts mt-6">
              <Link to="/login?mode=signup" className="btn">Find {companyData.name} professionals</Link>
              <Link to="/login?mode=signup" className="btn btn--line">Become a professional</Link>
            </p>
          </div>
        </div>
      </div>

      <div className="in">
        <RowGroup title={`${companyData.name} on DirectRefer today`}>
          <div className="max-w-[64ch] space-y-4 text-[1.0625rem] text-v3-ink-2">
            <p>
              {stats.open > 0
                ? `${stats.open} verified ${stats.open === 1 ? 'professional' : 'professionals'} at ${companyData.name} ${stats.open === 1 ? 'is' : 'are'} open to referral requests.`
                : `No verified professional from ${companyData.name} is open to referrals on DirectRefer yet. Create a free account to search again later, or ask someone at a similar company below.`}
              {' '}
              {stats.roles.length > 0
                ? `Recruiters have posted ${stats.roles.length} open ${stats.roles.length === 1 ? 'role' : 'roles'} at ${companyData.name}.`
                : `No recruiter has posted a ${companyData.name} role here yet.`}
            </p>
            {stats.roles.length > 0 && (
              <ul className="list-disc space-y-1 pl-5">
                {stats.roles.slice(0, 8).map((r) => <li key={r.id}><Link to="/referral-jobs" className={inline}>{r.title}</Link>{r.location ? `, ${r.location}` : ''}</li>)}
              </ul>
            )}
            <p className="text-v3-mute">{companyData.description} Sector: {companyData.industry}. Main base in India, as listed here: {companyData.headquarters}.</p>
          </div>
        </RowGroup>
        <RowGroup title={`What to put in a referral request for ${companyData.name}`}>
          <div className="max-w-[64ch] space-y-4 text-[1.0625rem] text-v3-ink-2">
            {advice.map((para) => <p key={para}>{para}</p>)}
            <p>Our guides show the full method: <Link to="/guides/how-to-get-a-referral" className={inline}>how to get a referral</Link> and <Link to="/guides/referral-request-email-templates" className={inline}>request templates you can adapt</Link>.</p>
          </div>
        </RowGroup>
        <RowGroup title="Other companies"><CompanyGrid companies={relatedCompanies} /></RowGroup>
      </div>

      <section className="end !mt-10">
        <div className="in">
          <div>
            <h2>Ready to get referred at {companyData.name}?</h2>
            <p>Sign up free and search for {companyData.name} professionals who are open to referrals.</p>
            <p className="!text-sm">DirectRefer is not affiliated with {companyData.name}. Company names belong to their owners.</p>
          </div>
          <div className="acts"><Link className="btn" to="/login?mode=signup">Create a free account</Link></div>
        </div>
      </section>
    </PublicFrame>
  )
}
