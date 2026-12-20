import { Link } from 'react-router'
import { EyeOff } from 'lucide-react'
import { isListed } from '@/lib/listing'

export function ListingNotice({ company, designation, ready, linkToProfile = false }: { company: string; designation: string; ready: boolean; linkToProfile?: boolean }) {
  if (!ready || isListed({ company, designation })) return null
  return (
    <div role="status" className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning/5 px-4 py-3">
      <EyeOff className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
      <p className="min-w-0 text-sm leading-relaxed">
        <span className="font-medium">Job seekers cannot find you yet.</span>{' '}
        <span className="text-muted-foreground">
          Your profile shows in Find professionals once it has your company and job title.
          {linkToProfile ? ' ' : ' Use Edit profile or Import from resume above.'}
        </span>
        {linkToProfile && <Link to="/professional/profile" className="font-medium text-primary hover:underline">Add them on your profile</Link>}
      </p>
    </div>
  )
}
