import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { useApp } from '@/context/AppContext'
import { COMPANIES } from '@/data/referral-seo'
import { buildCompanyDirectory, filterCompanies, uncoveredCompanies, type CompanyEntry } from '@/lib/companyDirectory'
import { companyFromSearch, requestCompanyReferrer } from '@/lib/companyDemand'
import { CompanyLogo } from '@/components/CompanyLogo'
import { SkelRows, V3Page, plural } from '@/components/v3/parts'

const FIRST_UNCOVERED = 8

function CoveredRow({ c }: { c: CompanyEntry }) {
  const facts = [
    plural(c.professionals, 'active referrer', 'active referrers'),
    c.freshers > 0 ? 'Open to freshers' : '',
    c.industry && c.industry !== 'Technology' ? c.industry : '',
  ].filter(Boolean)
  return (
    <li className="flex flex-col rounded-xl border border-v3-line p-5 shadow-xs" data-covered>
      <div className="flex items-center gap-3">
        <CompanyLogo name={c.name} logoUrl={c.logoUrl} className="size-10 rounded-lg text-sm" />
        <div className="min-w-0">
          <h3 className="t-head truncate">{c.name}</h3>
          <p className="t-sub truncate">{facts.join(', ')}</p>
        </div>
      </div>
      {c.roles.length > 0 && <p className="t-sub mt-4 line-clamp-2">Can refer for {c.roles.slice(0, 3).join(', ')}</p>}
      <div className="mt-auto pt-5"><Link to={`/app/professionals?q=${encodeURIComponent(c.filterValue)}`} className="btn-calm w-full" aria-label={`See referrers at ${c.name}`}>See referrers</Link></div>
    </li>
  )
}

export default function Companies() {
  const { visibleProfessionals, loading } = useApp()
  const [params, setParams] = useSearchParams()
  const [asked, setAsked] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState('')
  const [all, setAll] = useState(false)
  const q = params.get('q') ?? ''
  const setQ = (value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set('q', value)
    else next.delete('q')
    setParams(next, { replace: true })
  }

  const directory = useMemo(() => buildCompanyDirectory(visibleProfessionals), [visibleProfessionals])
  const covered = useMemo(() => filterCompanies(directory, { q, verifiedOnly: false }), [directory, q])
  const uncovered = useMemo(() => uncoveredCompanies(COMPANIES, directory, q), [directory, q])
  const typed = useMemo(() => {
    if (covered.length > 0 || uncovered.length > 0) return null
    return companyFromSearch(q, directory.map((c) => c.name))
  }, [q, covered.length, uncovered.length, directory])
  const shownUncovered = all || q ? uncovered : uncovered.slice(0, FIRST_UNCOVERED)

  const ask = async (name: string) => {
    if (busy) return
    setBusy(name)
    const outcome = await requestCompanyReferrer(name)
    setBusy('')
    if (outcome === 'saved' || outcome === 'already') setAsked((prev) => ({ ...prev, [name]: true }))
    else toast.error(outcome === 'limit' ? 'You have asked for many companies today. Try again tomorrow.' : 'That did not save. Check your connection and try again.')
  }
  const askButton = (name: string) => asked[name]
    ? <p className="t-meta flex h-11 items-center sm:h-10 sm:w-44 sm:justify-end" role="status">Noted. We will look for someone.</p>
    : <button type="button" className="btn-secondary sm:w-44" disabled={!!busy} onClick={() => ask(name)} aria-label={`Request a referrer at ${name}`}>{busy === name ? 'Saving…' : 'Request a referrer'}</button>

  return (
    <V3Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="t-title [.mobile-shell_&]:sr-only">Companies</h1>
          <p className="t-sub mt-1">{loading ? 'Companies where someone here can refer you.' : directory.length === 0 ? 'No company has an active referrer yet.' : `${plural(directory.length, 'company has', 'companies have')} an active referrer right now.`}</p>
        </div>
        <div className="w-full sm:w-72">
          <label className="sr-only" htmlFor="company-q">Search companies</label>
          <input id="company-q" type="search" className="field" placeholder="Search company or industry" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {loading && directory.length === 0 ? <div className="mt-7"><SkelRows count={4} label="Loading companies" /></div> : (
        <>
          {covered.length > 0 && (
            <section className="mt-7" aria-labelledby="covered-h">
              <h2 id="covered-h" className="sr-only">Companies with active referrers</h2>
              <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{covered.map((c) => <CoveredRow key={c.name} c={c} />)}</ul>
            </section>
          )}

          {directory.length === 0 && !q && (
            <div className="empty mt-7">
              <p className="t-head">No active referrers yet</p>
              <p className="t-sub mx-auto mt-1 max-w-sm">Companies appear here when someone who works there switches on referrals. If you work somewhere, you can be the first.</p>
              <Link to="/app/profile" className="btn-primary mt-6">Offer referrals at my company</Link>
            </div>
          )}

          {shownUncovered.length > 0 && (
            <section className="mt-12" aria-labelledby="uncovered-h" data-request-coverage>
              <h2 id="uncovered-h" className="t-head">Request coverage</h2>
              <p className="t-sub mt-1">Nobody here works at these companies yet. Tell us which one you want and we look for a referrer there. Work at one of them? <Link to="/app/profile" className="link">Be the first referrer</Link>.</p>
              <ul className="list mt-4">
                {shownUncovered.map((c) => (
                  <li key={c.name} className="item grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-8">
                    <div className="min-w-0">
                      <p className="t-body truncate">{c.name}</p>
                      <p className="t-meta mt-1">{c.industry}</p>
                    </div>
                    {askButton(c.name)}
                  </li>
                ))}
              </ul>
              {!all && !q && uncovered.length > FIRST_UNCOVERED && (
                <p className="mt-4"><button type="button" className="btn-secondary" onClick={() => setAll(true)}>Show {uncovered.length - FIRST_UNCOVERED} more</button></p>
              )}
            </section>
          )}

          {q && covered.length === 0 && uncovered.length === 0 && (
            <div className="empty mt-7">
              <p className="t-head">{typed ? (asked[typed] ? `Noted. We will look for someone at ${typed}` : `Nobody at ${typed} yet`) : 'No company matches that'}</p>
              <p className="t-sub mx-auto mt-1 max-w-sm">{typed ? 'Tell us you want a referrer there, so we know which company to bring people from next.' : 'Try the company name on its own.'}</p>
              <div className="mt-6 flex flex-col items-center justify-center gap-2 sm:flex-row">
                {typed && !asked[typed] && <button type="button" className="btn-primary max-w-full" disabled={!!busy} onClick={() => ask(typed)}><span className="truncate">{busy === typed ? 'Saving…' : `Request a referrer at ${typed}`}</span></button>}
                <button type="button" className="btn-secondary" onClick={() => setQ('')}>Clear search</button>
              </div>
            </div>
          )}
        </>
      )}
    </V3Page>
  )
}
