import { useMemo } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Briefcase, Building2, GraduationCap, Users } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { operatorLine, SUPPORT_EMAIL } from '@/config/legal'

const FACTS = [
  { value: 'Free', label: 'For job seekers' },
  { value: '5', label: 'Active requests at a time, so professionals aren’t flooded' },
  { value: 'Private', label: 'Contact details shared only after a request is accepted' },
]

export interface AudiencePageProps {
  audience: 'freshers' | 'mba-students' | 'career-switchers' | 'experienced'
}

const AUDIENCE_CONFIG = {
  freshers: {
    title: 'Employee Referrals for Freshers — Get Referred Before You Apply',
    description: 'Fresh graduates: get referred by professionals at the companies you want to join. A referral puts your application in front of a person, not a filter.',
    hero: 'Get Your First Job Through Employee Referrals',
    subhero: 'Skip the black hole of online applications. With a referral, a person at the company reads your resume.',
    benefits: [
      { icon: Building2, title: 'Skip the ATS', text: 'Your resume reaches a human, not an applicant tracking system' },
      { icon: Users, title: 'Trusted introduction', text: 'A current employee vouches for you before the interview' },
      { icon: Briefcase, title: 'Insider context', text: 'Learn what the team actually needs — not just the job description' },
    ],
    faqs: [
      { q: 'Do I need experience to get a referral?', a: 'No. Many professionals are happy to refer fresh graduates from their college or community.' },
      { q: 'How does it work?', a: 'Find a professional at your target company, and send a referral request with your resume and a short note.' },
      { q: 'Is it really free?', a: 'Yes. DirectRefer is free for candidates. There is nothing to pay for today.' },
    ],
    cta: 'Browse Referral Opportunities',
    ctaLink: '/referral-jobs',
    canonical: 'https://www.directrefer.in/for/freshers',
  },
  'mba-students': {
    title: 'Employee Referrals for MBA Students — Get Referred to Top Companies',
    description: 'MBA students: get employee referrals for consulting, product and finance roles. A referral gets your resume read by a person.',
    hero: 'Turn Your MBA Into Interviews With Employee Referrals',
    subhero: 'Your MBA opens doors — but a referral opens them faster. Get referred to consulting, product, and finance roles.',
    benefits: [
      { icon: GraduationCap, title: 'MBA-targeted roles', text: 'Find referral opportunities specifically for consulting, PM, and finance roles' },
      { icon: Building2, title: 'Top companies', text: 'Find professionals at the consulting, product and finance employers you are targeting' },
      { icon: Users, title: 'Alumni network', text: 'Connect with MBA alumni who can vouch for your skills and potential' },
    ],
    faqs: [
      { q: 'Which companies can I get referred to?', a: 'It depends on who has joined so far. Browse professionals to see which companies are represented today.' },
      { q: 'Do I need to be at a top-tier MBA?', a: 'No. We have professionals from various backgrounds who are happy to help motivated candidates.' },
      { q: 'How long does a referral take?', a: 'It depends on the professional and the company. You can follow the status of every request from your dashboard.' },
    ],
    cta: 'Find MBA Referral Opportunities',
    ctaLink: '/referral-jobs',
    canonical: 'https://www.directrefer.in/for/mba-students',
  },
  'career-switchers': {
    title: 'Employee Referrals for Career Switchers — Get Referred to Your New Role',
    description: 'Switching careers? Get referred by employees at your target company. Referrals help career switchers bypass resume screening.',
    hero: 'Switch Careers Faster With Employee Referrals',
    subhero: 'Career switchers face the hardest screening. A referral puts your application on top of the pile.',
    benefits: [
      { icon: Users, title: 'Insider perspective', text: 'Learn what skills actually matter for the role you want to switch into' },
      { icon: Building2, title: 'Bypass resume filters', text: 'Keyword filters often miss career changers. A referral gets a person to read your application' },
      { icon: Briefcase, title: 'Contextual introduction', text: 'Your professional contact explains your transferable skills better than a resume ever could' },
    ],
    faqs: [
      { q: 'Can I get referred even without direct experience?', a: 'Yes. Referrals help by highlighting transferable skills that ATS systems miss.' },
      { q: 'What roles are best for career switchers?', a: 'Product management, data analytics, and frontend development are common choices. Pick a role where you can show at least two pieces of relevant work.' },
      { q: 'How do I explain my career switch in a referral request?', a: 'Focus on transferable skills and genuine interest. Your professional contact can advocate for your potential.' },
    ],
    cta: 'Explore Referral Opportunities',
    ctaLink: '/referral-jobs',
    canonical: 'https://www.directrefer.in/for/career-switchers',
  },
  experienced: {
    title: 'Employee Referrals for Experienced Professionals — Get Referred to Senior Roles',
    description: 'Senior professionals: get referred to leadership and specialist roles. A referral gets you in front of the people who make the hiring decision.',
    hero: 'Land Senior Roles Through Employee Referrals',
    subhero: 'Many senior roles are filled through referrals. Get introduced to the people making the decision.',
    benefits: [
      { icon: Building2, title: 'Executive access', text: 'Get introduced directly to hiring managers, not HR screening' },
      { icon: Users, title: 'Industry connections', text: 'Connect with senior professionals who understand your expertise' },
      { icon: Briefcase, title: 'Contextual matching', text: 'Your professional contact advocates for your specific skills and leadership style' },
    ],
    faqs: [
      { q: 'Are there senior-level professionals?', a: 'Professionals of every seniority can join. Browse profiles to see who is available at your target companies.' },
      { q: 'How does this differ from executive search?', a: 'DirectRefer gives you direct access to current employees who can refer you internally.' },
      { q: 'Can I refer others too?', a: 'Absolutely. Senior professionals often refer peers and build their network through the platform.' },
    ],
    cta: 'Browse Senior Referral Opportunities',
    ctaLink: '/referral-jobs',
    canonical: 'https://www.directrefer.in/for/experienced',
  },
}

