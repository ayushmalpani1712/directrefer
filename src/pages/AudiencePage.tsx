import { useMemo } from 'react'
import { Link } from 'react-router'
import { Briefcase, Building2, GraduationCap, Users } from 'lucide-react'
import { PublicFrame } from '@/components/public/PublicFrame'
import { Faqs, PageIntro } from '@/components/public/parts'

const FACTS = [
  { value: 'Free', label: 'For job seekers' },
  { value: '5', label: 'Active requests at a time, so professionals aren’t flooded' },
  { value: 'Private', label: 'Contact details shared only after a request is accepted' },
]

const STEPS = [
  { title: 'Create your profile', text: 'Sign up and complete your profile with skills, experience, and target roles.' },
  { title: 'Find a professional', text: 'Search professionals at your target companies who are open to referrals.' },
  { title: 'Request a referral', text: 'Send a personalized request. Your professional contact reviews and submits an internal referral.' },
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
      { icon: Briefcase, title: 'Insider context', text: 'Learn what the team actually needs, not just the job description' },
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
    <PublicFrame>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <PageIntro title={config.hero}>
        <p>{config.subhero}</p>
        <p className="acts mt-8">
          <Link to={config.ctaLink} className="btn">{config.cta}</Link>
          <Link to="/about" className="btn btn--line">How it works</Link>
        </p>
      </PageIntro>
      <div className="in">
        <dl className="grid border-y border-v3-edge sm:grid-cols-3">
          {FACTS.map((f) => (
            <div key={f.label} className="border-t border-v3-line py-6 first:border-t-0 sm:border-l sm:border-t-0 sm:px-8 sm:py-8 sm:first:border-l-0 sm:first:pl-0">
              <dt className="text-2xl font-semibold tracking-[-0.024em]">{f.value}</dt>
              <dd className="mt-1 text-v3-mute">{f.label}</dd>
            </div>
          ))}
        </dl>
      </div>
      <section className="sec">
        <div className="in side-head">
          <h2>Why referrals work for {audience === 'mba-students' ? 'MBA students' : audience === 'experienced' ? 'experienced professionals' : audience.replace('-', ' ')}</h2>
          <ul className="rules">
            {config.benefits.map((b) => <li key={b.title}><b.icon className="icon" strokeWidth={1.75} aria-hidden /><h3>{b.title}</h3><p>{b.text}</p></li>)}
          </ul>
        </div>
      </section>
      <section className="grey">
        <div className="in">
          <h2 className="text-[clamp(1.875rem,1.4rem+1.7vw,2.75rem)] font-semibold leading-[1.08] tracking-[-0.032em]">How it works</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="border-t-2 border-v3-brand pt-5">
                <h3 className="text-xl font-semibold tracking-[-0.02em]">{i + 1}. {s.title}</h3>
                <p className="mt-2 text-v3-mute">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="sec">
        <div className="in side-head">
          <h2>Frequently asked questions</h2>
          <Faqs items={config.faqs} />
        </div>
      </section>
      <section className="end">
        <div className="in">
          <div><h2>Ready to get referred?</h2><p>Create your profile and send your first referral request.</p></div>
          <div className="acts"><Link className="btn" to="/login?mode=signup">Create a free account</Link></div>
        </div>
      </section>
    </PublicFrame>
  )
}
