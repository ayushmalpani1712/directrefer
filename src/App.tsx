import { Suspense, useEffect, useState } from 'react'
import { Link, Outlet, Route, Routes, Navigate, useNavigate, useLocation } from 'react-router'
import { Logo } from '@/components/Logo'
import { ThemeRoot } from '@/components/system/ThemeRoot'
import { Toaster } from '@/components/ui/sonner'
import { AuthProvider, useAuth } from '@/context/AuthContext'
import { AppProvider, useApp } from '@/context/AppContext'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { HIDDEN, isHiddenPath } from '@/config/features'
import { HeadManager } from '@/components/HeadManager'
import { lazyOptional, lazyWithRetry } from '@/lib/lazyWithRetry'
import { useVersionCheck } from '@/lib/useVersionCheck'
import { ROLE_ROUTE, ROLE_MESSAGES_ROUTE, getRoleFromPath, type Role } from '@/data/constants'
import { SessionTimeout } from '@/components/SessionTimeout'
import { ScrollToTop } from '@/components/ScrollToTop'
import { WelcomeEmailTrigger } from '@/components/WelcomeEmailTrigger'
import { SiteTracker } from '@/components/SiteTracker'
import { ImpersonationBanner } from '@/components/ImpersonationBanner'
import { isImpersonating } from '@/lib/impersonation'

import { usePlatformFlags } from '@/hooks/usePlatformFlags'
import { MaintenanceScreen } from '@/components/system/MaintenanceScreen'
import { TermsGate } from '@/components/system/TermsGate'
import { UpdatePrompt } from '@/components/system/UpdatePrompt'
const AppShell = lazyWithRetry(() => import('@/components/layout'))
const NPSSurveyModal = lazyOptional(() => import('@/components/NPSSurveyModal').then(m => ({ default: m.NPSSurveyModal })))
const CookieConsentBanner = lazyOptional(() => import('@/components/CookieConsentBanner').then(m => ({ default: m.CookieConsentBanner })))
const InstallPrompt = lazyOptional(() => import('@/components/InstallPrompt').then(m => ({ default: m.InstallPrompt })))

const Landing = lazyWithRetry(() => import('@/pages/Landing'))
const Login = lazyWithRetry(() => import('@/pages/Login'))
const StudentDashboard = lazyWithRetry(() => import('@/pages/StudentDashboard'))
const ProfessionalDashboard = lazyWithRetry(() => import('@/pages/ProfessionalDashboard'))
const RecruiterDashboard = lazyWithRetry(() => import('@/pages/RecruiterDashboard'))
const StudentProfile = lazyWithRetry(() => import('@/pages/StudentProfile'))
const ProfessionalProfile = lazyWithRetry(() => import('@/pages/ProfessionalProfile'))
const RecruiterProfile = lazyWithRetry(() => import('@/pages/RecruiterProfile'))
const FindProfessionals = lazyWithRetry(() => import('@/pages/FindProfessionals'))
const Companies = lazyWithRetry(() => import('@/pages/Companies'))
const ProfessionalPublic = lazyWithRetry(() => import('@/pages/ProfessionalPublic'))
const RecruiterPublic = lazyWithRetry(() => import('@/pages/RecruiterPublic'))
const JobSeekerPublic = lazyWithRetry(() => import('@/pages/JobSeekerPublic'))
const RequestReferral = lazyWithRetry(() => import('@/pages/RequestReferral'))

const ReferralInbox = lazyWithRetry(() => import('@/pages/ReferralInbox'))

