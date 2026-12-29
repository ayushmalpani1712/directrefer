import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router'
import { LEGAL, longDate, operatorLine, PRE_INCORPORATION_NOTE, PRIVACY_UPDATED, SUPPORT_EMAIL } from '@/config/legal'
import { COOKIE_SUMMARY } from '@/data/storage'

const LAST_UPDATED = longDate(PRIVACY_UPDATED)

export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-8">
        <Link to="/" className="tap-target inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-4 w-4" /> Back to home
        </Link>

        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">Privacy Policy</h1>
          <p className="text-sm text-muted-foreground">Effective from December 2026. Last updated: {LAST_UPDATED}</p>
        </div>

        <div className="prose prose-neutral dark:prose-invert max-w-none space-y-6 text-sm leading-relaxed text-muted-foreground">
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">1. Introduction</h2>
            <p>
              DirectRefer ("we," "our," or "us") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our referral platform at directrefer.in (the "Service").
            </p>
            {!LEGAL.entityName && <p>{PRE_INCORPORATION_NOTE}</p>}
            <p>
              In short: we collect what you give us to run your account (sign-in details, your profile, and your referral requests and messages). The site is hosted on Vercel and the data is stored with Supabase. We do not sell your data. You can ask to see, correct or delete it at any time, as explained in section 7.
            </p>
            <p>
              By using the Service, you agree to the collection and use of information in accordance with this policy. If you do not agree, please discontinue use of the Service.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">2. Information We Collect</h2>
            <h3 className="text-base font-medium text-foreground">2.1 Information You Provide</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>Account Information:</strong> Name, email address, password, mobile number, and professional role (job seeker or professional).</li>
              <li><strong>Profile Data:</strong> Work history, skills, education, resume, bio, company name, job title, location, and professional links (LinkedIn, GitHub, portfolio).</li>
              <li><strong>Referral Data:</strong> Referral requests, messages, job postings, and application materials shared through the platform.</li>
              <li><strong>Verification Data:</strong> The domain of your work email and a one-way hash of the address, kept after you enter the code we send. We do not keep the address itself. If you ask for a profile review, the LinkedIn link on your profile and any note you add.</li>
              <li><strong>Communications:</strong> Messages sent through the platform, support inquiries, and feedback.</li>
            </ul>

            <h3 className="text-base font-medium text-foreground">2.2 Information Collected Automatically</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>Usage Data:</strong> Pages visited, features used, actions taken, timestamps, and referral pipeline interactions.</li>
              <li><strong>Device Data:</strong> Browser type, operating system, device type, and screen resolution.</li>
              <li><strong>Log Data:</strong> IP address, access times, and referring URLs.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">3. How We Use Your Information</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>To provide, maintain, and improve the referral platform.</li>
              <li>To facilitate connections between job seekers and professionals.</li>
              <li>To process referral requests and track pipeline progress.</li>
              <li>To verify professional identities and maintain platform trust.</li>
              <li>To send transactional notifications (referral updates, messages, system alerts).</li>
              <li>To detect and prevent fraud, abuse, and security incidents.</li>
              <li>To comply with legal obligations.</li>
            </ul>
            <p>
              We process personal data under India's Digital Personal Data Protection Act, 2023 (DPDP Act). We rely on the consent you give when you create an account, fill in your profile or upload a file, and on the legitimate uses that the Act allows, such as meeting a legal duty. You can withdraw your consent at any time by removing the information or deleting your account. Withdrawal does not affect what was done before it.
            </p>
            <p>
              <strong>Work verification.</strong> Verifying is optional. We do not ask for ID cards, payslips or other documents. A work email verification lasts 6 months, after which the badge is removed until you verify again.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">4. How We Share Your Information</h2>
            <p>We do not sell your personal information. We may share information with:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>Other Users:</strong> Your name, professional profile, and company are visible to other users as part of the referral workflow.</li>
              <li><strong>Service Providers:</strong> Third-party vendors who assist in hosting, analytics, and platform operations (e.g., Vercel, Supabase).</li>
              <li><strong>Legal Requirements:</strong> When required by law, subpoena, or government request.</li>
              <li><strong>Business Transfers:</strong> In connection with a merger, acquisition, or sale of assets.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">5. Data Retention</h2>
            <p>
              We retain your information for as long as your account is active or as needed to provide the Service. You may delete your account at any time from Settings. Upon deletion, we will remove your personal data within 30 days, except where retention is required by law.
            </p>
            <p>
              Verification records are kept until you delete your account. You can ask us to delete them sooner by writing to {SUPPORT_EMAIL}.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">6. Data Security</h2>
            <p>
              We implement industry-standard security measures including encryption in transit (TLS) and at rest, row-level security policies, and regular security audits. However, no method of transmission over the Internet is 100% secure, and we cannot guarantee absolute security.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">7. Your Rights</h2>
            <p>Under the DPDP Act, and other laws that may apply to you, you have the right to:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Access, correct, or delete your personal data.</li>
              <li>Export your data in a portable format.</li>
              <li>Opt out of non-essential data processing.</li>
              <li>Withdraw consent at any time.</li>
              <li>Have a complaint about your personal data answered by us, and then take it to the Data Protection Board of India.</li>
              <li>Name another person to use your rights if you die or cannot act for yourself.</li>
            </ul>
            <p><strong>How to make a request.</strong></p>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>Correct:</strong> edit your details on your profile page or in Settings.</li>
              <li><strong>Delete:</strong> delete your account from Settings. This removes your personal data as described in section 5.</li>
              <li><strong>Access, or anything you cannot do yourself:</strong> email <a href={`mailto:${SUPPORT_EMAIL}`} className="tap-target text-primary hover:underline">{SUPPORT_EMAIL}</a> from the address on your account and tell us what you need. We may ask you to confirm that the account is yours before we act.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">8. Cookies</h2>
            <p>
              {COOKIE_SUMMARY} See our <Link to="/cookies" className="tap-target text-primary hover:underline">Cookie Policy</Link> for details.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">9. Children's Privacy</h2>
            <p>
              The Service is only for people aged 18 or over. We do not knowingly collect personal data from anyone under 18. If you believe that a person under 18 has an account, write to us and we will delete it.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">10. Changes to This Policy</h2>
            <p>
              We may update this policy from time to time. Material changes will be communicated via email or in-app notification. Continued use of the Service after changes constitutes acceptance of the updated policy.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">11. Grievances and Contact</h2>
            <p>
              For questions or complaints about your personal data, contact us at the address below and put "Grievance" in the subject line.
            </p>
            <p>
              {LEGAL.grievanceOfficer && (
                <>
                  <strong>Grievance Officer:</strong> {LEGAL.grievanceOfficer.name}, <a href={`mailto:${LEGAL.grievanceOfficer.email}`} className="tap-target text-primary hover:underline">{LEGAL.grievanceOfficer.email}</a>. Replies within {LEGAL.grievanceOfficer.responseTime}.<br />
                </>
              )}
              <strong>{operatorLine()}</strong><br />
              Email: <a href={`mailto:${SUPPORT_EMAIL}`} className="tap-target text-primary hover:underline">{SUPPORT_EMAIL}</a><br />
              Website: <a href="https://www.directrefer.in" className="tap-target text-primary hover:underline">www.directrefer.in</a>
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}
