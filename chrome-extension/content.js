let SUPABASE_URL = 'YOUR_SUPABASE_URL';
let SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';
const SITE_URL = 'https://www.directrefer.in';

try {
  if (typeof CONFIG !== 'undefined') {
    SUPABASE_URL = CONFIG.SUPABASE_URL || SUPABASE_URL;
    SUPABASE_ANON_KEY = CONFIG.SUPABASE_ANON_KEY || SUPABASE_ANON_KEY;
  }
} catch (e) {}

const COMPANY_SYNONYMS = {
  'google': 'Google India',
  'alphabet': 'Google India',
  'microsoft': 'Microsoft India',
  'amazon': 'Amazon India',
  'aws': 'Amazon India',
  'flipkart': 'Flipkart',
  'infosys': 'Infosys',
  'tcs': 'TCS',
  'tata consultancy': 'TCS',
  'wipro': 'Wipro',
  'hcl': 'HCL Technologies',
  'hcltech': 'HCL Technologies',
  'tech mahindra': 'Tech Mahindra',
  'mahindra': 'Tech Mahindra',
  'ibm': 'IBM India',
  'accenture': 'Accenture India',
  'cognizant': 'Cognizant',
  'capgemini': 'Capgemini India',
  'oracle': 'Oracle India',
  'samsung': 'Samsung India',
  'adobe': 'Adobe India',
  'salesforce': 'Salesforce India',
  'atlassian': 'Atlassian India',
  'uber': 'Uber India',
  'olympus': 'Olympus',
  'razorpay': 'Razorpay',
  'paytm': 'Paytm',
  'phonepe': 'PhonePe',
  'swiggy': 'Swiggy',
  'zomato': 'Zomato',
  'byju': "BYJU'S",
  'byjus': "BYJU'S",
  'freshworks': 'Freshworks',
  'freshdesk': 'Freshworks',
  'zoho': 'Zoho',
  'dell': 'Dell India',
  'hp': 'HP India',
  'cisco': 'Cisco India',
  'intel': 'Intel India',
  'nvidia': 'NVIDIA India',
  'qualcomm': 'Qualcomm India',
  'vmware': 'VMware India',
  'sap': 'SAP India',
  'nike': 'Nike India',
  'goldman': 'Goldman Sachs India',
  'jpmorgan': 'JPMorgan Chase India',
  'morgan stanley': 'Morgan Stanley India',
  'visa': 'Visa India',
  'mastercard': 'Mastercard India',
  'paypal': 'PayPal India',
  'linkedin': 'LinkedIn India',
  'meta': 'Meta India',
  'facebook': 'Meta India',
  'apple': 'Apple India',
}

let currentCompany = null
let sidebarEl = null

function detectPlatform() {
  const host = window.location.hostname
  if (host.includes('linkedin.com')) return 'linkedin'
  if (host.includes('naukri.com')) return 'naukri'
  return null
}

function detectCompanyLinkedIn() {
  const selectors = [
    '.job-details-jobs-unified-top-card__company-name a',
    '.job-details-jobs-unified-top-card__company-name',
    '.artdeco-entity-lockup__subtitle a',
    '.artdeco-entity-lockup__subtitle',
    '[data-test="job-details-company-name"]',
    '.jobs-unified-top-card__company-name a',
    '.jobs-unified-top-card__company-name',
    '.job-details__company-details a',
    '.job-details__company-details',
    'section.artdeco-card .t-14.t-bold',
  ]

  for (const sel of selectors) {
    const el = document.querySelector(sel)
    if (el) {
      const text = el.textContent?.trim()
      if (text && text.length > 1 && text.length < 100) return text
    }
  }

  const scripts = document.querySelectorAll('script[type="application/ld+json"]')
  for (const s of scripts) {
    try {
      const json = JSON.parse(s.textContent)
      if (json.hiringOrganization?.name) return json.hiringOrganization.name
      if (json.Organization?.name) return json.Organization.name
    } catch { /* malformed JSON-LD — skip */ }
  }

  const title = document.title
  const match = title.match(/(?:at|@)\s+(.+?)(?:\s+in|\s+[-|]|$)/i)
  if (match) return match[1].trim()

  return null
}

function detectCompanyNaukri() {
  const selectors = [
    '.company-name',
    '.jd-header .company',
    'a[title][class*="company"]',
    '.job-details .company-name',
    '.jd-emp-details .company-name',
    '[data-test="company-name"]',
    '.styles_jd-header__companyName__GTEMT',
    'h2 a[title]',
    '.jobHeader .company',
  ]

  for (const sel of selectors) {
    const el = document.querySelector(sel)
    if (el) {
      const text = el.textContent?.trim() || el.getAttribute('title')
      if (text && text.length > 1 && text.length < 100) return text
    }
  }

  const scripts = document.querySelectorAll('script[type="application/ld+json"]')
  for (const s of scripts) {
    try {
      const json = JSON.parse(s.textContent)
      if (json.hiringOrganization?.name) return json.hiringOrganization.name
    } catch { /* malformed JSON-LD — skip */ }
  }

  return null
}

