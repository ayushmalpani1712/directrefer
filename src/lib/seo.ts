export interface RouteMeta {
  title: string
  description: string
  noindex: boolean
}

export const DEFAULT_META: RouteMeta = {
  title: 'Direct Refer',
  description: 'Ask professionals at the companies you want to join for a referral, and track every request from sent to applied.',
  noindex: false,
}

const STATIC: Record<string, { title: string; description: string }> = {
  '/': { title: 'Direct Refer — Get Referred by Verified Professionals', description: 'Find the right opportunity and request a referral from a professional at the company you want to join. Track your referral pipeline instead of cold-applying.' },
  '/login': { title: 'Sign In', description: 'Sign in to your Direct Refer account. Access referrals, messaging, and analytics.' },
  '/about': { title: 'About Us', description: 'Learn about Direct Refer — our mission to make job referrals accessible, fair, and transparent for everyone.' },
  '/contact': { title: 'Contact Us', description: 'Get in touch with the Direct Refer team for support, partnerships, or feedback.' },
  '/help': { title: 'Help & Support', description: 'Answers, guides, and support for using Direct Refer.' },
  '/privacy': { title: 'Privacy Policy', description: 'How Direct Refer collects, uses, and protects your personal information. Read our privacy practices.' },
  '/terms': { title: 'Terms of Service', description: 'The rules and guidelines governing your use of the Direct Refer platform.' },
  '/cookies': { title: 'Cookie Policy', description: 'How Direct Refer uses cookies to provide and improve our service.' },
  '/referral-jobs': { title: 'Referral Jobs', description: 'Browse open roles where a verified professional can refer you. Filter by company, role and location, then request a referral instead of cold-applying.' },
  '/guides': { title: 'Referral Guides', description: 'Practical guides on asking for referrals, writing requests professionals answer, and giving referrals that help.' },
  '/data-hub': { title: 'Referral Data Hub (Sample Data)', description: 'An illustrative view of referral activity by company, role and location. Figures on this page are sample data, not live statistics.' },
  '/for/freshers': { title: 'Referrals for Freshers', description: 'Fresh graduates: ask professionals at the companies you want to join for a referral, and track every request in one place.' },
  '/for/mba-students': { title: 'Referrals for MBA Students', description: 'MBA students: ask professionals in consulting, product and finance for referrals, and follow each request from sent to applied.' },
  '/for/career-switchers': { title: 'Referrals for Career Switchers', description: 'Switching careers? Ask people already doing the job for a referral, so a person reads your application, not just a filter.' },
  '/for/experienced': { title: 'Referrals for Experienced Professionals', description: 'Senior professionals: ask peers at your target company for a referral to leadership and specialist roles.' },
  '/referral': { title: 'Ask for a Referral by Company', description: 'Pick a company and role, find professionals there who are open to referrals, and send a short request.' },
}

const GUIDES: Record<string, string> = {
  'how-to-get-a-referral': 'How to Get an Employee Referral',
  'referral-request-best-practices': 'Referral Request Best Practices',
  'employee-referral-vs-job-boards': 'Employee Referral vs Job Boards',
  'how-to-be-a-good-professional': 'Giving Referrals That Help',
  'tech-job-referral-guide-2024': 'Tech Job Referral Guide',
  'referral-request-email-templates': 'Referral Request Templates',
}

export const PUBLIC_ROUTES = [
  '/', '/about', '/contact', '/help', '/privacy', '/terms', '/cookies', '/referral-jobs', '/guides', '/data-hub',
  '/for/freshers', '/for/mba-students', '/for/career-switchers', '/for/experienced', '/referral',
  ...Object.keys(GUIDES).map((slug) => `/guides/${slug}`),
]

const NOINDEX = [
  /^\/(dashboard|admin|settings|job-seeker|professional|recruiter|auth|messages|notifications|analytics|jobs)(\/|$)/,
  /^\/(forgot-password|reset-password|verify-email|forbidden|server-error)(\/|$)/,
]

function words(slug: string): string {
  return decodeURIComponent(slug).replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).trim()
}

export function routeMeta(pathname: string): RouteMeta {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  const noindex = NOINDEX.some((re) => re.test(path))
  const fixed = STATIC[path]
  if (fixed) return { ...fixed, noindex }

  const guide = path.match(/^\/guides\/([^/]+)$/)
  if (guide) {
    const name = GUIDES[guide[1]] ?? words(guide[1])
    return { title: name, description: `${name}: a practical DirectRefer guide to asking for, writing and giving employee referrals.`, noindex: false }
  }

  const ref = path.match(/^\/referral\/([^/]+)(?:\/([^/]+))?(?:\/([^/]+))?$/)
  if (ref) {
    const company = words(ref[1])
    const role = ref[2] ? words(ref[2]) : ''
    const place = ref[3] ? words(ref[3]) : ''
    const title = `${company} Referral${role ? ` for ${role}` : ''}${place ? ` in ${place}` : ''}`
    return { title, description: `Looking for a referral at ${company}${role ? ` as ${role}` : ''}? Find professionals there on DirectRefer and send a short request.`.slice(0, 160), noindex: false }
  }

  if (/^\/professionals\/[^/]+$/.test(path)) return { title: 'Professional Profile', description: 'A professional on DirectRefer. See their role, skills and whether they are open to referral requests.', noindex: false }
  if (/^\/job-seekers\/[^/]+$/.test(path)) return { title: 'Job Seeker Profile', description: 'A job seeker on DirectRefer. See their headline, skills and experience.', noindex: true }
  if (/^\/company\/[^/]+$/.test(path)) return { title: 'Company Profile', description: 'A hiring team on DirectRefer. See their open roles and how to ask for a referral.', noindex: false }

  return { ...DEFAULT_META, noindex }
}
