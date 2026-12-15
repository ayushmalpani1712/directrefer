import { useEffect, useLayoutEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { useApp } from '@/context/AppContext'
import { supabase } from '@/lib/supabase'
import { routeMeta } from '@/lib/seo'
import { markRoute } from '@/lib/routeAttr'

const APP_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/job-seeker/profile': 'My Profile',
  '/job-seeker/professionals': 'Find Professionals',
  '/job-seeker/companies': 'Companies',
  '/professional/companies': 'Companies',
  '/job-seeker/applications': 'My Referrals',
  '/job-seeker/job-alerts': 'Job Alerts',
  '/professional/referrals': 'Referral Requests',
  '/job-seeker/messages': 'Messages',
  '/professional/messages': 'Messages',
  '/recruiter/messages': 'Messages',
  '/admin/messages': 'Messages',
  '/analytics': 'Analytics',
  '/admin': 'Admin Panel',
  '/settings': 'Settings',
  '/verify-email': 'Verify Email',
  '/forgot-password': 'Forgot Password',
}

const SITE_NAME = 'Direct Refer'
const OG_IMAGE = 'https://www.directrefer.in/og-image.png'
const BASE_URL = 'https://www.directrefer.in'

export function HeadManager() {
  const { pathname } = useLocation()
  const { visibleProfessionals = [] } = useApp()
  const [companyMeta, setCompanyMeta] = useState<{ title: string; description: string } | null>(null)
  const [personMeta, setPersonMeta] = useState<{ title: string; description: string } | null>(null)

  useLayoutEffect(() => {
    markRoute(pathname)
  }, [pathname])

  useEffect(() => {
    const m = pathname.match(/^\/professionals\/([^/]+)$/)
    if (!m) { setPersonMeta(null); return }
    let alive = true
    const param = decodeURIComponent(m[1])
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    const q = supabase.from('public_profiles').select('full_name')
    void (UUID_RE.test(param) ? q.eq('id', param) : q.eq('slug', param)).maybeSingle().then(({ data }) => {
      if (!alive || !data?.full_name) return
      setPersonMeta({ title: `${data.full_name} — Professional`, description: `${data.full_name} is a professional on Direct Refer. See their role, skills and whether they are open to referral requests.`.slice(0, 160) })
    })
    return () => { alive = false }
  }, [pathname])

  // Fetch company data for /company/:id routes
  useEffect(() => {
    const companyMatch = pathname.match(/^\/company\/(.+)$/)
    if (!companyMatch) {
      setCompanyMeta(null)
      return
    }

    const companyId = companyMatch[1]
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    const resolvedId = UUID_RE.test(companyId) ? companyId : null
    const fetchCompany = async () => {
      try {
        let userId = resolvedId
        if (!userId) {
          const { data: slugUser } = await supabase.from('public_profiles').select('id').eq('slug', companyId).maybeSingle()
          userId = slugUser?.id
        }
        if (!userId) return
        const { data: profile } = await supabase
          .from('profiles_recruiter')
          .select('company_name, company_description, hiring_department, company_size')
          .eq('user_id', userId)
          .maybeSingle()

        if (profile) {
          const name = profile.company_name || 'Company'
          const dept = profile.hiring_department || 'Technology'
          const desc = profile.company_description
            ? profile.company_description.slice(0, 160)
            : `View ${name}'s open positions, benefits, and referral opportunities on Direct Refer.`
          setCompanyMeta({
            title: `${name} — ${dept} | Careers & Referrals`,
            description: desc,
          })
        }
      } catch {
        setCompanyMeta(null)
      }
    }
    fetchCompany()
  }, [pathname])

  const dynamicMeta = (() => {
    const proMatch = pathname.match(/^\/professionals\/(.+)$/)
    if (proMatch) {
      const param = proMatch[1]
      const pro = visibleProfessionals.find((p) => p.id === param || p.slug === param)
      if (pro) return { title: `${pro.name} — ${pro.designation} at ${pro.company}`, description: `${pro.name} is a ${pro.designation} at ${pro.company} on Direct Refer. See their skills and whether they are open to referral requests.`.slice(0, 160) }
      if (personMeta) return personMeta
    }
    const companyMatch = pathname.match(/^\/company\/(.+)$/)
    if (companyMatch && companyMeta) return companyMeta
    return null
  })()

  const base = routeMeta(pathname)
  const appTitle = APP_TITLES[pathname]
  const meta = dynamicMeta || (appTitle ? { title: appTitle, description: base.description } : base)
  const fullTitle = pathname === '/' ? meta.title : `${meta.title} | ${SITE_NAME}`
  const robotsValue = base.noindex ? 'noindex, nofollow' : 'index, follow'

  useEffect(() => {
    document.title = fullTitle

    const setMeta = (name: string, content: string) => {
      let el = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null
      if (!el) {
        el = document.createElement('meta')
        el.setAttribute('name', name)
        document.head.appendChild(el)
      }
      el.setAttribute('content', content)
    }

    const setProperty = (prop: string, content: string) => {
      let el = document.querySelector(`meta[property="${prop}"]`) as HTMLMetaElement | null
      if (!el) {
        el = document.createElement('meta')
        el.setAttribute('property', prop)
        document.head.appendChild(el)
      }
      el.setAttribute('content', content)
    }

    setMeta('description', meta.description)
    setMeta('robots', robotsValue)
    setMeta('theme-color', '#0A0A0F')

    setProperty('og:title', fullTitle)
    setProperty('og:description', meta.description)
    setProperty('og:type', 'website')
    setProperty('og:url', `${BASE_URL}${pathname}`)
    setProperty('og:image', OG_IMAGE)
    setProperty('og:site_name', SITE_NAME)

    setMeta('twitter:card', 'summary_large_image')
    setMeta('twitter:title', fullTitle)
    setMeta('twitter:description', meta.description)
    setMeta('twitter:image', OG_IMAGE)

    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null
    if (!canonical) {
      canonical = document.createElement('link')
      canonical.setAttribute('rel', 'canonical')
      document.head.appendChild(canonical)
    }
    canonical.setAttribute('href', `${BASE_URL}${pathname}`)
  }, [pathname, fullTitle, meta.description, robotsValue])

  return null
}