function normalizeCompany(rawName) {
  if (!rawName) return null
  let name = rawName.trim()
  const lower = name.toLowerCase()

  for (const [key, canonical] of Object.entries(COMPANY_SYNONYMS)) {
    if (lower.includes(key)) return canonical
  }

  if (lower.endsWith(' india')) name = name.slice(0, -6).trim()

  return name || null
}

function searchTerm(company) {
  return company.replace(/\s+india$/i, '').replace(/[^A-Za-z0-9 &.'-]/g, '').trim()
}

async function fetchReferrers(companyName) {
  const term = searchTerm(companyName)
  if (!term) return null
  try {
    const query = new URLSearchParams({
      select: 'user_id',
      company_name: `ilike.*${term}*`,
      open_for_referrals: 'eq.true',
      show_on_find: 'eq.true',
    })
    const res = await fetch(`${SUPABASE_URL}/rest/v1/profiles_professional?${query}`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
    })
    if (!res.ok) return null
    const data = await res.json()
    return { company: companyName, count: Array.isArray(data) ? data.length : 0 }
  } catch {
    return null
  }
}

function removeSidebar() {
  if (sidebarEl) {
    sidebarEl.remove()
    sidebarEl = null
  }
}

function el(tag, className, text) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

function icon(paths, size) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  for (const [k, v] of Object.entries({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) {
    svg.setAttribute(k, String(v))
  }
  for (const d of paths) {
    const path = document.createElementNS(ns, 'path')
    path.setAttribute('d', d)
    svg.appendChild(path)
  }
  return svg
}

function link(href, className, label) {
  const a = el('a', className, label)
  a.href = href
  a.target = '_blank'
  a.rel = 'noopener noreferrer'
  return a
}

function createSidebar(data) {
  removeSidebar()

  const slug = data.company.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  const hasReferrers = data.count > 0

  sidebarEl = el('aside')
  sidebarEl.id = 'directrefer-sidebar'
  sidebarEl.setAttribute('aria-label', 'DirectRefer')

  const header = el('div', 'dr-header')
  const logo = el('div', 'dr-logo')
  logo.append(icon(['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M22 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75', 'M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0'], 18), el('span', '', 'DirectRefer'))
  const close = el('button', 'dr-close')
  close.type = 'button'
  close.setAttribute('aria-label', 'Hide DirectRefer on job pages')
  close.append(icon(['M18 6 6 18', 'm6 6 12 12'], 14))
  close.addEventListener('click', () => {
    removeSidebar()
    chrome.storage?.local?.set({ dr_hidden: true })
  })
  header.append(logo, close)

  const body = el('div', 'dr-body')
  body.append(el('div', 'dr-company', data.company))

  if (hasReferrers && slug) {
    const stat = el('div', 'dr-stat')
    stat.append(el('span', 'dr-count', String(data.count)), ' ', el('span', 'dr-label', data.count === 1 ? 'professional open to referrals' : 'professionals open to referrals'))
    const cta = link(`${SITE_URL}/referral/${slug}`, 'dr-btn dr-btn-primary', 'Request a referral ')
    cta.append(icon(['M7 17 17 7', 'M7 7h10v10'], 14))
    body.append(stat, cta)
  } else {
    const empty = el('div', 'dr-empty')
    empty.append(el('span', '', `No one at ${data.company} is taking referral requests on DirectRefer yet.`), el('span', 'dr-empty-sub', 'Work there? Join and help others get in.'))
    body.append(empty, link(`${SITE_URL}/login`, 'dr-btn dr-btn-secondary', 'Join DirectRefer'))
  }

  sidebarEl.append(header, body)
  document.body.appendChild(sidebarEl)
}

let debounceTimer = null

function onPageChange() {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(async () => {
    const platform = detectPlatform()
    if (!platform) return

    const hidden = await new Promise((resolve) => {
      chrome.storage?.local?.get('dr_hidden', (result) => {
        resolve(result?.dr_hidden || false)
      })
    })
    if (hidden) return

    const rawCompany = platform === 'linkedin'
      ? detectCompanyLinkedIn()
      : detectCompanyNaukri()

    const company = normalizeCompany(rawCompany)

    if (!company || company === currentCompany) return
    currentCompany = company

    const data = await fetchReferrers(company)
    if (data) createSidebar(data)
  }, 1500)
}

const observer = new MutationObserver(onPageChange)
observer.observe(document.body, { childList: true, subtree: true })

onPageChange()

window.addEventListener('popstate', () => {
  currentCompany = null
  removeSidebar()
  onPageChange()
})

const origPushState = history.pushState
history.pushState = function () {
  origPushState.apply(this, arguments)
  currentCompany = null
  removeSidebar()
  onPageChange()
}
