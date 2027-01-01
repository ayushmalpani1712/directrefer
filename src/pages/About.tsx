import { Link } from 'react-router'
import { PublicFrame } from '@/components/public/PublicFrame'
import { Row, RowGroup, PageIntro } from '@/components/public/parts'

const VALUES = [
  ['Trust and verification', 'Professionals can verify their employer with a code sent to their work email. The verified badge appears only after they do.'],
  ['Fair access', 'We believe everyone deserves a fair shot at great opportunities, regardless of their existing network.'],
  ['Speed and transparency', 'Follow your referral at every stage. No more wondering what happened to your application.'],
  ['Privacy first', 'Contact details are only shared when both parties agree. You control who reaches you and how.'],
]

const STEPS = [
  ['Create your profile', 'Sign up once. The same account lets you ask for a referral and give one. Build your profile with skills, experience, and preferences.'],
  ['Find or get found', 'Job seekers search for professionals at the companies they want to join. Professionals can also discover open-to-work candidates.'],
  ['Request and manage referrals', 'Send referral requests, follow each stage, and message each other, all in one place.'],
]

export default function About() {
  return (
    <PublicFrame>
      <PageIntro title="Getting referred should be as easy as sending a message.">
        DirectRefer connects job seekers with professionals who can refer them at the companies they want to join, making the hiring process fairer, faster, and more transparent.
      </PageIntro>
      <div className="in pb-24">
        <RowGroup title="Our mission">
          <p className="max-w-[60ch] text-lg leading-relaxed text-v3-ink-2">The best jobs are often filled through referrals, but most candidates don’t have the network to get one. We’re building the bridge between talent and opportunity, so your skills matter more than who you know.</p>
        </RowGroup>
        <RowGroup title="What we stand for">
          {VALUES.map(([title, text]) => <Row key={title} title={title}>{text}</Row>)}
        </RowGroup>
        <RowGroup title="How it works">
          <ol>{STEPS.map(([title, text], i) => <Row key={title} as="li" title={`${i + 1}. ${title}`}>{text}</Row>)}</ol>
        </RowGroup>
        <RowGroup title="Built by">
          <div className="flex items-center gap-4">
            <span className="flex size-12 items-center justify-center rounded-full bg-v3-raised font-semibold text-v3-ink-2" aria-hidden>AM</span>
            <div>
              <p className="font-semibold text-v3-ink">Ayush Malpani</p>
              <p className="text-v3-mute">Founder and developer. Find us on <a className="tap-target font-medium text-v3-ink underline underline-offset-[3px]" href="https://linkedin.com/in/direct-refer" target="_blank" rel="noopener noreferrer">LinkedIn</a>.</p>
            </div>
          </div>
        </RowGroup>
      </div>
      <section className="end !mt-0">
        <div className="in">
          <div>
            <h2>Get in touch</h2>
            <p>Have questions, feedback, or want to partner with us?</p>
          </div>
          <div className="acts">
            <a className="btn" href="mailto:support@directrefer.in">support@directrefer.in</a>
            <Link className="btn btn--line" to="/app/professionals">Find professionals</Link>
          </div>
        </div>
      </section>
    </PublicFrame>
  )
}
