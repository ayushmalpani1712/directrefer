import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ArrowRight, Search } from 'lucide-react'
import { PublicFrame } from '@/components/public/PublicFrame'
import { PageIntro } from '@/components/public/parts'
import { CompanyLogo } from '@/components/CompanyLogo'
import { Skeleton } from '@/components/ds'
import { initials } from '@/components/v3/parts'
import { useAuth } from '@/context/AuthContext'
import { rememberReturnTo } from '@/lib/returnTo'
import { fetchPublicDetails, fetchPublicPeople, hasDetail, searchPublicPeople, type PublicDetail, type PublicPerson } from '@/lib/publicPeople'

const appTarget = (q: string) => (q ? `/app/professionals?q=${encodeURIComponent(q)}` : '/app/professionals')

export default function People() {
  const { user, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const q = (params.get('q') ?? '').trim().slice(0, 60)
  const [draft, setDraft] = useState(q)
  const [people, setPeople] = useState<PublicPerson[] | null>(null)
  const [details, setDetails] = useState<Record<string, PublicDetail>>({})

  useEffect(() => {
    if (authLoading) return
    if (user) { navigate(appTarget(q), { replace: true }); return }
    let live = true
    void fetchPublicPeople().then((list) => {
      if (!live) return
      if (list === null) {
        rememberReturnTo(appTarget(q))
        navigate('/login', { replace: true })
        return
      }
      setPeople(list)
      void fetchPublicDetails(list.map((p) => p.id)).then((d) => { if (live) setDetails(d) })
    })
    return () => { live = false }
  }, [authLoading, user, navigate, q])

  const onSearch = (e: FormEvent) => {
    e.preventDefault()
    const next = draft.trim()
    setParams(next ? { q: next } : {}, { replace: true })
  }

  const ask = (p: PublicPerson) => {
    rememberReturnTo(`/app/request-referral/${p.id}`, Date.now(), p.name)
    navigate('/login?mode=signup')
  }

  const want = () => {
    rememberReturnTo(appTarget(q))
    navigate('/login?mode=signup')
  }

  const [copied, setCopied] = useState(false)
  const shareText = `I am looking for a job referral${q ? ` at ${q}` : ''}. If you work there, you can refer people on DirectRefer. It is free: https://www.directrefer.in/`
  const copyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareText)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  const found = people ? searchPublicPeople(people, q) : null
  const shown = found && found.matches.length > 0 ? found.matches : people ?? []
  const nobody = Boolean(q) && found !== null && found.matches.length === 0

  return (
    <PublicFrame>
      <PageIntro title="Find professionals who can refer you" className="!pb-8 sm:!pb-10">
        These professionals have said they are open to referral requests at the company shown. Looking is free. You only need an account to ask.
      </PageIntro>
      <div className="in pb-28">
        <form className="find !mt-0 max-w-[560px]" role="search" onSubmit={onSearch}>
          <Search className="icon" strokeWidth={1.75} aria-hidden />
          <input type="search" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Type a company name" aria-label="Company name" />
          <button type="submit" className="btn">Search</button>
        </form>

        <ol className="mt-5 flex flex-wrap gap-x-6 gap-y-1 text-[15px] leading-6 text-v3-mute" aria-label="How it works">
          <li><span className="font-semibold text-v3-ink">1.</span> Pick a professional</li>
          <li><span className="font-semibold text-v3-ink">2.</span> Create a free account</li>
          <li><span className="font-semibold text-v3-ink">3.</span> Send your request</li>
        </ol>

        {people === null ? (
          <div className="mt-8 grid gap-3" aria-busy="true">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-card" />)}
          </div>
        ) : (
          <>
            <p className="mt-8 text-[15px] leading-6 text-v3-mute" aria-live="polite">
              {people.length === 0
                ? 'No professional is listed right now.'
                : nobody
                  ? `No professional at "${q}" yet. Here is everyone who is open to requests right now.`
                  : q && found && !found.exact
                    ? `No professional at "${q}" yet. These professionals mention it in their job title, name or city.`
                    : q
                      ? `${shown.length === 1 ? '1 professional' : `${shown.length} professionals`} at "${q}".`
                      : `${shown.length === 1 ? '1 professional is' : `${shown.length} professionals are`} open to requests right now.`}
              {q && <> <button type="button" className="underline underline-offset-2" onClick={() => { setDraft(''); setParams({}, { replace: true }) }}>Show everyone</button></>}
            </p>
            {q && found && (found.matches.length === 0 || !found.exact) && (
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-card border border-v3-edge bg-v3-grey p-4 sm:p-5">
                <p className="min-w-0 flex-1 basis-[240px] text-[15px] leading-6 text-v3-ink-2">Want a referral at {q}? Create a free account and tell us.</p>
                <button type="button" className="btn btn--line max-sm:w-full" onClick={want}>Tell us you want {q}</button>
                <p className="basis-full border-t border-v3-edge pt-3 text-[15px] leading-6 text-v3-ink-2">
                  Know someone who works at {q}? Send them a message and they can join to refer you.{' '}
                  <a className="underline underline-offset-2" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer">Send on WhatsApp</a>
                  {' or '}
                  <button type="button" className="underline underline-offset-2" onClick={copyShare}>{copied ? 'Message copied' : 'copy the message'}</button>.
                </p>
              </div>
            )}
            <ul className="mt-4 grid gap-3">
              {shown.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-card border border-v3-edge bg-v3-canvas p-4 sm:p-5">
                  <span aria-hidden="true" className="inline-grid size-11 shrink-0 place-items-center rounded-full bg-v3-raised text-sm font-semibold text-v3-ink-2">{initials(p.name)}</span>
                  <div className="min-w-0 flex-1 basis-[220px]">
                    <p className="text-base font-semibold leading-6">{p.name}</p>
                    <p className="text-[15px] leading-6 text-v3-ink-2">{p.jobTitle} at <CompanyLogo name={p.company} logoUrl={p.logoUrl} className="mx-1 align-[-3px]" />{p.company}</p>
                    <p className="text-sm leading-6 text-v3-mute">{[p.place, p.activeThisWeek ? 'Active this week' : '', p.openToFreshers ? 'Open to freshers' : ''].filter(Boolean).join(' · ')}</p>
                  </div>
                  {hasDetail(details[p.id]) && (
                    <details className="order-last basis-full text-[15px] leading-6 text-v3-ink-2">
                      <summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-2">More about {p.name.split(' ')[0]}</summary>
                      <div className="grid gap-2 pb-1 pt-2">
                        {details[p.id].years !== null && <p>{details[p.id].years === 1 ? '1 year' : `${details[p.id].years} years`} of experience</p>}
                        {details[p.id].bio && <p className="max-w-[70ch] whitespace-pre-line">{details[p.id].bio}</p>}
                        {details[p.id].skills.length > 0 && <p className="text-v3-mute">Skills: {details[p.id].skills.join(', ')}</p>}
                      </div>
                    </details>
                  )}
                  <button type="button" className="btn max-sm:w-full" onClick={() => ask(p)} aria-label={`Ask ${p.name} for a referral`}>Ask for a referral <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden /></button>
                </li>
              ))}
            </ul>
            <p className="mt-8 text-[15px] leading-6 text-v3-mute">
              Do you work at a company? <Link className="underline underline-offset-2" to="/login?mode=signup">You can give referrals too</Link>. Asking takes a free account. <Link className="underline underline-offset-2" to="/login?mode=signup">Create an account</Link> or <Link className="underline underline-offset-2" to="/login">sign in</Link>. Your choice is kept.
            </p>
          </>
        )}
      </div>
    </PublicFrame>
  )
}