export default function AudiencePage({ audience }: AudiencePageProps) {
  const config = AUDIENCE_CONFIG[audience]

  const structuredData = useMemo(() => ({
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: config.title,
    description: config.description,
    url: config.canonical,
    publisher: {
      '@type': 'Organization',
      name: 'DirectRefer',
      url: 'https://www.directrefer.in',
    },
  }), [config])

  return (
    <div className="min-h-screen bg-background">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />

      {/* Header */}
      <header className="border-b border-border/50 bg-background/80 ">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <Logo />
          <div className="flex items-center gap-3">
            <Link to="/login" className="tap-target text-sm text-muted-foreground hover:text-foreground transition-colors">Sign in</Link>
            <Link to="/login?mode=signup" className="tap-target rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors">Sign up free</Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="px-4 py-16 text-center sm:py-24">
        <div className="mx-auto max-w-3xl">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{config.hero}</h1>
          <p className="mt-4 text-lg text-muted-foreground sm:text-xl">{config.subhero}</p>
          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Link to={config.ctaLink} className="tap-target inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors">
              {config.cta} <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/about" className="tap-target inline-flex items-center gap-2 rounded-lg border border-border px-6 py-3 text-sm font-medium hover:bg-accent transition-colors">
              How it works
            </Link>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-y border-border/50 bg-muted/30 px-4 py-12">
        <div className="mx-auto grid max-w-3xl gap-8 text-center sm:grid-cols-3">
          {FACTS.map((stat) => (
            <div key={stat.label}>
              <div className="text-3xl font-semibold text-primary">{stat.value}</div>
              <div className="mt-1 text-sm text-muted-foreground">{stat.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Benefits */}
      <section className="px-4 py-16">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-center text-2xl font-semibold sm:text-3xl">Why referrals work for {audience.replace('-', ' ')}</h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-3 items-stretch">
            {config.benefits.map((b) => (
              <div key={b.title} className="rounded-xl border border-border/50 bg-card p-6 ">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                  <b.icon className="h-5 w-5 text-primary" />
                </div>
                <h3 className="mt-4 font-semibold">{b.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{b.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-border/50 bg-muted/30 px-4 py-16">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-2xl font-semibold sm:text-3xl">How it works</h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-3 items-stretch">
            {[
              { step: '1', title: 'Create your profile', text: 'Sign up and complete your profile with skills, experience, and target roles.' },
              { step: '2', title: 'Find a professional', text: 'Search professionals at your target companies who are open to referrals.' },
              { step: '3', title: 'Request a referral', text: 'Send a personalized request. Your professional contact reviews and submits an internal referral.' },
            ].map((s) => (
              <div key={s.step}>
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">{s.step}</div>
                <h3 className="mt-3 font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQs */}
      <section className="px-4 py-16">
        <div className="mx-auto max-w-2xl">
          <h2 className="text-center text-2xl font-semibold sm:text-3xl">Frequently asked questions</h2>
          <div className="mt-8 space-y-4">
            {config.faqs.map((faq) => (
              <details key={faq.q} className="group rounded-xl border border-border/50 bg-card p-5 [&_summary]:cursor-pointer">
                <summary className="font-medium">{faq.q}</summary>
                <p className="mt-3 text-sm text-muted-foreground">{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-t border-border/50 bg-muted/30 px-4 py-16 text-center">
        <div className="mx-auto max-w-xl">
          <h2 className="text-2xl font-semibold sm:text-3xl">Ready to get referred?</h2>
          <p className="mt-3 text-muted-foreground">Create your profile and send your first referral request.</p>
          <Link to="/login?mode=signup" className="tap-target mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors">
            Get started — it's free <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/50 px-4 py-8 text-center text-sm text-muted-foreground">
        <p><Link to="/" className="tap-target hover:text-foreground transition-colors">DirectRefer</Link> &copy; {new Date().getFullYear()}</p>
        <p className="mt-2 text-xs">{operatorLine()}. <a href={`mailto:${SUPPORT_EMAIL}`} className="tap-target hover:text-foreground hover:underline">{SUPPORT_EMAIL}</a></p>
      </footer>
    </div>
  )
}
