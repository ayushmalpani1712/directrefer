import { ProgressRing } from '@/components/ui-kit'
import { ProfileSection } from '@/components/profile/ProfileShell'
import { cn } from '@/lib/utils'
import { CheckCircle2, Circle, Eye, Lock, Download, ChevronRight } from 'lucide-react'
import { Link } from 'react-router'

export type ProfileSection = 'top' | 'about' | 'experience' | 'education' | 'skills' | 'resume'

interface ProfileSidebarProps {
  userId?: string
  publicHref?: string
  profileCompletion: number
  resumeFile?: { name: string; size: string; date: string; url?: string }
  hasExperience: boolean
  hasEducation: boolean
  headline: string
  skillsCount: number
  onGo: (section: ProfileSection) => void
}

export function profileStrengthItems(p: Pick<ProfileSidebarProps, 'headline' | 'skillsCount' | 'hasExperience' | 'hasEducation' | 'resumeFile'>) {
  return [
    { label: 'Add a headline', done: !!p.headline?.trim(), section: 'top' as const },
    { label: 'Add at least 3 skills', done: p.skillsCount >= 3, section: 'skills' as const },
    { label: 'Add experience', done: p.hasExperience, section: 'experience' as const },
    { label: 'Add education', done: p.hasEducation, section: 'education' as const },
    { label: 'Upload your resume', done: !!p.resumeFile, section: 'resume' as const },
  ]
}

function ProfileStrengthCard(props: ProfileSidebarProps) {
  const items = profileStrengthItems(props)
  const next = items.find((i) => !i.done)

  return (
    <ProfileSection title="Profile strength">
        <div className="flex items-center gap-4">
          <ProgressRing value={props.profileCompletion} size={64} />
          <p className="min-w-0 text-[13px] leading-relaxed text-muted-foreground">
            {next ? 'Professionals read this before they refer you.' : 'Everything’s filled in.'}
          </p>
        </div>

        <ul className="-mx-2 mt-4 space-y-0.5">
          {items.map((item) => (
            <li key={item.label}>
              {item.done ? (
                <div className="flex items-center gap-2.5 px-2 py-1.5 text-sm">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden />
                  <span>{item.label}</span>
                  <span className="sr-only">(done)</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => props.onGo(item.section)}
                  className="focus-ring flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm text-muted-foreground transition-colors duration-fast hover:bg-muted hover:text-foreground"
                >
                  <Circle className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span>{item.label}</span>
                  <ChevronRight className="ml-auto h-3.5 w-3.5 opacity-60" aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
    </ProfileSection>
  )
}

function QuickLinksCard({ publicHref }: { publicHref?: string }) {
  const links = [
    ...(publicHref ? [{ icon: Eye, label: 'See your public profile', href: publicHref }] : []),
    { icon: Lock, label: 'Privacy settings', href: '/job-seeker/settings?tab=privacy' },
    { icon: Download, label: 'Download your data', href: '/job-seeker/settings?tab=privacy' },
  ]
  return (
    <ProfileSection title="Quick links">
      <div className="-mx-3 space-y-0.5">
        {links.map(({ icon: Icon, label, href }) => (
          <Link
            key={label}
            to={href}
            className={cn('focus-ring flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors duration-fast hover:bg-muted hover:text-foreground')}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden />
            <span>{label}</span>
            <ChevronRight className="ml-auto h-3.5 w-3.5 opacity-50" aria-hidden />
          </Link>
        ))}
      </div>
    </ProfileSection>
  )
}

export function ProfileSidebar(props: ProfileSidebarProps) {
  return (
    <>
      <ProfileStrengthCard {...props} />
      <QuickLinksCard publicHref={props.publicHref} />
    </>
  )
}