const RecruiterJobs = lazyWithRetry(() => import('@/pages/RecruiterJobs'))
const BrowseJobs = lazyWithRetry(() => import('@/pages/BrowseJobs'))
const TalentSearch = lazyWithRetry(() => import('@/pages/TalentSearch'))
const Messages = lazyWithRetry(() => import('@/pages/Messages'))
const Analytics = lazyWithRetry(() => import('@/pages/Analytics'))
const Settings = lazyWithRetry(() => import('@/pages/Settings'))
const Help = lazyWithRetry(() => import('@/pages/Help'))
const AdminShell = lazyWithRetry(() => import('@/pages/admin/AdminShell'))
const AdminOverview = lazyWithRetry(() => import('@/pages/admin/Overview'))
const AdminUsers = lazyWithRetry(() => import('@/pages/admin/Users'))
const AdminApprovals = lazyWithRetry(() => import('@/pages/admin/Approvals'))
const AdminModeration = lazyWithRetry(() => import('@/pages/admin/Moderation'))
const AdminSettingsPage = lazyWithRetry(() => import('@/pages/admin/Settings'))
const AdminAnalyticsPage = lazyWithRetry(() => import('@/pages/admin/Analytics'))
const AdminAuditLog = lazyWithRetry(() => import('@/pages/admin/AuditLog'))
const AdminInsights = lazyWithRetry(() => import('@/pages/admin/Insights'))
const AdminVisitors = lazyWithRetry(() => import('@/pages/admin/Visitors'))
const AdminTimeSpent = lazyWithRetry(() => import('@/pages/admin/TimeSpent'))
const AdminOutreach = lazyWithRetry(() => import('@/pages/admin/Outreach'))
const AdminReferrals = lazyWithRetry(() => import('@/pages/admin/Referrals'))
const AdminIncentives = lazyWithRetry(() => import('@/pages/admin/IncentiveAdmin'))
const NotificationsPage = lazyWithRetry(() => import('@/pages/Network').then((m) => ({ default: m.NotificationsPage })))
const BookmarksPage = lazyWithRetry(() => import('@/pages/Network').then((m) => ({ default: m.BookmarksPage })))
const ActivityPage = lazyWithRetry(() => import('@/pages/Network').then((m) => ({ default: m.ActivityPage })))
const JobDetailPage = lazyWithRetry(() => import('@/pages/JobDetail'))
const PublicJob = lazyWithRetry(() => import('@/pages/PublicJob'))
const ScreeningSubmit = lazyWithRetry(() => import('@/pages/ScreeningSubmit'))
const ScreeningResults = lazyWithRetry(() => import('@/pages/ScreeningResults'))
const RecruiterScreening = lazyWithRetry(() => import('@/pages/RecruiterScreening'))
const ScreeningAnalyticsPage = lazyWithRetry(() => import('@/pages/ScreeningAnalytics'))
const NotFound = lazyWithRetry(() => import('@/pages/NotFound'))
const Forbidden = lazyWithRetry(() => import('@/pages/Forbidden'))
const ServerError = lazyWithRetry(() => import('@/pages/ServerError'))
const AuthCallback = lazyWithRetry(() => import('@/pages/AuthCallback'))
const PrivacyPolicy = lazyWithRetry(() => import('@/pages/PrivacyPolicy'))
const TermsOfService = lazyWithRetry(() => import('@/pages/TermsOfService'))
const CookiePolicy = lazyWithRetry(() => import('@/pages/CookiePolicy'))
const About = lazyWithRetry(() => import('@/pages/About'))
const Contact = lazyWithRetry(() => import('@/pages/Contact'))
const VerifyEmail = lazyWithRetry(() => import('@/pages/VerifyEmail'))
const ForgotPassword = lazyWithRetry(() => import('@/pages/ForgotPassword'))
const ResetPassword = lazyWithRetry(() => import('@/pages/ResetPassword'))
const ReferralJobs = lazyWithRetry(() => import('@/pages/ReferralJobs'))
const Applications = lazyWithRetry(() => import('@/pages/Applications'))
const MyReferrals = lazyWithRetry(() => import('@/pages/MyReferrals'))
const JobAnalytics = lazyWithRetry(() => import('@/pages/JobAnalytics'))
const CompanyReferral = lazyWithRetry(() => import('@/pages/CompanyReferral'))
const JobAlerts = lazyWithRetry(() => import('@/pages/JobAlerts'))
const AudiencePage = lazyWithRetry(() => import('@/pages/AudiencePage').then(m => ({ default: m.default })))
const GuidesPage = lazyWithRetry(() => import('@/pages/GuidesPage'))
const AcquisitionDashboard = lazyWithRetry(() => import('@/pages/admin/AcquisitionDashboard'))
const AdminScreeningQueue = lazyWithRetry(() => import('@/pages/admin/ScreeningQueue'))
const AdminReviewerScoring = lazyWithRetry(() => import('@/pages/admin/ReviewerScoring'))

function LazyErrorBoundary({ children }: { children: React.ReactNode }) {
  return (
    <ErrorBoundary>
      <Suspense fallback={<div className="flex min-h-[60vh] items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" /></div>}>
        {children}
      </Suspense>
    </ErrorBoundary>
  )
}

function useEffectiveRole(): Role {
  const { role, viewingAs } = useApp()
  return role === 'admin' ? viewingAs : role
}

