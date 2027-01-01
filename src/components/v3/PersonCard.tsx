import type { ReactNode } from 'react'
import type { Professional } from '@/data/constants'
import { type CandidateFacts, isFresher, studyLine } from '@/lib/fresher'
import { skillFit } from '@/lib/honesty'
import { activeLabel } from '@/lib/lastActive'
import { canTakeRequest, slotsLeft } from '@/lib/professionalRules'
import { replyFact } from '@/pages/v3/feedText'
import { Avatar, CompanyName, Tick } from './parts'

export interface DeckCandidate {
  id: string
  slug?: string
  name: string
  role: string
  skills: string[]
  location: string
  exp: number
  source?: string
  profileRole?: string
  headline?: string
  facts?: CandidateFacts
}

export function referrerStrip(p: Professional): string[] {
  const out: string[] = []
  const fact = p.openForReferrals ? replyFact(p) : ''
  if (fact) out.push(fact.charAt(0).toUpperCase() + fact.slice(1))
  if (!p.openForReferrals) out.push('Paused')
  else out.push(canTakeRequest(p) ? `${slotsLeft(p)} of ${p.maxPerMonth} slots left` : 'Full this month')
  if (p.openToFreshers) out.push('Open to freshers')
  return out
}

export function candidateTrust(c: DeckCandidate, hasResume: boolean): string[] {
  const out: string[] = []
  if (hasResume) out.push('Resume ready')
  if (c.facts?.hasCertificate && isFresher(c.facts)) out.push('Has a certificate')
  if (c.facts?.githubUrl) out.push('GitHub')
  if (c.facts?.portfolioUrl) out.push('Portfolio')
  return out
}

export function candidateLine(c: DeckCandidate): string {
  if (isFresher(c.facts)) return studyLine(c.facts!)
  const role = c.role === 'Open to opportunities' ? '' : c.role
  return [role, c.exp ? `${c.exp} ${c.exp === 1 ? 'yr' : 'yrs'} experience` : ''].filter(Boolean).join(', ')
}

function Shell({ name, line, place, children, strip }: { name: string; line: ReactNode; place?: string; children: ReactNode; strip: ReactNode }) {
  return (
    <div className="flex min-h-[19rem] flex-col p-6" data-person-card>
      <div className="flex items-start gap-3">
        <Avatar name={name} className="size-14 text-base" />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold leading-tight tracking-[-0.02em] break-words">{name}</h2>
          <p className="t-sub break-words">{line}</p>
          {place && <p className="t-meta mt-0.5">{place}</p>}
        </div>
      </div>
      <div className="mt-5 grid flex-1 content-start gap-3">{children}</div>
      <p className="t-meta mt-5 border-t border-v3-line pt-3 empty:hidden" data-trust-strip>{strip}</p>
    </div>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="t-meta">{label}</p>
      <p className="t-body mt-0.5 break-words">{children}</p>
    </div>
  )
}

export function ReferrerCard({ p }: { p: Professional }) {
  const strip = referrerStrip(p)
  const active = p.openForReferrals ? activeLabel(p.lastActiveDays) : ''
  return (
    <Shell
      name={p.name}
      line={<>{p.designation}{p.designation && p.company ? ' at ' : ''}{p.company && <CompanyName name={p.company} logoUrl={p.companyLogoUrl} />}</>}
      place={[p.location, active].filter(Boolean).join('. ')}
      strip={<>{p.verified && <><Tick /><span className="text-v3-ink">Work email checked</span>{strip.length > 0 ? '. ' : ''}</>}{strip.join(', ')}</>}
    >
      {p.skills.length > 0 && <Fact label="Knows">{p.skills.slice(0, 3).join(', ')}</Fact>}
      {p.bio && <Fact label="About"><span className="line-clamp-3">{p.bio}</span></Fact>}
      {p.referralPolicy && <Fact label="How they refer"><span className="line-clamp-2">{p.referralPolicy}</span></Fact>}
    </Shell>
  )
}

export function CandidateCard({ c, mySkills, hasResume }: { c: DeckCandidate; mySkills: string[]; hasResume: boolean }) {
  const fresher = isFresher(c.facts)
  const fit = skillFit(c.skills, mySkills)
  const strip = candidateTrust(c, hasResume)
  const wants = c.role && c.role !== 'Open to opportunities' ? c.role : ''
  return (
    <Shell name={c.name} line={candidateLine(c) || 'Open to opportunities'} place={c.location} strip={strip.join(', ')}>
      {fresher && wants && <Fact label="Wants">{wants}</Fact>}
      {!fresher && c.headline && c.headline !== c.role && <Fact label="About"><span className="line-clamp-2">{c.headline}</span></Fact>}
      {c.skills.length > 0 && <Fact label="Top skills">{c.skills.slice(0, 3).join(', ')}{fit ? <span className="text-v3-mute" data-skill-fit>, {fit}</span> : null}</Fact>}
      {fresher && (c.facts?.projects?.length ?? 0) > 0 && <Fact label="Top projects">{c.facts!.projects!.join(', ')}</Fact>}
    </Shell>
  )
}
