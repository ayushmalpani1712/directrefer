import { cleanJobTitle } from '@/lib/identityLabels'

export interface NoteDraftInput {
  name: string
  professionalName?: string
  company?: string
  role?: string
  headline?: string
  skills?: string[]
  experience?: { title: string; org: string }[]
  education?: { school: string; degree: string }[]
  whyFit?: string
  noticePeriod?: string
  preferredRoles?: string[]
}

const tidy = (v: string | undefined) => (v ?? '').replace(/\s+/g, ' ').trim()
const first = (v: string | undefined) => tidy(v).split(' ')[0] ?? ''
const sentence = (v: string) => (/[.!?]$/.test(v) ? v : `${v}.`)

function listWords(items: string[]): string {
  if (items.length <= 1) return items[0] ?? ''
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

export function draftReferralNote(input: NoteDraftInput): string {
  const name = tidy(input.name)
  const pro = first(input.professionalName)
  const company = tidy(input.company)
  const role = tidy(input.role) || tidy(input.preferredRoles?.[0])
  const headline = cleanJobTitle(input.headline)
  const job = (input.experience ?? []).find((e) => tidy(e.title) || tidy(e.org))
  const school = (input.education ?? []).find((e) => tidy(e.school) || tidy(e.degree))
  const skills = (input.skills ?? []).map(tidy).filter(Boolean).slice(0, 3)

  const target = role && company ? `the ${role} role at ${company}` : role ? `the ${role} role` : company ? `a role at ${company}` : 'a role on your team'
  const lines: string[] = []

  lines.push(`Hi${pro ? ` ${pro}` : ''}, I’m ${name || 'a candidate on DirectRefer'}${headline ? `, ${headline}` : ''}. I’d like to ask for your referral for ${target}.`)

  if (job) {
    const title = tidy(job.title)
    const org = tidy(job.org)
    lines.push(title && org ? `Most recently I worked as ${title} at ${org}.` : title ? `Most recently I worked as ${title}.` : `Most recently I worked at ${org}.`)
  } else if (school) {
    const degree = tidy(school.degree)
    const place = tidy(school.school)
    lines.push(degree && place ? `I studied ${degree} at ${place}.` : degree ? `I studied ${degree}.` : `I studied at ${place}.`)
  }

  const fit = tidy(input.whyFit)
  if (fit) lines.push(sentence(`Why I fit: ${fit}`))
  else if (skills.length > 0) lines.push(skills.length === 1 ? `My strongest skill for this role is ${skills[0]}.` : `My strongest skills for this role are ${listWords(skills)}.`)

  const notice = tidy(input.noticePeriod)
  lines.push(`My resume is attached${notice ? ` and my notice period is ${notice.toLowerCase()}` : ''}. Thank you for taking a look.`)

  return lines.slice(0, 4).join('\n')
}