function RoleUnavailable() {
  const { logout } = useApp()
  const { signOut } = useAuth()
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-sm text-center">
        <h1 className="text-lg font-semibold text-foreground">Workspace unavailable</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {"We couldn't load your account. Check your connection and try again. If it keeps happening, sign out and sign in again."}
        </p>
        <div className="mt-4 flex justify-center gap-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <button
            type="button"
            onClick={async () => { logout(); await signOut() }}
            className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  )
}

function DashboardRedirect() {
  const { roleLoaded, roleUnknown } = useApp()
  const effectiveRole = useEffectiveRole()
  if (!roleLoaded) return null
  if (roleUnknown) return <RoleUnavailable />
  return <Navigate to={ROLE_ROUTE[effectiveRole]} replace />
}

function MessagesRedirect() {
  const { roleLoaded, roleUnknown } = useApp()
  const effectiveRole = useEffectiveRole()
  if (!roleLoaded) return null
  if (roleUnknown) return <RoleUnavailable />
  return <Navigate to={ROLE_MESSAGES_ROUTE[effectiveRole]} replace />
}

function Profile() {
  const { pathname } = useLocation()
  const urlRole = getRoleFromPath(pathname)
  if (urlRole === 'professional') return <ProfessionalProfile />
  if (urlRole === 'recruiter') return <RecruiterProfile />
  return <StudentProfile />
}

const PUBLIC_PATHS = new Set(['/', '/login', '/forgot-password', '/reset-password'])
const POST_AUTH_PATHS = new Set(['/verify-email', '/auth/callback'])

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const { authed, roleLoaded, roleUnknown } = useApp()
  const effectiveRole = useEffectiveRole()
  const { pathname } = useLocation()

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  if (user && authed) {
    if (!roleLoaded) {
      return (
        <div className="flex h-screen items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      )
    }
    if (roleUnknown) return <RoleUnavailable />
    if (pathname === '/login' || pathname === '/reset-password' || pathname === '/verify-email') return <>{children}</>
    if (PUBLIC_PATHS.has(pathname) || POST_AUTH_PATHS.has(pathname)) {
      return <Navigate to={ROLE_ROUTE[effectiveRole]} replace />
    }
  }

  return <>{children}</>
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading, emailVerified } = useAuth()
  const { authed, role, roleLoaded } = useApp()
  const flags = usePlatformFlags()
  const effectiveRole = useEffectiveRole()
  const { pathname } = useLocation()

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />
  if (!authed) {
    return null
  }
  if (!emailVerified) return <Navigate to="/verify-email" replace />
  if (flags.maintenance && roleLoaded && role !== 'admin') return <MaintenanceScreen message={flags.maintenanceMessage} />
  if (roleLoaded && isHiddenPath(pathname, effectiveRole)) return <Navigate to={ROLE_ROUTE[effectiveRole]} replace />
  return <TermsGate>{children}</TermsGate>
}

function JobRoute() {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }
  return user ? <RequireAuth><JobDetailPage /></RequireAuth> : <PublicJob />
}

function ProfileFrame() {
  const { user, loading, emailVerified } = useAuth()
  const { authed, roleLoaded, roleUnknown } = useApp()
  const flags = usePlatformFlags()
  const spinner = (
    <div className="flex min-h-screen items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  )

  if (loading || (user && authed && !roleLoaded)) return spinner
  if (user && authed && emailVerified && !roleUnknown && !flags.maintenance) {
    return <Suspense fallback={spinner}><AppShell /></Suspense>
  }
  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b border-[hsl(var(--surface-border))]">
        <div className="mx-auto flex h-14 w-full max-w-[1320px] items-center justify-between gap-4 px-4 sm:h-16 sm:px-6">
          <Logo />
          {!user && (
            <div className="flex items-center gap-4 text-sm font-medium">
              <Link to="/login" className="text-muted-foreground transition-colors hover:text-foreground">Sign in</Link>
              <Link to="/login" className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-[13px] text-primary-foreground transition-opacity hover:opacity-90">Get started</Link>
            </div>
          )}
        </div>
      </header>
      <main className="px-4 py-6 sm:px-6 sm:py-8">
        <Suspense fallback={spinner}><Outlet /></Suspense>
      </main>
    </div>
  )
}

