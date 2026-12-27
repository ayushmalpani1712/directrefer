import { useState, useEffect, lazy, Suspense, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  ArrowRight,
  Bell,
  Briefcase,
  ChartColumn,
  Check,
  FileText,
  GraduationCap,
  Menu,
  MessageSquare,
  Search,
  Send,
  Share2,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  TrendingUp,
  Users,
  X,
  Zap,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/Logo'
import { FadeIn } from '@/components/FadeIn'
import { DeferUntilVisible } from '@/components/DeferUntilVisible'

const SceneCarousel = lazy(() => import('@/components/landing/SceneCarousel'))
import { useAuth } from '@/context/AuthContext'
import { RECRUITER_VISIBLE } from '@/data/constants'
import { LANDING_FAQS } from '@/data/faqs'
import { operatorLine, SUPPORT_EMAIL } from '@/config/legal'
import { captureUTMFromURL, storeUTMParams, trackPageVisit, persistUTMEvent } from '@/lib/analytics'
import { cn } from '@/lib/utils'

const WRAP = 'mx-auto w-full max-w-[1240px] px-4 sm:px-7'
const LINE = 'border-[hsl(var(--surface-border))]'
const CARD = 'rounded-[24px] border border-[hsl(var(--surface-border))] bg-card'
const SECTION = 'landing-deferred py-12 sm:py-16'
const H2 = 'font-display text-[22px] font-semibold leading-tight tracking-tight text-foreground sm:text-[26px]'
const LEAD = 'mt-2.5 max-w-[52ch] text-[15px] leading-relaxed text-muted-foreground'
const NAV_LINK = 'flex min-h-[44px] items-center rounded-md transition-colors duration-150 hover:text-foreground'
const MENU_LINK = 'flex min-h-[44px] items-center rounded-lg px-3 py-3 text-left transition-colors duration-150 hover:bg-muted hover:text-foreground'
const FOOT_LINK = 'flex min-h-[40px] items-center text-[13px] text-muted-foreground transition-colors duration-150 hover:text-foreground'
const FOOT_HEAD = 'mb-1 text-[12px] font-semibold text-foreground'
const SOCIAL = 'flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground'
const DOTS = { backgroundImage: 'radial-gradient(hsl(var(--border)) 1px, transparent 1px)', backgroundSize: '18px 18px' }

const FEATURE_GROUPS = [
  {
    icon: GraduationCap,
    title: 'For job seekers',
    lead: 'Ask the right person, and always know where your request stands.',
    items: [
      { title: 'Find the right person', desc: 'Search professionals by company, role or skill. See who has a checked work email and who is open to referrals.' },
      { title: 'Send one clear request', desc: 'Add your resume, a short note and the job link or Job ID. A note helper gets you started.' },
      { title: 'Track every step', desc: 'Requested, In review, Accepted, Referred, Applied. We remind the professional, and a request with no reply closes after 14 days.' },
      { title: 'Build your profile in minutes', desc: 'Fill it from your resume (PDF or Word) or from your LinkedIn profile.' },
      { title: 'Let professionals find you', desc: 'Switch on "Let professionals find me" and they can offer you a referral first.' },
      { title: 'Browse referral jobs', desc: 'See open roles, how well your skills match, and answer a few screening questions when a job asks for them.' },
      { title: 'No one at your company yet?', desc: 'Ask for a referrer at that company with one tap, so we know where people are needed.' },
    ],
  },
  {
    icon: Briefcase,
    title: 'For professionals',
    lead: 'Refer people you would vouch for, on your own terms. Your referral bonus stays yours.',
    items: [
      { title: 'Verify your employer', desc: 'A code sent to your work email adds the verified badge. No company mailbox? Ask for a profile review.' },
      { title: 'You set the limit', desc: 'Choose how many requests you take each month, or switch off "open to referrals" whenever you need a break.' },
      { title: 'Read before you answer', desc: 'Every request comes with the resume, a note and the job. Accept, or decline with a reason the candidate can learn from.' },
      { title: 'Find candidates yourself', desc: 'Search job seekers who match your skills and offer a referral.' },
      { title: 'One account, both sides', desc: 'Give referrals and look for your own next role from the same profile.' },
    ],
  },
  ...(RECRUITER_VISIBLE ? [{
    icon: Users,
    title: 'For recruiters',
    lead: 'Post roles and meet candidates who come with context.',
    items: [
      { title: 'Post jobs', desc: 'Add a role with its details and your own screening questions.' },
      { title: 'Search talent', desc: 'Find job seekers by skill, role and location.' },
      { title: 'Run your pipeline', desc: 'Move applicants across a simple board, from applied to hired.' },
    ],
  }] : []),
]

const EVERYONE = [
  { icon: MessageSquare, title: 'Messages', desc: 'Talk inside DirectRefer once you are connected.' },
  { icon: Bell, title: 'Notifications', desc: 'In the app and by email when something changes.' },
  { icon: Share2, title: 'Share links', desc: 'Share your profile or a job with one link.' },
  { icon: Smartphone, title: 'Works like an app', desc: 'Add it to your phone home screen. Light and dark mode.' },
]

const PROOF = [
  { title: 'Free for job seekers', desc: 'No fees, no spam' },
  { title: 'Work email checked', desc: 'The badge shows only after that' },
  { title: 'Request limits', desc: 'They protect every professional' },
]

const HIGHLIGHTS = [
  { icon: Zap, label: 'Direct connections' },
  { icon: ShieldCheck, label: 'Verified profiles' },
  { icon: ChartColumn, label: 'Transparent tracking' },
]

const STEPS = [
  { step: '1', title: 'Find your insider', desc: 'Search verified professionals by company, role, and availability.', icon: Users },
  { step: '2', title: 'Send a short request', desc: 'Write a short note, attach your resume. It goes directly to a real employee.', icon: Send },
  { step: '3', title: 'Know where you stand', desc: 'Track your referral from sent to accepted. No more guessing.', icon: TrendingUp },
]

const TRUST = [
  { icon: ShieldCheck, title: 'Verified professionals', desc: 'Professionals verify their employer with a code sent to their work email before earning a verified badge.' },
  { icon: Users, title: 'Request limits', desc: 'Candidates can hold up to 5 active requests. No spam, no unlimited messages.' },
  { icon: Send, title: 'Private contacts', desc: 'Contact details are hidden until a request is accepted. No cold outreach to inboxes.' },
  { icon: FileText, title: 'Honest outcomes', desc: 'A referral is an opportunity, not a guarantee. No fabricated jobs, users, or success stories.' },
]

const GAPS = [
  { icon: Search, title: 'You don’t know who refers', problem: 'Finding someone who can actually refer you at a specific company means scrolling through endless profiles.', solution: 'DirectRefer shows you exactly who’s verified, available, and accepting referral requests, filtered by company and role.' },
  { icon: ShieldOff, title: 'No verification layer', problem: 'Anyone can claim to work anywhere on LinkedIn. You can’t tell real insiders from people who just updated their headline.', solution: 'Professionals can verify their employer with a code sent to their work email. The verified badge appears only after they do.' },
  { icon: Send, title: 'Cold DMs get ignored', problem: 'Cold messages are easy to miss, and most referral asks never get a reply.', solution: 'DirectRefer requests are structured, professional, and include your resume + note. Professionals have capacity limits, so they actually read them.' },
]

const SAMPLE_PROS = [
  { initials: 'VP', role: 'Software engineer', area: 'Product company', verified: true },
  { initials: 'VP', role: 'Product manager', area: 'Fintech', verified: true },
  { initials: 'P', role: 'Data scientist', area: 'E-commerce', verified: false },
]

const SAMPLE_STEPS = ['Requested', 'In review', 'Accepted', 'Referred', 'Applied']
const SAMPLE_REACHED = 3

function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function HeroPreview() {
  return (
    <div className="min-w-0">
      <div className="relative">
        <div aria-hidden className="absolute bottom-8 left-6 right-0 top-0 rounded-[28px] bg-primary/[0.06] lg:bottom-10 lg:left-10" style={DOTS} />
        <div className="relative flex min-h-[380px] flex-col justify-between gap-6 pt-9 lg:min-h-[500px] lg:pt-11">
          <div className={cn(CARD, 'w-[94%] overflow-hidden lg:w-[86%]')}>
            {SAMPLE_PROS.map((p, i) => (
              <div
                key={p.role}
                className={cn(
                  'flex items-center gap-3 px-4 py-3.5 sm:px-[18px]',
                  i > 0 && 'border-t border-[hsl(var(--surface-border))]',
                  i === 0 && 'bg-primary/[0.05] shadow-[inset_2px_0_0_hsl(var(--primary))]',
                )}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-primary/20 bg-primary/10 text-[12px] font-semibold text-primary">{p.initials}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[14px] font-semibold text-foreground">
                    <span className="truncate">{p.role}</span>
                    {p.verified && <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary" aria-label="Verified" />}
                  </div>
                  <div className="truncate text-[12.5px] text-muted-foreground">{p.area} · open to referrals</div>
                </div>
                <span
                  className={cn(
                    'flex h-8 shrink-0 items-center rounded-lg px-3 text-[12.5px] font-medium',
                    i === 0 ? 'bg-primary text-primary-foreground' : 'border border-[hsl(var(--surface-border))] text-foreground',
                  )}
                >
                  Request
                </span>
              </div>
            ))}
          </div>
          <div className={cn(CARD, 'ml-auto w-[88%] px-4 py-4 sm:px-5 lg:mr-5 lg:w-[74%]')}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <span className="text-[14px] font-semibold text-foreground">Where your request is</span>
              <span className="flex h-[22px] shrink-0 items-center rounded-full border border-primary/30 px-2.5 text-[11.5px] font-medium text-primary">{SAMPLE_STEPS[SAMPLE_REACHED]}</span>
            </div>
            <div className="flex gap-1.5" aria-hidden>
              {SAMPLE_STEPS.map((step, i) => (
                <span key={step} className={cn('h-[3px] flex-1 rounded-full', i <= SAMPLE_REACHED ? 'bg-primary' : 'bg-foreground/[0.08]')} />
              ))}
            </div>
            <div className="mt-2 flex justify-between gap-1 text-[10.5px] leading-none text-muted-foreground sm:text-[11.5px]">
              {SAMPLE_STEPS.map((step, i) => (
                <span key={step} className={cn(i === SAMPLE_REACHED && 'font-semibold text-foreground')}>{step}</span>
              ))}
            </div>
            <p className="mt-3 text-[12.5px] leading-relaxed text-muted-foreground">
              <span className="font-semibold text-foreground">Your move.</span> You were referred. Apply on the company site, then mark it as applied.
            </p>
          </div>
        </div>
      </div>
      <p className="mt-3 text-center text-[11px] text-muted-foreground lg:pl-10">Product preview with sample content</p>
    </div>
  )
}

export default function Landing() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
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
    navigate(q ? `/app/professionals?q=${encodeURIComponent(q)}` : '/app/professionals')
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-background">
      <header className={cn('sticky top-0 z-20 border-b bg-background', LINE)}>
        <div className={cn(WRAP, 'flex h-14 items-center gap-8 sm:h-[68px]')}>
          <Logo />
          <nav className="hidden items-center gap-7 text-sm font-medium text-muted-foreground md:flex">
            <Link to="/app/professionals" className={NAV_LINK}>Professionals</Link>
            <Link to="/referral-jobs" className={NAV_LINK}>Referral jobs</Link>
            <button type="button" onClick={() => scrollTo('how-it-works')} className={NAV_LINK}>How it works</button>
            <button type="button" onClick={() => scrollTo('features')} className={NAV_LINK}>Features</button>
            <button type="button" onClick={() => scrollTo('trust')} className={NAV_LINK}>Why trust</button>
          </nav>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            {user ? (
              <Button size="sm" className="h-10 rounded-[22px] px-3.5 text-[13px] shadow-none hover:shadow-none sm:h-9" asChild>
                <Link to="/dashboard">Go to Dashboard <ArrowRight className="h-3.5 w-3.5" /></Link>
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" className="hidden h-9 text-[14px] text-muted-foreground sm:inline-flex" asChild><Link to="/login">Sign in</Link></Button>
                <Button size="sm" className="h-10 rounded-[22px] px-3.5 text-[13px] shadow-none hover:shadow-none sm:h-9" asChild>
                  <Link to="/login">Get started</Link>
                </Button>
              </>
            )}
            <button
              type="button"
              className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-muted md:hidden"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {mobileMenuOpen && (
          <div className={cn('border-t bg-background px-4 pb-4 pt-2 md:hidden', LINE)}>
            <nav className="flex flex-col gap-1 text-sm font-medium text-muted-foreground">
              <Link to="/app/professionals" onClick={() => setMobileMenuOpen(false)} className={MENU_LINK}>Professionals</Link>
              <Link to="/referral-jobs" onClick={() => setMobileMenuOpen(false)} className={MENU_LINK}>Referral jobs</Link>
              <button type="button" onClick={() => { scrollTo('how-it-works'); setMobileMenuOpen(false) }} className={MENU_LINK}>How it works</button>
              <button type="button" onClick={() => { scrollTo('features'); setMobileMenuOpen(false) }} className={MENU_LINK}>Features</button>
              <button type="button" onClick={() => { scrollTo('trust'); setMobileMenuOpen(false) }} className={MENU_LINK}>Why trust</button>
              {!user && (
                <Link to="/login" onClick={() => setMobileMenuOpen(false)} className={MENU_LINK}>Sign in</Link>
              )}
            </nav>
          </div>
        )}
      </header>

      <main id="main-content">
        <section className="pb-12 pt-8 sm:pb-16 lg:pt-12">
          <div className={cn(WRAP, 'grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14')}>
            <div className="min-w-0">
              <h1 className="font-display text-[34px] font-semibold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-[46px] xl:text-[54px]">
                Get referred by someone who <span className="text-primary">works there.</span>
              </h1>
              <p className="mt-5 max-w-[46ch] text-base leading-relaxed text-muted-foreground sm:text-[17px]">
                Find a professional at the company you want, send one short request, and track it until you hear back.
              </p>
              <form
                role="search"
                onSubmit={onSearch}
                className={cn('mt-7 flex max-w-[520px] flex-col gap-2 rounded-[24px] border bg-card p-2 sm:flex-row', LINE)}
              >
                <label className="flex h-11 min-w-0 flex-1 items-center gap-2.5 px-3">
                  <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  <input
                    type="search"
                    name="q"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Company you want to join"
                    aria-label="Company you want to join"
                    autoComplete="off"
                    enterKeyHint="search"
                    className="h-full w-full min-w-0 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground sm:text-[15px] [&::-webkit-search-cancel-button]:appearance-none"
                  />
                </label>
                <Button type="submit" size="lg" className="h-11 rounded-[22px] px-5 text-[15px] shadow-none hover:shadow-none">
                  Find professionals <ArrowRight className="h-4 w-4" />
                </Button>
              </form>
              <p className="mt-3 flex flex-wrap items-center gap-x-1.5 text-[13px] text-muted-foreground">
                <span>Or</span>
                <Link to="/referral-jobs" className={cn('inline-flex min-h-[40px] items-center border-b font-semibold text-foreground transition-colors duration-150 hover:text-primary sm:min-h-0', LINE)}>
                  browse referral jobs and companies
                </Link>
                <span aria-hidden>·</span>
                <button type="button" onClick={() => scrollTo('how-it-works')} className={cn('inline-flex min-h-[40px] items-center border-b font-semibold text-foreground transition-colors duration-150 hover:text-primary sm:min-h-0', LINE)}>
                  How it works
                </button>
              </p>
              <dl className={cn('mt-7 flex flex-col gap-3 border-t pt-6 sm:flex-row sm:gap-7', LINE)}>
                {PROOF.map((p) => (
                  <div key={p.title}>
                    <dt className="text-[14px] font-semibold text-foreground">{p.title}</dt>
                    <dd className="text-[13px] text-muted-foreground">{p.desc}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <HeroPreview />
          </div>
        </section>

        <section id="how-it-works" className={cn(SECTION, 'scroll-mt-20')}>
          <div className={WRAP}>
            <FadeIn>
              <h2 className={H2}>Three steps. One referral. Zero cold applications.</h2>
              <p className={LEAD}>No fees. The referral comes first: you ask a person, and open roles are there when recruiters post them.</p>
            </FadeIn>
            <div className="mt-7 grid gap-4 md:grid-cols-[1.4fr_1fr_1fr]">
              {STEPS.map((s, i) => (
                <FadeIn key={s.step} delay={i * 0.08} className="h-full">
                  <div className={cn('flex h-full flex-col rounded-[24px] p-5 sm:p-[22px]', i === 0 ? 'bg-primary/[0.06]' : cn('border bg-card', LINE))}>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[12px] tabular-nums text-muted-foreground">0{s.step}</span>
                      <s.icon className="h-4 w-4 text-primary" aria-hidden />
                    </div>
                    <h3 className="mt-5 text-[17px] font-semibold tracking-tight text-foreground">{s.title}</h3>
                    <p className="mt-1.5 text-[14px] leading-relaxed text-muted-foreground">{s.desc}</p>
                  </div>
                </FadeIn>
              ))}
            </div>
          </div>
        </section>

        <section className={SECTION}>
          <div className={cn(WRAP, 'grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14')}>
            <FadeIn>
              <h2 className={H2}>See it in action</h2>
              <p className={LEAD}>From sign-up to your first referral request.</p>
              <ul className={cn('mt-6 divide-y divide-[hsl(var(--surface-border))] border-y', LINE)}>
                {HIGHLIGHTS.map((h) => (
                  <li key={h.label} className="flex items-center gap-3 py-3 text-[14px] font-medium text-foreground">
                    <h.icon className="h-4 w-4 shrink-0 text-primary" aria-hidden /> {h.label}
                  </li>
                ))}
              </ul>
            </FadeIn>
            <FadeIn delay={0.1} className="min-w-0">
              <DeferUntilVisible fallback={<div className={cn(CARD, 'h-[440px] sm:h-[500px]')} />}>
                <Suspense fallback={<div className={cn(CARD, 'h-[440px] sm:h-[500px]')} />}>
                  <SceneCarousel />
                </Suspense>
              </DeferUntilVisible>
            </FadeIn>
          </div>
        </section>

        <section id="trust" className={cn(SECTION, 'scroll-mt-20')}>
          <div className={WRAP}>
            <FadeIn>
              <h2 className={H2}>Trust is the product</h2>
              <p className={LEAD}>A referral marketplace only works when both sides feel safe.</p>
            </FadeIn>
            <FadeIn delay={0.08} className="mt-7">
              <div className={cn(CARD, 'grid overflow-hidden sm:grid-cols-2')}>
                {TRUST.map((t, i) => (
                  <div
                    key={t.title}
                    className={cn(
                      'flex gap-3.5 p-5 sm:p-6',
                      i > 0 && 'border-t border-[hsl(var(--surface-border))]',
                      i === 1 && 'sm:border-t-0',
                      i % 2 === 1 && 'sm:border-l sm:border-[hsl(var(--surface-border))]',
                    )}
                  >
                    <t.icon className="mt-0.5 h-[18px] w-[18px] shrink-0 text-primary" aria-hidden />
                    <div>
                      <h3 className="text-[15px] font-semibold text-foreground">{t.title}</h3>
                      <p className="mt-1 text-[14px] leading-relaxed text-muted-foreground">{t.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </FadeIn>
          </div>
        </section>

        <section className={SECTION}>
          <div className={WRAP}>
            <FadeIn>
              <h2 className={H2}>Why not just use LinkedIn?</h2>
              <p className={LEAD}>LinkedIn is great for networking. But when you need a referral, it has three critical gaps.</p>
            </FadeIn>
            <FadeIn delay={0.08} className="mt-7">
              <div className={cn(CARD, 'overflow-hidden')}>
                <div className={cn('hidden border-b md:grid md:grid-cols-[minmax(0,0.75fr)_minmax(0,1fr)_minmax(0,1fr)]', LINE)} aria-hidden>
                  <div />
                  <p className="px-6 py-4 text-[14px] font-semibold text-muted-foreground">LinkedIn</p>
                  <p className="bg-primary/[0.06] px-6 py-4 text-[14px] font-semibold text-primary">DirectRefer</p>
                </div>
                {GAPS.map((item, i) => (
                  <div
                    key={item.title}
                    className={cn('grid md:grid-cols-[minmax(0,0.75fr)_minmax(0,1fr)_minmax(0,1fr)]', i > 0 && 'border-t border-[hsl(var(--surface-border))]')}
                  >
                    <h3 className="flex items-start gap-3 px-5 pb-1 pt-5 text-[15px] font-semibold text-foreground md:p-6">
                      <item.icon className="mt-0.5 h-[18px] w-[18px] shrink-0 text-primary" aria-hidden />
                      {item.title}
                    </h3>
                    <div className="flex items-start gap-3 px-5 py-4 md:p-6">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground" aria-hidden>
                        <X className="h-3 w-3" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[12px] font-semibold text-muted-foreground md:sr-only">LinkedIn</p>
                        <p className="mt-0.5 text-[14px] leading-relaxed text-muted-foreground md:mt-0">{item.problem}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3 bg-primary/[0.06] px-5 py-4 md:p-6">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground" aria-hidden>
                        <Check className="h-3 w-3" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[12px] font-semibold text-primary md:sr-only">DirectRefer</p>
                        <p className="mt-0.5 text-[14px] leading-relaxed text-foreground md:mt-0">{item.solution}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </FadeIn>
          </div>
        </section>

        <section id="features" className={cn(SECTION, 'scroll-mt-20')}>
          <div className={WRAP}>
            <FadeIn>
              <h2 className={H2}>Everything you can do on DirectRefer today</h2>
              <p className={LEAD}>One free account. Every feature below is live now.</p>
            </FadeIn>
            <FadeIn delay={0.08} className="mt-8">
              <div className={cn('grid border-t', LINE, FEATURE_GROUPS.length > 2 ? 'lg:grid-cols-3' : 'lg:grid-cols-2')}>
                {FEATURE_GROUPS.map((g, i) => (
                  <div
                    key={g.title}
                    className={cn(
                      'py-7 lg:py-8',
                      i > 0 && 'border-t border-[hsl(var(--surface-border))] lg:border-l lg:border-t-0 lg:pl-8',
                      i < FEATURE_GROUPS.length - 1 && 'lg:pr-8',
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <g.icon className="h-[18px] w-[18px] text-primary" aria-hidden />
                      <h3 className="text-[16px] font-semibold tracking-tight text-foreground">{g.title}</h3>
                    </div>
                    <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{g.lead}</p>
                    <ul className="mt-6 space-y-5">
                      {g.items.map((f) => (
                        <li key={f.title} className="flex gap-3">
                          <Check className="mt-[3px] h-4 w-4 shrink-0 text-primary" aria-hidden />
                          <div className="min-w-0">
                            <p className="text-[14.5px] font-semibold leading-snug text-foreground">{f.title}</p>
                            <p className="mt-1 text-[13.5px] leading-relaxed text-muted-foreground">{f.desc}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <div className={cn('grid gap-x-8 gap-y-6 border-t pt-7 sm:grid-cols-2 lg:grid-cols-4', LINE)}>
                {EVERYONE.map((f) => (
                  <div key={f.title} className="flex gap-3">
                    <f.icon className="mt-0.5 h-[18px] w-[18px] shrink-0 text-primary" aria-hidden />
                    <div className="min-w-0">
                      <p className="text-[14.5px] font-semibold leading-snug text-foreground">{f.title}</p>
                      <p className="mt-1 text-[13.5px] leading-relaxed text-muted-foreground">{f.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </FadeIn>
          </div>
        </section>

        <section className={SECTION}>
          <div className={cn(WRAP, 'grid grid-cols-1 items-start gap-7 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] lg:gap-14')}>
            <FadeIn>
              <h2 className={H2}>Frequently asked questions</h2>
              <p className={LEAD}>What people ask before they start.</p>
            </FadeIn>
            <FadeIn delay={0.08} className="min-w-0">
              <div className={cn(CARD, 'divide-y divide-[hsl(var(--surface-border))]')}>
                {LANDING_FAQS.map((item) => (
                  <div key={item.q} className="p-5 sm:px-6">
                    <h3 className="text-[15px] font-semibold text-foreground">{item.q}</h3>
                    <p className="mt-1.5 text-[14px] leading-relaxed text-muted-foreground">{item.a}</p>
                  </div>
                ))}
              </div>
            </FadeIn>
          </div>
        </section>

        <section className="landing-deferred pb-14 pt-6 sm:pb-20">
          <div className={WRAP}>
            <FadeIn>
              <div className="next-panel">
                <div className="min-w-0">
                  <h2 className="font-display text-[22px] font-semibold leading-tight tracking-tight sm:text-[26px]">
                    Don&rsquo;t just apply. Get referred.
                  </h2>
                  <p className="mt-1.5 text-[15px] opacity-80">Your next role can start with one introduction.</p>
                </div>
                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-4">
                  <Link to={user ? '/dashboard' : '/login'} className="next-panel-btn justify-center">
                    {user ? 'Go to Dashboard' : 'Find a professional'} <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link to="/referral-jobs" className="flex h-11 items-center justify-center rounded-[22px] border border-white/25 px-4 text-[14px] font-medium transition-colors duration-150 hover:bg-white/10">
                    Browse referral jobs
                  </Link>
                </div>
              </div>
            </FadeIn>
          </div>
        </section>
      </main>

      <footer className={cn('border-t py-10 sm:py-12', LINE)} style={{ paddingBottom: 'max(2.5rem, env(safe-area-inset-bottom))' }}>
        <div className={WRAP}>
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr]">
            <div className="col-span-2 flex flex-col items-start gap-3 lg:col-span-1">
              <Link to="/" className="flex min-h-[40px] items-center gap-2.5" aria-label="DirectRefer — Home">
                <svg viewBox="0 0 512 385" className="logo-mark h-7 w-auto" aria-hidden="true">
                  <image href="/logo-emblem.webp" width="512" height="385" />
                </svg>
                <span className="font-display text-base font-bold text-foreground">DirectRefer</span>
              </Link>
              <p className="max-w-[240px] text-[13px] leading-relaxed text-muted-foreground">Ask for the referral, without the awkward cold DM.</p>
              <div className="-ml-3 flex items-center gap-1">
                <a href="https://linkedin.com/in/direct-refer" target="_blank" rel="noopener noreferrer" className={SOCIAL} aria-label="LinkedIn">
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" /></svg>
                </a>
                <a href="https://x.com/directrefer" target="_blank" rel="noopener noreferrer" className={SOCIAL} aria-label="X (Twitter)">
                  <svg className="h-3 w-3" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>
                </a>
                <a href="mailto:support@directrefer.in" className={SOCIAL} aria-label="Email">
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="16" x="2" y="4" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" /></svg>
                </a>
              </div>
            </div>
            <div className="flex flex-col items-start">
              <p className={FOOT_HEAD}>Product</p>
              <Link to="/app/professionals" className={FOOT_LINK}>Browse Professionals</Link>
              <Link to="/referral-jobs" className={FOOT_LINK}>Referral Jobs</Link>
              <Link to="/guides" className={FOOT_LINK}>Guides</Link>
            </div>
            <div className="flex flex-col items-start">
              <p className={FOOT_HEAD}>Company</p>
              <Link to="/about" className={FOOT_LINK}>About Us</Link>
              <Link to="/contact" className={FOOT_LINK}>Contact</Link>
            </div>
            <div className="flex flex-col items-start">
              <p className={FOOT_HEAD}>Support</p>
              <Link to="/help" className={FOOT_LINK}>Help Center</Link>
              <Link to="/contact" className={FOOT_LINK}>Contact Us</Link>
              {user ? (
                <Link to="/dashboard" className={FOOT_LINK}>Dashboard</Link>
              ) : (
                <Link to="/login" className={FOOT_LINK}>Sign in</Link>
              )}
            </div>
            <div className="flex flex-col items-start">
              <p className={FOOT_HEAD}>Legal</p>
              <Link to="/privacy" className={FOOT_LINK}>Privacy Policy</Link>
              <Link to="/terms" className={FOOT_LINK}>Terms of Service</Link>
              <Link to="/cookies" className={FOOT_LINK}>Cookie Policy</Link>
            </div>
          </div>
          <div className={cn('mt-9 flex flex-col items-start justify-between gap-2 border-t pt-5 sm:flex-row sm:items-center', LINE)}>
            <p className="text-[12px] text-muted-foreground">&copy; {new Date().getFullYear()} {operatorLine()}. <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-foreground hover:underline">{SUPPORT_EMAIL}</a></p>
            <p className="text-[12px] text-muted-foreground">Made with care in India</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
