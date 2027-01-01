import { Link } from 'react-router'
import { PublicFrame } from '@/components/public/PublicFrame'
import { PageIntro, Row, RowGroup } from '@/components/public/parts'
import { LEGAL, PRE_INCORPORATION_NOTE, SUPPORT_EMAIL } from '@/config/legal'

const link = 'tap-target font-medium text-v3-ink underline underline-offset-[3px] hover:text-v3-accent'

export default function Contact() {
  return (
    <PublicFrame>
      <PageIntro title="Contact us" className="!pb-10 sm:!pb-14">
        <p>We’d love to hear from you. Reach out for support, partnerships, feedback, or any questions.</p>
        <p className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3 text-base">
          <a className="btn" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
          <span>We read every message and reply by email on business days (Mon to Fri, IST).</span>
        </p>
      </PageIntro>
      <div className="in pb-24">
        <RowGroup title="Ways to reach us">
          <Row title="Email">For general inquiries, support, and feedback. <a className={link} href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></Row>
          <Row title="LinkedIn">Connect with our founder for partnerships and press. <a className={link} href="https://linkedin.com/in/direct-refer" target="_blank" rel="noopener noreferrer">DirectRefer on LinkedIn</a></Row>
          <Row title="In-app support">Already have an account? Use the help section inside the app for a faster response. <Link className={link} to="/help">Visit the help centre</Link></Row>
          <Row title="Location">We’re a remote-first team in India, building for professionals everywhere.</Row>
        </RowGroup>
        <RowGroup title="Common questions">
          <Row title="How do I verify my account?">Go to Settings, then Workspace, and verify your work email with a 6-digit code.</Row>
          <Row title="I found a bug or security issue">Please email us directly at <a className={link} href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> with details.</Row>
        </RowGroup>
        <RowGroup title="Privacy and grievances">
          <div className="max-w-[62ch] space-y-4 text-v3-mute">
            <p>To see, correct or delete your personal data, or to raise a complaint, email <a className={link} href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> with "Grievance" in the subject line. The <Link className={link} to="/privacy">Privacy Policy</Link> explains what we collect and your rights.</p>
            {!LEGAL.entityName && <p>{PRE_INCORPORATION_NOTE}</p>}
          </div>
        </RowGroup>
      </div>
    </PublicFrame>
  )
}