function RequireRole({ allowed, children }: { allowed: Role[]; children: React.ReactNode }) {
  const { role, roleLoaded, roleUnknown } = useApp()
  const effectiveRole = useEffectiveRole()

  if (!roleLoaded) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }
  if (roleUnknown) return <RoleUnavailable />
  // Single-role enforcement: the guard follows users.role (via AppContext),
  // never the URL segment — opening another role's pages redirects to the
  // user's own dashboard. Admins viewing as another role are treated as that
  // role; viewingAs is UI-only and never writes users.role.
  if (role === 'admin' && effectiveRole === 'admin') {
    return <>{children}</>
  }
  if (!allowed.includes(effectiveRole)) return <Navigate to={ROLE_ROUTE[effectiveRole]} replace />
  return <>{children}</>
}

function RecoveryHandler() {
  const [handleType, setHandleType] = useState<string | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    const hash = window.location.hash
    if (hash && hash.includes('type=recovery')) {
      setHandleType('recovery')
    } else if (hash && hash.includes('type=magiclink')) {
      setHandleType('magiclink')
    }
  }, [])

  useEffect(() => {
    if (handleType === 'recovery') {
      navigate('/reset-password', { replace: true })
    } else if (handleType === 'magiclink') {
      // Magic link session is already set by Supabase JS client
      window.history.replaceState(null, '', window.location.pathname)
      // The session is already set, AppProvider will detect it and redirect
      navigate('/dashboard', { replace: true })
    }
  }, [handleType, navigate])

  return null
}

function NPSModal() {
  const { npsOpen, setNpsOpen } = useApp()
  const { user } = useAuth()
  if (HIDDEN.npsSurvey) return null
  return <Suspense fallback={null}><NPSSurveyModal open={npsOpen} onOpenChange={setNpsOpen} userId={user?.id} /></Suspense>
}

function VersionChecker() {
  useVersionCheck()
  return null
}

function ImpersonationWrapper() {
  const [impersonating, setImpersonating] = useState(isImpersonating())
  if (!impersonating) return null
  return <ImpersonationBanner onStop={() => setImpersonating(false)} />
}

