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

export function noteTemplate(kind: NoteKind, ctx: NoteContext): string {
  const first = clean(ctx.referrerName).split(' ')[0] || 'there'
  const role = rolePhrase(clean(ctx.jobTitle), clean(ctx.company))
  const text = kind === 'experienced'
    ? `Hi ${first}, I am applying for ${role}. ${experienceLine(ctx)} My resume is attached. Would you be open to referring me?`
    : kind === 'fresher'
      ? `Hi ${first}, ${educationLine(ctx)} and I am applying for ${role}. My resume is attached. Would you be open to referring me?`
      : `Hi ${first}, I would like to apply for ${role}. My resume is attached. Would you be open to referring me? Thank you.`
  return text.slice(0, NOTE_MAX_LENGTH)
}

export function hasPlaceholder(note: string): boolean {
  return /\[[^\]\n]{1,40}\]/.test(note)
}
