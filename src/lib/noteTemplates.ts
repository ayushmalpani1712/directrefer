export type NoteKind = 'short' | 'experienced' | 'fresher'

export const NOTE_KINDS: { key: NoteKind; label: string }[] = [
  { key: 'short', label: 'Short' },
  { key: 'experienced', label: 'Experienced' },
  { key: 'fresher', label: 'Fresher' },
]

export const NOTE_MAX_LENGTH = 600
export const NOTE_MIN_LENGTH = 40

export interface NoteContext {
  referrerName: string
  company?: string
  jobTitle?: string
  lastTitle?: string
  lastOrg?: string
  headline?: string
  degree?: string
  school?: string
  skills?: string[]
}

const clean = (v?: string) => (v ?? '').replace(/[[\]]/g, '').replace(/\s+/g, ' ').trim()

function rolePhrase(jobTitle: string, company: string): string {
  if (jobTitle && company) return `the ${jobTitle} role at ${company}`
  if (jobTitle) return `the ${jobTitle} role`
  if (company) return `a role at ${company}`
  return 'a role at your company'
}

function experienceLine(ctx: NoteContext): string {
  const title = clean(ctx.lastTitle)
  const org = clean(ctx.lastOrg)
  const headline = clean(ctx.headline)
  if (title && org) return `I most recently worked as ${title} at ${org}.`
  if (title) return `I most recently worked as ${title}.`
  if (headline) return `A little about me: ${headline.replace(/\.$/, '')}.`
  return 'I have experience that fits this role.'
}

function educationLine(ctx: NoteContext): string {
  const degree = clean(ctx.degree)
  const school = clean(ctx.school)
  if (degree && school) return `I studied ${degree} at ${school}`
  if (school) return `I studied at ${school}`
  if (degree) return `I studied ${degree}`
  return 'I am at the start of my career'
}

function skillList(ctx: NoteContext): string {
  const skills = (ctx.skills ?? []).map(clean).filter((s) => s && s.length <= 30).slice(0, 3)
  if (skills.length === 0) return ''
  if (skills.length === 1) return skills[0]
  return `${skills.slice(0, -1).join(', ')} and ${skills[skills.length - 1]}`
}

export function noteTemplate(kind: NoteKind, ctx: NoteContext): string {
  const first = clean(ctx.referrerName).split(' ')[0] || 'there'
  const role = rolePhrase(clean(ctx.jobTitle), clean(ctx.company))
  const skills = skillList(ctx)
  const place = clean(ctx.company) || 'your company'
  const text = kind === 'experienced'
    ? `Hi ${first}, I hope you are doing well. I am applying for ${role} and would be grateful for a referral. ${experienceLine(ctx)}${skills ? ` My main ${skills.includes(' and ') ? 'skills are' : 'skill is'} ${skills}.` : ''} I believe my background is a good match for this role, and my resume is attached with the details. If you need anything more from me, I will send it right away. Would you be open to referring me? Thank you for your time.`
    : kind === 'fresher'
      ? `Hi ${first}, I hope you are doing well. ${educationLine(ctx)} and I am applying for ${role}.${skills ? ` I have worked with ${skills} in my studies and projects.` : ''} I am keen to learn and would like to start my career at ${place}. My resume is attached with my projects and details. Would you be open to referring me? Thank you for your time.`
      : `Hi ${first}, I hope you are doing well. I would like to apply for ${role} and I am looking for a referral. My resume is attached, so you can see my background quickly. Would you be open to referring me? Thank you for your time.`
  return text.slice(0, NOTE_MAX_LENGTH)
}

export function hasPlaceholder(note: string): boolean {
  return /\[[^\]\n]{1,40}\]/.test(note)
}
