import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router'
import { ArrowLeft, ArrowRight, ChevronRight, FileText } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { getCompanyBySlug, getRoleBySlug, getLocationBySlug, COMPANIES, type CompanyData } from '@/data/referral-seo'
import { applyHead, SITE_NAME } from '@/lib/applyHead'
import { companyAdvice, companyMeta, companyStats, isSameCompany, NO_STATS, type CompanyStats, type PublicJobRow, type PublicProRow, type PublicUserRow } from '@/lib/companyReferral'
import { initialData } from '@/lib/initialData'
import { PROFESSIONAL_PUBLIC_VIEW, PUBLIC_JOBS_VIEW } from '@/lib/publicColumns'
import { supabase } from '@/lib/supabase'
import { operatorLine, SUPPORT_EMAIL } from '@/config/legal'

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

function ReferralHeader() {
  return (
    <header className="border-b border-border/50 bg-background/80 backdrop-blur-sm sticky top-0 z-20">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Logo />
        <div className="flex items-center gap-3">
          <Link to="/login" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
            Sign in
          </Link>
          <Link to="/login" className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors">
            Get Started
          </Link>
        </div>
      </div>
    </header>
  )
}

function CompanyGrid({ companies }: { companies: CompanyData[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 items-stretch">
      {companies.map(c => (
        <Link
          key={c.slug}
          to={`/referral/${c.slug}`}
          className="flex items-center gap-3 rounded-xl border border-border p-4 hover:bg-muted/50 transition-colors h-full"
        >
          <span className="text-2xl" aria-hidden="true">{c.logo}</span>
          <div>
            <div className="font-medium">{c.name}</div>
            <div className="text-xs text-muted-foreground">{c.industry}</div>
          </div>
        </Link>
      ))}
    </div>
  )
}

function ReferralFooter() {
  return (
    <footer className="border-t border-border/50 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="mx-auto max-w-7xl min-w-0">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col items-center gap-3 sm:items-start">
            <Logo />
            <p className="max-w-xs text-center text-xs text-muted-foreground sm:text-left">The referral platform that connects job seekers with professionals.</p>
          </div>
          <div className="flex flex-col items-center gap-2 sm:items-start">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Product</p>
            <Link to="/about" className="text-sm text-muted-foreground hover:text-foreground">About</Link>
            <Link to="/help" className="text-sm text-muted-foreground hover:text-foreground">Help & Support</Link>
          </div>
          <div className="flex flex-col items-center gap-2 sm:items-start">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Legal</p>
            <Link to="/privacy" className="text-sm text-muted-foreground hover:text-foreground">Privacy Policy</Link>
            <Link to="/terms" className="text-sm text-muted-foreground hover:text-foreground">Terms of Service</Link>
          </div>
          <div className="flex flex-col items-center gap-2 sm:items-start">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Account</p>
            <Link to="/login" className="text-sm text-muted-foreground hover:text-foreground">Sign in</Link>
            <Link to="/contact" className="text-sm text-muted-foreground hover:text-foreground">Contact Us</Link>
          </div>
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-1.5 text-center text-xs text-muted-foreground sm:justify-start sm:border-t sm:border-border/50 sm:pt-6 sm:text-left">
          <FileText className="h-3.5 w-3.5" aria-hidden="true" /> © {new Date().getFullYear()} {operatorLine()}. <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-foreground hover:underline">{SUPPORT_EMAIL}</a>
        </div>
      </div>
    </footer>
  )
}

export default function CompanyReferral() {
  const { company, role, location } = useParams<{ company: string; role?: string; location?: string }>()
  const navigate = useNavigate()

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
      <div className="min-h-screen bg-background">
        <ReferralHeader />
        <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-10 space-y-4">
            <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Ask for a referral by company</h1>
            <p className="max-w-2xl text-lg text-muted-foreground leading-relaxed">Choose the company you want to join. Each page explains what to put in your request and shows if a verified professional there is open to referrals.</p>
          </div>
          <CompanyGrid companies={COMPANIES} />
          <p className="mt-8 text-xs text-muted-foreground">DirectRefer is not affiliated with these companies. Company names belong to their owners.</p>
        </main>
        <ReferralFooter />
      </div>
    )
  }

  if (!companyData) {
    return (
      <div className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl space-y-8">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" /> Back to home
          </Link>
          <div className="text-center space-y-4">
            <h1 className="font-display text-3xl font-bold tracking-tight">Company Not Found</h1>
            <p className="text-muted-foreground">The company you're looking for doesn't exist on our platform yet.</p>
            <Link to="/referral" className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              Browse All Companies
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const relatedCompanies = COMPANIES.filter(c => c.slug !== company).slice(0, 9)
  const advice = companyAdvice(companyData)

  return (
    <div className="min-h-screen bg-background">
      <ReferralHeader />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          <Link to="/" className="hover:text-foreground transition-colors">Home</Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <Link to="/referral" className="hover:text-foreground transition-colors">Referrals</Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="text-foreground font-medium">{companyData.name}</span>
          {roleData && (
            <>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="text-foreground font-medium">{roleData.label}</span>
            </>
          )}
          {locationData && (
            <>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="text-foreground font-medium">{locationData.label}</span>
            </>
          )}
        </nav>

        <div className="mb-12 space-y-6">
          <button onClick={() => window.history.length > 1 ? navigate(-1) : navigate('/')} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
          <div className="flex items-center gap-4">
            <span className="text-5xl" aria-hidden="true">{companyData.logo}</span>
            <div>
              <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                <span>{companyData.industry}</span>
                <span aria-hidden="true">•</span>
                <span>{companyData.headquarters}</span>
              </div>
            </div>
          </div>
          <p className="max-w-2xl text-lg text-muted-foreground leading-relaxed">{description}</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              Find {companyData.name} Professionals <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-border px-6 py-3 text-sm font-medium text-foreground hover:bg-muted transition-colors"
            >
              Become a Professional
            </Link>
          </div>
        </div>

        <section className="mb-12 space-y-4">
          <h2 className="text-2xl font-bold tracking-tight">{companyData.name} on DirectRefer today</h2>
          <p className="text-muted-foreground leading-relaxed">
            {stats.open > 0
              ? `${stats.open} verified ${stats.open === 1 ? 'professional' : 'professionals'} at ${companyData.name} ${stats.open === 1 ? 'is' : 'are'} open to referral requests.`
              : `No verified professional from ${companyData.name} is open to referrals on DirectRefer yet. Create a free account to search again later, or ask someone at a similar company below.`}
            {' '}
            {stats.roles.length > 0
              ? `Recruiters have posted ${stats.roles.length} open ${stats.roles.length === 1 ? 'role' : 'roles'} at ${companyData.name}.`
              : `No recruiter has posted a ${companyData.name} role here yet.`}
          </p>
          {stats.roles.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
              {stats.roles.slice(0, 8).map((r) => (
                <li key={r.id}>
                  <Link to="/referral-jobs" className="text-primary hover:underline">{r.title}</Link>{r.location ? `, ${r.location}` : ''}
                </li>
              ))}
            </ul>
          )}
          <p className="text-sm text-muted-foreground">
            {companyData.description} Sector: {companyData.industry}. Main base in India, as listed here: {companyData.headquarters}.
          </p>
        </section>

        <section className="mb-12 space-y-4">
          <h2 className="text-2xl font-bold tracking-tight">What to put in a referral request for {companyData.name}</h2>
          {advice.map((para) => <p key={para} className="text-muted-foreground leading-relaxed">{para}</p>)}
          <p className="text-muted-foreground leading-relaxed">
            Our guides show the full method: <Link to="/guides/how-to-get-a-referral" className="text-primary hover:underline">how to get a referral</Link> and <Link to="/guides/referral-request-email-templates" className="text-primary hover:underline">request templates you can adapt</Link>.
          </p>
        </section>

        <section className="mb-12 rounded-xl border border-border bg-muted/30 p-8 text-center space-y-4">
          <h2 className="text-2xl font-bold tracking-tight">Ready to Get Referred at {companyData.name}?</h2>
          <p className="text-muted-foreground max-w-lg mx-auto">Sign up free and search for {companyData.name} professionals who are open to referrals.</p>
          <p className="text-xs text-muted-foreground">DirectRefer is not affiliated with {companyData.name}. Company names belong to their owners.</p>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Get Started <ArrowRight className="h-4 w-4" />
          </Link>
        </section>

        <section className="mb-12 space-y-6">
          <h2 className="text-2xl font-bold tracking-tight">Other Companies</h2>
          <CompanyGrid companies={relatedCompanies} />
        </section>
      </main>

      <ReferralFooter />
    </div>
  )
}
