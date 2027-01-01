import type { ReferralRequest } from '@/data/constants'
import { Chip } from '@/components/ui-kit'
import { candidateStrip, isFresher, studyLine } from '@/lib/fresher'

export function RequestDetails({ r, mine = false }: { r: ReferralRequest; mine?: boolean }) {
  const c = mine ? undefined : r.candidate
  const fresher = isFresher(c)
  const about = fresher && c
    ? [studyLine(c), c.targetRole && `Wants: ${c.targetRole}`].filter(Boolean).join('. ')
    : [c?.headline, c?.location].filter(Boolean).join(', ')
  const strip = mine ? [] : candidateStrip(c, !!r.studentResumeUrl)
  const skills = c?.skills?.slice(0, fresher ? 3 : 8) ?? []
  return (
    <dl className="mt-4 grid gap-4 border-t border-v3-line pt-4">
      {r.note && (
        <div>
          <dt className="t-meta">{mine ? 'Your note' : 'Their note'}</dt>
          <dd className="t-body mt-1 whitespace-pre-line break-words">{r.note}</dd>
        </div>
      )}
      {(r.jobUrl || r.jobRef) && (
        <div>
          <dt className="t-meta">The job</dt>
          <dd className="t-body mt-1 break-all">
            {r.jobUrl && <a href={r.jobUrl} target="_blank" rel="noopener noreferrer nofollow" className="link">{r.jobUrl}</a>}
            {r.jobRef && <span className="block">Job ID {r.jobRef}</span>}
          </dd>
        </div>
      )}
      {r.jobDescription && (
        <div>
          <dt className="t-meta">Job description</dt>
          <dd className="t-sub mt-1 max-h-48 overflow-y-auto whitespace-pre-line break-words">{r.jobDescription}</dd>
        </div>
      )}
      {(about || skills.length > 0) && (
        <div data-candidate={fresher ? 'fresher' : 'experienced'}>
          <dt className="t-meta">About them</dt>
          <dd className="t-body mt-1">{about}</dd>
          {skills.length > 0 && <dd className="mt-2 flex flex-wrap gap-1.5">{skills.map((s) => <Chip key={s}>{s}</Chip>)}</dd>}
        </div>
      )}
      {fresher && (c?.projects?.length ?? 0) > 0 && (
        <div>
          <dt className="t-meta">Top projects</dt>
          <dd className="t-body mt-1">{c!.projects!.join(', ')}</dd>
        </div>
      )}
      {strip.length > 0 && <p className="t-meta border-t border-v3-line pt-3" data-trust-strip>{strip.join(', ')}</p>}
    </dl>
  )
}