export default function App() {
  return (
    <ThemeRoot>
      <>
        <AuthProvider>
          <AppProvider>
            <ErrorBoundary>
              <HeadManager />
              <VersionChecker />
              <ImpersonationWrapper />
              <Suspense fallback={null}><InstallPrompt /></Suspense>
              <RecoveryHandler />
              <LazyErrorBoundary>
              <Routes>
                {/* ── Public routes (redirect authenticated users to dashboard) ── */}
                <Route path="/" element={<PublicRoute><Landing /></PublicRoute>} />
                <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
                <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
                <Route path="/reset-password" element={<PublicRoute><ResetPassword /></PublicRoute>} />
                <Route path="/auth/callback" element={<PublicRoute><AuthCallback /></PublicRoute>} />
                <Route path="/verify-email" element={<PublicRoute><VerifyEmail /></PublicRoute>} />

                {/* ── Legal & informational pages ── */}
                <Route path="/privacy" element={<PrivacyPolicy />} />
                <Route path="/terms" element={<TermsOfService />} />
                <Route path="/cookies" element={<CookiePolicy />} />
                <Route path="/about" element={<About />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/help" element={<main className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:px-8"><Help /></main>} />
                <Route path="/referral-jobs" element={<main><ReferralJobs /></main>} />
                <Route path="/forbidden" element={<Forbidden />} />
                <Route path="/server-error" element={<ServerError />} />

                {/* ── Phase 5: Audience landing pages ── */}
                <Route path="/for/freshers" element={<AudiencePage audience="freshers" />} />
                <Route path="/for/mba-students" element={<AudiencePage audience="mba-students" />} />
                <Route path="/for/career-switchers" element={<AudiencePage audience="career-switchers" />} />
                <Route path="/for/experienced" element={<AudiencePage audience="experienced" />} />
                <Route path="/guides" element={<GuidesPage />} />
                <Route path="/guides/:topic" element={<GuidesPage />} />

                {/* ── Data Hub ── */}
                <Route path="/data-hub" element={<Navigate to="/" replace />} />
                <Route path="/success-stories" element={<Navigate to="/" replace />} />
                <Route path="/success-stories/:slug" element={<Navigate to="/" replace />} />

                {/* ── Public profile pages (accessible by anyone) ── */}
                <Route element={<ProfileFrame />}>
                  <Route path="/job-seekers/:id" element={<JobSeekerPublic />} />
                  <Route path="/professionals/:id" element={<ProfessionalPublic />} />
                  <Route path="/company/:id" element={<RecruiterPublic />} />
                </Route>

                {/* ── Public job detail page ── */}
                <Route path="/jobs/:id" element={<JobRoute />} />

                {/* ── Programmatic SEO referral pages ── */}
                <Route path="/referral" element={<CompanyReferral />} />
                <Route path="/referral/:company" element={<CompanyReferral />} />
                <Route path="/referral/:company/:role" element={<CompanyReferral />} />
                <Route path="/referral/:company/:role/:location" element={<CompanyReferral />} />

                {/* ── Public 404 catch-all ── */}
                <Route path="*" element={<NotFound standalone />} />

                {/* ── Protected routes (auth + layout) ── */}
                <Route element={<RequireAuth><Suspense fallback={<div className="flex min-h-screen items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" /></div>}><AppShell /></Suspense></RequireAuth>}>
                  <Route path="/dashboard" element={<DashboardRedirect />} />

                  {/* ── Job Seeker routes ── */}
                  <Route path="/job-seeker" element={<Navigate to="/job-seeker/dashboard" replace />} />
                  <Route path="/job-seeker/dashboard" element={<RequireRole allowed={['student', 'admin']}><StudentDashboard /></RequireRole>} />
                  <Route path="/job-seeker/profile" element={<RequireRole allowed={['student', 'admin']}><Profile /></RequireRole>} />
                  <Route path="/job-seeker/applications" element={<RequireRole allowed={['student', 'admin']}><Applications /></RequireRole>} />
                  <Route path="/job-seeker/professionals" element={<RequireRole allowed={['student', 'admin']}><FindProfessionals /></RequireRole>} />
                  <Route path="/job-seeker/companies" element={<RequireRole allowed={['student', 'admin']}><Companies /></RequireRole>} />
                  <Route path="/job-seeker/browse-jobs" element={<RequireRole allowed={['student', 'admin']}><BrowseJobs /></RequireRole>} />
                  <Route path="/job-seeker/request-referral" element={<RequireRole allowed={['student', 'admin']}><RequestReferral /></RequireRole>} />
                  <Route path="/job-seeker/request-referral/:id" element={<RequireRole allowed={['student', 'admin']}><RequestReferral /></RequireRole>} />
                  <Route path="/job-seeker/screening/:jobId" element={<RequireRole allowed={['student', 'admin']}><ScreeningSubmit /></RequireRole>} />
                  <Route path="/job-seeker/screening-results/:jobId" element={<RequireRole allowed={['student', 'admin']}><ScreeningResults /></RequireRole>} />
                  <Route path="/job-seeker/job-alerts" element={<RequireRole allowed={['student', 'admin']}><JobAlerts /></RequireRole>} />
                  <Route path="/job-seeker/referrals" element={<RequireRole allowed={['student', 'admin']}><MyReferrals /></RequireRole>} />

                  {/* ── Professional routes ── */}
                  <Route path="/professional" element={<Navigate to="/professional/dashboard" replace />} />
                  <Route path="/professional/dashboard" element={<RequireRole allowed={['professional', 'admin']}><ProfessionalDashboard /></RequireRole>} />
                  <Route path="/professional/profile" element={<RequireRole allowed={['professional', 'admin']}><Profile /></RequireRole>} />
                  <Route path="/professional/referrals" element={<RequireRole allowed={['professional', 'admin']}><ReferralInbox /></RequireRole>} />
                  <Route path="/professional/talent" element={<RequireRole allowed={['professional', 'admin']}><TalentSearch /></RequireRole>} />
                  <Route path="/professional/professionals" element={<RequireRole allowed={['professional', 'admin']}><FindProfessionals /></RequireRole>} />
                  <Route path="/professional/companies" element={<RequireRole allowed={['professional', 'admin']}><Companies /></RequireRole>} />
                  <Route path="/professional/browse-jobs" element={<RequireRole allowed={['professional', 'admin']}><BrowseJobs /></RequireRole>} />

                  {/* ── Recruiter routes ── */}
                  <Route path="/recruiter" element={<Navigate to="/recruiter/dashboard" replace />} />
                  <Route path="/recruiter/dashboard" element={<RequireRole allowed={['recruiter', 'admin']}><RecruiterDashboard /></RequireRole>} />
                  <Route path="/recruiter/profile" element={<RequireRole allowed={['recruiter', 'admin']}><Profile /></RequireRole>} />
                  <Route path="/recruiter/jobs" element={<RequireRole allowed={['recruiter', 'admin']}><RecruiterJobs /></RequireRole>} />
                  <Route path="/recruiter/talent" element={<RequireRole allowed={['recruiter', 'admin']}><TalentSearch /></RequireRole>} />
                  <Route path="/recruiter/screening" element={<RequireRole allowed={['recruiter', 'admin']}><RecruiterScreening /></RequireRole>} />
                  <Route path="/recruiter/screening/:jobId" element={<RequireRole allowed={['recruiter', 'admin']}><RecruiterScreening /></RequireRole>} />
                  <Route path="/recruiter/screening/analytics" element={<RequireRole allowed={['recruiter', 'admin']}><ScreeningAnalyticsPage /></RequireRole>} />

                  {/* ── Admin routes (modular) ── */}
                  <Route path="/admin" element={<RequireRole allowed={['admin']}><AdminShell /></RequireRole>}>
                    <Route index element={<Navigate to="overview" replace />} />
                    <Route path="overview" element={<AdminOverview />} />
                    <Route path="users" element={<AdminUsers />} />
                    <Route path="approvals" element={<AdminApprovals />} />
                    <Route path="moderation" element={<AdminModeration />} />
                    <Route path="analytics" element={<AdminAnalyticsPage />} />
                    <Route path="acquisition" element={<AcquisitionDashboard />} />
                    <Route path="settings" element={<AdminSettingsPage />} />
                    <Route path="audit-log" element={<AdminAuditLog />} />
                    <Route path="visitors" element={<AdminVisitors />} />
                    <Route path="growth" element={<AdminInsights />} />
                    <Route path="time-spent" element={<AdminTimeSpent />} />
                    <Route path="outreach" element={<AdminOutreach />} />
                    <Route path="referrals" element={<AdminReferrals />} />
                    <Route path="incentives" element={<AdminIncentives />} />
                    <Route path="screening" element={<AdminScreeningQueue />} />
                    <Route path="scoring" element={<AdminReviewerScoring />} />
                    <Route path="profile" element={<Profile />} />
                    <Route path="messages" element={<Messages />} />
                    <Route path="notifications" element={<NotificationsPage />} />
                    <Route path="activity" element={<ActivityPage />} />
                    <Route path="help" element={<Help />} />
                  </Route>

                  {/* ── Shared routes (all authenticated roles) ── */}
                  <Route path="/messages" element={<MessagesRedirect />} />
                  <Route path="/job-seeker/messages" element={<Messages />} />
                  <Route path="/professional/messages" element={<Messages />} />
                  <Route path="/recruiter/messages" element={<Messages />} />
                  <Route path="/notifications" element={<NotificationsPage />} />
                  <Route path="/job-seeker/notifications" element={<NotificationsPage />} />
                  <Route path="/professional/notifications" element={<NotificationsPage />} />
                  <Route path="/recruiter/notifications" element={<NotificationsPage />} />
                  <Route path="/bookmarks" element={<RequireRole allowed={['student']}><BookmarksPage /></RequireRole>} />
                  <Route path="/job-seeker/bookmarks" element={<RequireRole allowed={['student']}><BookmarksPage /></RequireRole>} />
                  <Route path="/activity" element={<ActivityPage />} />
                  <Route path="/job-seeker/activity" element={<ActivityPage />} />
                  <Route path="/professional/activity" element={<ActivityPage />} />
                  <Route path="/recruiter/activity" element={<ActivityPage />} />
                  <Route path="/analytics" element={<Analytics />} />
                  <Route path="/job-seeker/analytics" element={<Analytics />} />
                  <Route path="/professional/analytics" element={<Analytics />} />
                  <Route path="/recruiter/analytics" element={<RequireRole allowed={['recruiter', 'admin']}><JobAnalytics /></RequireRole>} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/job-seeker/settings" element={<Settings />} />
                  <Route path="/professional/settings" element={<Settings />} />
                  <Route path="/recruiter/settings" element={<Settings />} />
                  <Route path="/job-seeker/help" element={<Help />} />
                  <Route path="/professional/help" element={<Help />} />
                  <Route path="/recruiter/help" element={<Help />} />

                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
              </LazyErrorBoundary>
            </ErrorBoundary>
            <Toaster richColors position="bottom-right" />
            <UpdatePrompt />
            <NPSModal />
            <SessionTimeout />
            <ScrollToTop />
            <SiteTracker />
            <WelcomeEmailTrigger />
            <Suspense fallback={null}><CookieConsentBanner /></Suspense>
          </AppProvider>
        </AuthProvider>
      </>
    </ThemeRoot>
  )
}
