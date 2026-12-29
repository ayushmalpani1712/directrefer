import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router'
import { LEGAL_UPDATED, longDate, SUPPORT_EMAIL } from '@/config/legal'
import { COOKIE_SUMMARY, STORAGE_ITEMS } from '@/data/storage'

const LAST_UPDATED = longDate(LEGAL_UPDATED)

export default function CookiePolicy() {
  return (
    <div className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-8">
        <Link to="/" className="tap-target inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-4 w-4" /> Back to home
        </Link>

        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">Cookie Policy</h1>
          <p className="text-sm text-muted-foreground">Last updated: {LAST_UPDATED}</p>
        </div>

        <div className="prose prose-neutral dark:prose-invert max-w-none space-y-6 text-sm leading-relaxed text-muted-foreground">
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">1. What Are Cookies</h2>
            <p>
              Cookies are small text files placed on your device when you visit a website. They help the site function properly and provide usage information.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">2. How We Use Cookies</h2>
            <p>{COOKIE_SUMMARY}</p>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>Workspace cookie:</strong> Set when you sign in. It is needed to open the right workspace.</li>
              <li><strong>Sidebar cookie:</strong> Optional. It is set only after you accept on the cookie banner.</li>
            </ul>
            <p>Section 6 lists every item by name.</p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">3. Cookies We Do NOT Use</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Advertising or marketing cookies</li>
              <li>Third-party analytics tracking cookies</li>
              <li>Social media tracking cookies</li>
              <li>Cross-site tracking cookies</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">4. Third-Party Services</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>Google:</strong> If you open the sign-in page, Google's sign-in button may set its own cookies.</li>
              <li><strong>Supabase:</strong> Provides our database and sign-in. Your session is kept in browser storage, not in a cookie.</li>
              <li><strong>Vercel:</strong> Hosts the website. We do not use its analytics.</li>
            </ul>
            <p>We do not control cookies set by Google. Refer to Google's privacy policy for details.</p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">5. Managing Cookies</h2>
            <p>
              On your first visit, a cookie consent banner will appear at the bottom of the page. You can accept or reject preference cookies. Your choice is stored locally in your browser and respected on future visits.
            </p>
            <p>
              You can also control cookies through your browser settings. If you block cookies and browser storage, you will not be able to stay signed in.
            </p>
            <p>
              Most browsers allow you to:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>View and delete cookies</li>
              <li>Block third-party cookies</li>
              <li>Block all cookies (may break site functionality)</li>
              <li>Set cookie preferences per site</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">6. Full List of Cookies and Browser Storage</h2>
            <p>Browser storage stays on your device. The exceptions are your sign-in session, which goes to our database with each request, and the campaign details, which we may save once.</p>
            <ul className="list-disc pl-5 space-y-2">
              {STORAGE_ITEMS.map((item) => (
                <li key={item.name}>
                  <code className="break-words text-foreground">{item.name}</code> ({item.type.toLowerCase()}). {item.purpose} Kept: {item.duration.charAt(0).toLowerCase() + item.duration.slice(1)}.
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">7. Changes to This Policy</h2>
            <p>
              We may update this Cookie Policy from time to time. Changes will be posted on this page with an updated revision date.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">8. Contact</h2>
            <p>
              Questions about our cookie usage? Contact us at <a href={`mailto:${SUPPORT_EMAIL}`} className="tap-target text-primary hover:underline">{SUPPORT_EMAIL}</a>.
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}
