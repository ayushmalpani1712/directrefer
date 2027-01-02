export interface RouteMeta {
  title: string
  description: string
  noindex: boolean
}

export const DEFAULT_META: RouteMeta = {
  title: 'DirectRefer',
  description: 'Ask professionals at the companies you want to join for a referral, and track every request from sent to applied.',
  noindex: false,
}

const STATIC: Record<string, { title: string; description: string }> = {
  '/': { title: 'DirectRefer: Get Referred by Verified Professionals', description: 'Find the right opportunity and request a referral from a professional at the company you want to join. Track every request instead of cold-applying.' },
  '/login': { title: 'Sign In', description: 'Sign in to your DirectRefer account. Access referrals, messaging, and analytics.' },
  '/about': { title: 'About Us', description: 'DirectRefer helps job seekers ask professionals for referrals. Read why we built it, how it works and who is behind it.' },
  '/contact': { title: 'Contact Us', description: 'Get in touch with the DirectRefer team for support, partnerships, or feedback.' },
  '/help': { title: 'Help & Support', description: 'Answers about referral requests, verification, limits, privacy and deleting your account, and how to reach DirectRefer support.' },
  '/privacy': { title: 'Privacy Policy', description: 'How DirectRefer collects, uses, stores and deletes your personal data, including ID documents, and how to use your rights.' },
  '/terms': { title: 'Terms of Service', description: 'The rules for using DirectRefer: who can join, acceptable use, how referrals work, account termination and governing law.' },
  '/cookies': { title: 'Cookie Policy', description: 'Every cookie and browser storage item DirectRefer uses, what each one is for, and how long it stays on your device.' },
  '/referral-jobs': { title: 'Referral Jobs', description: 'Open roles posted by recruiters, marked when a verified professional can refer you. Filter by role or company and request a referral.' },
  '/guides': { title: 'Referral Guides', description: 'Practical guides on asking for referrals, writing requests professionals answer, and giving referrals that help.' },
  '/for/freshers': { title: 'Referrals for Freshers', description: 'Fresh graduates: ask professionals at the companies you want to join for a referral, and track every request in one place.' },
  '/for/mba-students': { title: 'Referrals for MBA Students', description: 'MBA students: ask professionals in consulting, product and finance for referrals, and follow each request from sent to applied.' },
  '/for/career-switchers': { title: 'Referrals for Career Switchers', description: 'Switching careers? Ask people already doing the job for a referral, so a person reads your application, not just a filter.' },
  '/for/experienced': { title: 'Referrals for Experienced Professionals', description: 'Senior professionals: ask peers at your target company for a referral to leadership and specialist roles.' },
  '/people': { title: 'Find Professionals Who Can Refer You', description: 'See professionals who are open to referral requests, with their company and job title. Looking is free.' },
  '/referral': { title: 'Ask for a Referral by Company', description: 'Pick a company and role, find professionals there who are open to referrals, and send a short request.' },
}

const GUIDES: Record<string, { title: string; description: string }> = {
  'how-to-get-a-referral': { title: 'How to Get an Employee Referral', description: 'Choose the role, prepare your profile, find the right person and write a request they can answer in a minute. Includes a one-week plan.' },
  'referral-request-best-practices': { title: 'Referral Request Best Practices', description: 'What professionals look for in a referral request, with before and after examples and a checklist to use before you press send.' },
  'employee-referral-vs-job-boards': { title: 'Employee Referral vs Job Boards', description: 'What changes when someone refers you, when a job board is the better choice, and a weekly routine that uses both.' },
  'how-to-be-a-good-professional': { title: 'Giving Referrals That Help', description: 'For professionals: how to decide whom to refer, say no kindly, write a useful referral note and protect your time.' },
  'tech-job-referral-guide': { title: 'Tech Job Referral Guide', description: 'Build a company list, match the role to your evidence, choose the right person and time, and learn from your results.' },
  'referral-request-email-templates': { title: 'Referral Request Templates', description: 'Five referral request templates with filled-in examples, plus subject lines, follow-ups and thank-you messages.' },
}

export const PUBLIC_ROUTES = [
  '/', '/about', '/contact', '/help', '/privacy', '/terms', '/cookies', '/referral-jobs', '/guides',
  '/for/freshers', '/for/mba-students', '/for/career-switchers', '/for/experienced', '/referral',
  ...Object.keys(GUIDES).map((slug) => `/guides/${slug}`),
]

const NOINDEX = [
  /^\/(login|dashboard|admin|settings|app|job-seeker|professional|recruiter|auth|messages|notifications|bookmarks|activity|analytics|jobs)(\/|$)/,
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
    const known = GUIDES[guide[1]]
    return known ? { ...known, noindex: false } : { title: 'Guide not found', description: DEFAULT_META.description, noindex: true }
  }

  const ref = path.match(/^\/referral\/([^/]+)(?:\/([^/]+))?(?:\/([^/]+))?$/)
  if (ref) {
    const company = words(ref[1])
    const role = ref[2] ? words(ref[2]) : ''
    const place = ref[3] ? words(ref[3]) : ''
    const title = `Get Referred at ${company}${role ? ` for ${role}` : ''}${place ? ` in ${place}` : ''}`
    return { title, description: `Looking for a referral at ${company}${role ? ` as ${role}` : ''}? Find professionals there on DirectRefer and send a short request.`.slice(0, 160), noindex: true }
  }

  if (/^\/professionals\/[^/]+$/.test(path)) return { title: 'Professional Profile', description: 'A professional on DirectRefer. See their role, skills and whether they are open to referral requests.', noindex: true }
  if (/^\/job-seekers\/[^/]+$/.test(path)) return { title: 'Job Seeker Profile', description: 'A job seeker on DirectRefer. See their headline, skills and experience.', noindex: true }
  if (/^\/company\/[^/]+$/.test(path)) return { title: 'Company Profile', description: 'A hiring team on DirectRefer. See their open roles and how to ask for a referral.', noindex: false }

  return { ...DEFAULT_META, noindex }
}
