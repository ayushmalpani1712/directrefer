import type { Faq } from '../data/faqs'
import type { Guide } from '../data/guides/types'
import { GUIDE_AUTHOR } from '../data/guides/types'
import type { CompanyData } from '../data/referral-seo'
import type { PublicJobRow } from './companyReferral'

const BASE_URL = 'https://www.directrefer.in'
const ORG = { '@id': `${BASE_URL}/#organization` }

export function faqPage(faqs: Faq[]): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  }
}

export function article(guide: Guide): object {
  const url = `${BASE_URL}/guides/${guide.slug}`
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: guide.title,
    description: guide.description,
    datePublished: guide.published,
    dateModified: guide.updated,
    author: { '@type': 'Person', name: GUIDE_AUTHOR.name, url: GUIDE_AUTHOR.url },
    publisher: ORG,
    image: `${BASE_URL}/og-image.png`,
    mainEntityOfPage: url,
    url,
  }
}

export function companyPage(company: CompanyData, title: string, description: string): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: title,
    description,
    url: `${BASE_URL}/referral/${company.slug}`,
    publisher: ORG,
    breadcrumb: {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${BASE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Referrals', item: `${BASE_URL}/referral` },
        { '@type': 'ListItem', position: 3, name: company.name },
      ],
    },
  }
}

export function jobPostings(jobs: PublicJobRow[]): object[] {
  return jobs
    .filter((j) => j.title && j.department && j.description && j.posted_at && j.location)
    .map((j) => ({
      '@context': 'https://schema.org',
      '@type': 'JobPosting',
      title: j.title,
      description: j.description,
      datePosted: (j.posted_at as string).slice(0, 10),
      hiringOrganization: { '@type': 'Organization', name: j.department },
      jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: j.location, addressCountry: 'IN' } },
      url: `${BASE_URL}/referral-jobs`,
    }))
}
