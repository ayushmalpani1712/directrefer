import { Chip } from '@/components/ui-kit'
import type { ReferralRequest } from '@/data/constants'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 py-2.5 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-sm">{children}</dd>
    </div>
  )
}

export default function CandidateCard({ request }: { request: ReferralRequest }) {
  const c = request.candidate
  const experience = c?.experience ?? []
  const skills = c?.skills ?? []
  const hasBasics = c && (!!c.headline || !!c.noticePeriod || !!c.whyFit || skills.length > 0 || experience.length > 0)

  if (!c || !hasBasics) {
    return (
      <div className="rounded-2xl border border-[hsl(var(--surface-border))] p-4 text-[13px] text-muted-foreground">
        <p className="font-medium text-foreground">This candidate has not filled in their profile yet.</p>
        <p className="mt-1">Their note and resume, if attached, are the best signal.</p>
      </div>
    )
  }

  return (
    <section aria-label="About the candidate" className="rounded-2xl border border-[hsl(var(--surface-border))] px-4 py-2">
      <dl className="divide-y divide-[hsl(var(--surface-border))]">
        <Row label="Target role">{c.headline || request.role}</Row>

        {experience.length > 0 && (
          <Row label="Experience">
            <ul className="space-y-1.5">
              {experience.slice(0, 2).map((e) => (
                <li key={`${e.title}-${e.org}`}>
                  <span className="font-medium">{e.title}</span>
                  <span className="block text-[13px] text-muted-foreground">{e.org}</span>
                </li>
              ))}
            </ul>
          </Row>
        )}

        {skills.length > 0 && (
          <Row label="Skills">
            <span className="flex flex-wrap gap-1.5">
              {skills.slice(0, 8).map((s) => <Chip key={s}>{s}</Chip>)}
              {skills.length > 8 && <Chip>+{skills.length - 8} more</Chip>}
            </span>
          </Row>
        )}

        {c.education && c.education.length > 0 && (
          <Row label="Education">{c.education[0].degree} · {c.education[0].school}</Row>
        )}

        {c.college && <Row label="College">{c.college}</Row>}
        {c.workPreference && <Row label="Work preference">{c.workPreference}</Row>}
        {c.noticePeriod && <Row label="Notice period">{c.noticePeriod}</Row>}

        <Row label="Resume">
          {request.studentResumeUrl
            ? <span className="text-success">Attached. Open it with the Resume button.</span>
            : <span className="text-muted-foreground">Not uploaded</span>}
        </Row>

        {c.whyFit && <Row label="Why they fit">{c.whyFit}</Row>}
      </dl>
      <p className="border-t border-[hsl(var(--surface-border))] py-2.5 text-xs text-muted-foreground">
        Contact details stay private until you accept.
      </p>
    </section>
  )
}
