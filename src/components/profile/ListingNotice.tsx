import { Link } from 'react-router'
import { EyeOff } from 'lucide-react'
import { HIDE_INCOMPLETE_PROFESSIONALS, isListed } from '@/lib/listing'

export function ListingNotice({ company, designation, ready, linkToProfile = false }: { company: string; designation: string; ready: boolean; linkToProfile?: boolean }) {
  if (!ready || isListed({ company, designation })) return null
  return (
    <div role="status" className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning/5 px-4 py-3">
      <EyeOff className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
      <p className="min-w-0 text-sm leading-relaxed">
        <span className="font-medium">{HIDE_INCOMPLETE_PROFESSIONALS ? 'People cannot find you yet.' : 'People cannot tell where you work.'}</span>{' '}
        <span className="text-muted-foreground">
          {HIDE_INCOMPLETE_PROFESSIONALS ? 'Your profile shows in Get a referral once it has your company and job title.' : 'Add your company and job title so they know who they are asking.'}
          {linkToProfile ? ' ' : ' Use Edit profile or Import from resume above.'}
        </span>
        {linkToProfile && <Link to="/app/profile?section=work" className="tap-target font-medium text-primary hover:underline">Add them on your profile</Link>}
      </p>
    </div>
  )
}
