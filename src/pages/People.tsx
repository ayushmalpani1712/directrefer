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
import { fetchPublicPeople, searchPublicPeople, type PublicPerson } from '@/lib/publicPeople'

const appTarget = (q: string) => (q ? `/app/professionals?q=${encodeURIComponent(q)}` : '/app/professionals')

export default function People() {
  const { user, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const q = (params.get('q') ?? '').trim().slice(0, 60)
  const [draft, setDraft] = useState(q)
  const [people, setPeople] = useState<PublicPerson[] | null>(null)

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
    })
    return () => { live = false }
  }, [authLoading, user, navigate, q])

  const onSearch = (e: FormEvent) => {
    e.preventDefault()
    const next = draft.trim()
    setParams(next ? { q: next } : {}, { replace: true })
  }

  const ask = (id: string) => {
    rememberReturnTo(`/app/request-referral/${id}`)
    navigate('/login?mode=signup')
  }

  const found = people ? searchPublicPeople(people, q) : null
  const shown = found && found.matches.length > 0 ? found.matches : people ?? []
  const nobody = Boolean(q) && found !== null && found.matches.length === 0

  return (
    <PublicFrame>
      <PageIntro title="People who can refer you" className="!pb-8 sm:!pb-10">
        These people work at the company shown and have said they are open to referral requests. Looking is free. You only need an account to ask.
      </PageIntro>
      <div className="in pb-28">
        <form className="find !mt-0 max-w-[560px]" role="search" onSubmit={onSearch}>
          <Search className="icon" strokeWidth={1.75} aria-hidden />
          <input type="search" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Type a company name" aria-label="Company name" />
          <button type="submit" className="btn">Search</button>
        </form>

        {people === null ? (
          <div className="mt-8 grid gap-3" aria-busy="true">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-card" />)}
          </div>
        ) : (
          <>
            <p className="mt-8 text-[15px] leading-6 text-v3-mute" aria-live="polite">
              {people.length === 0
                ? 'Nobody is listed right now. Create a free account and we will tell you when someone joins.'
                : nobody
                  ? `Nobody at "${q}" yet. Here is everyone who is open to requests right now.`
                  : q && found && !found.exact
                    ? `Nobody works at "${q}" yet. These people mention it in their job title, name or city.`
                    : q
                      ? `${shown.length === 1 ? '1 person' : `${shown.length} people`} at "${q}".`
                      : `${shown.length === 1 ? '1 person is' : `${shown.length} people are`} open to requests right now.`}
              {q && <> <button type="button" className="underline underline-offset-2" onClick={() => { setDraft(''); setParams({}, { replace: true }) }}>Show everyone</button></>}
            </p>
            <ul className="mt-4 grid gap-3">
              {shown.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-card border border-v3-edge bg-v3-canvas p-4 sm:p-5">
                  <span aria-hidden="true" className="inline-grid size-11 shrink-0 place-items-center rounded-full bg-v3-raised text-sm font-semibold text-v3-ink-2">{initials(p.name)}</span>
                  <div className="min-w-0 flex-1 basis-[220px]">
                    <p className="text-base font-semibold leading-6">{p.name}</p>
                    <p className="text-[15px] leading-6 text-v3-ink-2">{p.jobTitle} at <CompanyLogo name={p.company} logoUrl={p.logoUrl} className="mx-1 align-[-3px]" />{p.company}</p>
                    <p className="text-sm leading-6 text-v3-mute">{[p.place, p.activeThisWeek ? 'Active this week' : '', p.openToFreshers ? 'Open to freshers' : ''].filter(Boolean).join(' · ')}</p>
                  </div>
                  <button type="button" className="btn max-sm:w-full" onClick={() => ask(p.id)} aria-label={`Ask ${p.name} for a referral`}>Ask for a referral <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden /></button>
                </li>
              ))}
            </ul>
            <p className="mt-8 text-[15px] leading-6 text-v3-mute">
              Asking takes a free account. <Link className="underline underline-offset-2" to="/login?mode=signup">Create an account</Link> or <Link className="underline underline-offset-2" to="/login">sign in</Link>. Your choice is kept.
            </p>
          </>
        )}
      </div>
    </PublicFrame>
  )
}
