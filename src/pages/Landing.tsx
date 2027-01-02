import { useEffect, useState, type FormEvent } from 'react'
import { rememberReturnTo } from '@/lib/returnTo'
import { Link, useNavigate } from 'react-router'
import { BadgeCheck, Gauge, Lock, Scale, Search } from 'lucide-react'
import { PublicFrame } from '@/components/public/PublicFrame'
import { Faqs } from '@/components/public/parts'
import { useAuth } from '@/context/AuthContext'
import { LANDING_FAQS } from '@/data/faqs'
import { captureUTMFromURL, storeUTMParams, trackPageVisit, persistUTMEvent } from '@/lib/analytics'

const STAGES = [
  { title: 'Sent', who: 'You', text: 'You send your resume, a short note and the job link or Job ID.' },
  { title: 'In review', who: 'The professional', text: 'An employee reads your request. We remind them before it expires.' },
  { title: 'Accepted', who: 'The professional', text: 'They accept, or decline with a reason you can learn from.' },
  { title: 'Referred', who: 'The professional', text: 'They submit your referral inside their company.' },
  { title: 'Applied', who: 'You', text: 'You apply on the company site, then mark it as applied.' },
]

const PAIRS = [
  ['Find the right person', 'Search professionals by company, role or skill. See who has a checked work email and who is open to referrals.', 'Verify your employer', 'A code sent to your work email adds the verified badge. No company mailbox? Ask for a profile review.'],
  ['Send one clear request', 'Add your resume, a short note and the job link or Job ID. A note helper gets you started.', 'Read before you answer', 'Every request comes with the resume, a note and the job. Accept, or decline with a reason the candidate can learn from.'],
  ['Track every step', 'See each request move from sent to applied. We remind the professional, and a request with no reply closes after 14 days.', 'You set the limit', 'Choose how many requests you take each month, or switch off “open to referrals” whenever you need a break.'],
]

const RULES = [
  { icon: BadgeCheck, title: 'Verified professionals', text: 'Professionals verify their employer with a code sent to their work email before earning a verified badge.' },
  { icon: Gauge, title: 'Request limits', text: 'Candidates can hold up to 5 active requests. No spam, no unlimited messages.' },
  { icon: Lock, title: 'Private contacts', text: 'Contact details are hidden until a request is accepted. No cold outreach to inboxes.' },
  { icon: Scale, title: 'Honest outcomes', text: 'A referral is an opportunity, not a guarantee. No fabricated jobs, users, or success stories.' },
]

function Shot({ name, alt, caption, eager }: { name: string; alt: string; caption: string; eager?: boolean }) {
  return (
    <figure className="shot">
      <picture>
        <source media="(max-width: 640px)" srcSet={`/landing/${name}-mobile.webp`} width={780} height={1360} />
        <img src={`/landing/${name}.webp`} width={2560} height={1600} alt={alt} decoding={eager ? 'sync' : 'async'} {...(eager ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })} />
      </picture>
      <figcaption>{caption}</figcaption>
    </figure>
  )
}

export default function Landing() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [company, setCompany] = useState('')

  useEffect(() => {
    const utm = captureUTMFromURL()
    storeUTMParams(utm)
    trackPageVisit('/')
    persistUTMEvent()
  }, [])

  const onSearch = (e: FormEvent) => {
    e.preventDefault()
    const q = company.trim()
    const target = q ? `/app/professionals?q=${encodeURIComponent(q)}` : '/app/professionals'
    if (user) { navigate(target); return }
    rememberReturnTo(target)
    navigate('/login')
  }

  return (
    <PublicFrame>
      <section className="hero">
        <div className="in">
          <div className="hero__row">
            <h1>Get referred by someone who works there.</h1>
            <div>
              <p>Find an employee at the company you want, send one short request, and track it until you hear back.</p>
              <form className="find" role="search" onSubmit={onSearch}>
                <Search className="icon" strokeWidth={1.75} aria-hidden />
                <input type="search" name="q" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Company you want to join" aria-label="Company you want to join" autoComplete="off" enterKeyHint="search" />
                <button className="btn" type="submit">Find<span>professionals</span></button>
              </form>
              <p className="terms">Free for job seekers. Or <Link to="/referral">browse companies</Link>.</p>
            </div>
          </div>
          <Shot name="looking" eager alt="The DirectRefer dashboard: a referral at the Referred stage with Mark as applied as the next step, and a list of four requests with their progress." caption="Your dashboard, shown with sample data." />
        </div>
      </section>

      <section className="sec" id="how-it-works">
        <div className="in">
          <h2>Five stages, and you can see every one</h2>
          <p className="sub">You ask a person. They decide. You always know whose turn it is.</p>
          <ol className="path">
            {STAGES.map((s) => (
              <li key={s.title} className={s.who === 'You' ? 'you' : undefined}>
                <h3>{s.title}</h3>
                <small>{s.who}</small>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
          <p className="after">A request with no reply closes after 14 days, and you can then ask someone else.</p>
        </div>
      </section>

      <section className="sec">
        <div className="in duo">
          <div>
            <h2>Everything a professional needs to decide</h2>
            <p className="sub">Each request arrives with the resume, a note and the job. They accept or decline in one place, up to the monthly limit they set.</p>
          </div>
          <Shot name="referring" alt="The professional view: two requests waiting with Accept and Decline, one accepted referral ready to submit, and the monthly limit." caption="The professional’s view, shown with sample data." />
        </div>
      </section>

      <section className="sec" id="features">
        <div className="in">
          <h2>One free account, both sides</h2>
          <p className="sub">The same account can ask for a referral and give one.</p>
          <div className="card ledger">
            <div>
              <div><h3>Get a referral</h3><p>Ask the right person, and always know where your request stands.</p></div>
              <div><h3>Give a referral</h3><p>Refer people you would vouch for, on your own terms. Your referral bonus stays yours.</p></div>
            </div>
            {PAIRS.map(([getTitle, getText, giveTitle, giveText]) => (
              <div key={getTitle}>
                <div data-side="Get a referral"><h4>{getTitle}</h4><p>{getText}</p></div>
                <div data-side="Give a referral"><h4>{giveTitle}</h4><p>{giveText}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grey" id="trust">
        <div className="in side-head">
          <h2>Rules that keep both sides safe</h2>
          <ul className="rules">
            {RULES.map((r) => (
              <li key={r.title}>
                <r.icon className="icon" strokeWidth={1.75} aria-hidden />
                <h3>{r.title}</h3>
                <p>{r.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="sec">
        <div className="in side-head">
          <h2>Questions people ask first</h2>
          <Faqs items={LANDING_FAQS} />
        </div>
      </section>

      <section className="end">
        <div className="in">
          <div>
            <h2>Don’t just apply. Get referred.</h2>
            <p>Your next role can start with one introduction.</p>
          </div>
          <div className="acts">
            <Link className="btn" to={user ? '/dashboard' : '/login?mode=signup'}>{user ? 'Go to dashboard' : 'Find a professional'}</Link>
            <Link className="btn btn--line" to="/referral">Browse companies</Link>
          </div>
        </div>
      </section>
    </PublicFrame>
  )
}
