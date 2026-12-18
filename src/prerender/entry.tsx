import { renderToString } from 'react-dom/server'
import { Route, Routes, StaticRouter } from 'react-router'
import Landing from '@/pages/Landing'
import About from '@/pages/About'
import Contact from '@/pages/Contact'
import Help from '@/pages/Help'
import PrivacyPolicy from '@/pages/PrivacyPolicy'
import TermsOfService from '@/pages/TermsOfService'
import CookiePolicy from '@/pages/CookiePolicy'
import ReferralJobs from '@/pages/ReferralJobs'
import GuidesPage from '@/pages/GuidesPage'
import AudiencePage from '@/pages/AudiencePage'
import CompanyReferral from '@/pages/CompanyReferral'
import NotFound from '@/pages/NotFound'
import type { InitialData } from '@/lib/initialData'

class NeverVisible {
  observe() {}
  unobserve() {}
  disconnect() {}
}

export function render(path: string, data?: InitialData): string {
  const scope = globalThis as unknown as { IntersectionObserver?: unknown }
  scope.IntersectionObserver = scope.IntersectionObserver ?? NeverVisible
  globalThis.__PRERENDER_DATA__ = data ?? {}
  try {
    return renderToString(
      <StaticRouter location={path}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/help" element={<main className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:px-8"><Help /></main>} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<TermsOfService />} />
          <Route path="/cookies" element={<CookiePolicy />} />
          <Route path="/referral-jobs" element={<main><ReferralJobs /></main>} />
          <Route path="/guides" element={<GuidesPage />} />
          <Route path="/guides/:topic" element={<GuidesPage />} />
          <Route path="/for/freshers" element={<AudiencePage audience="freshers" />} />
          <Route path="/for/mba-students" element={<AudiencePage audience="mba-students" />} />
          <Route path="/for/career-switchers" element={<AudiencePage audience="career-switchers" />} />
          <Route path="/for/experienced" element={<AudiencePage audience="experienced" />} />
          <Route path="/referral" element={<CompanyReferral />} />
          <Route path="/referral/:company" element={<CompanyReferral />} />
          <Route path="*" element={<NotFound standalone />} />
        </Routes>
      </StaticRouter>,
    )
  } finally {
    globalThis.__PRERENDER_DATA__ = undefined
  }
}
