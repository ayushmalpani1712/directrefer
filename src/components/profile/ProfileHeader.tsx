import { Button, IconButton } from '@/components/ds'
import { useState, type ReactNode } from 'react'
import { ShareSheet } from '@/components/ShareSheet'
import { MapPin, Share2, Download, CheckCircle2, X } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { GAvatar } from '@/components/ui-kit'
import { TrustBadge } from '@/components/TrustBadge'
import { WritingAssist } from '@/components/WritingAssist'
import { EditField, ProfileEditor, ProfileHero, SaveNote, editInputClass } from '@/components/profile/ProfileShell'
import type { SaveState } from '@/hooks/useToggleSave'
import type { StudentProfile } from '@/context/AppContext'

interface ProfileHeaderProps {
  student: StudentProfile
  userId?: string
  editing: boolean
  editName: string
  editHeadline: string
  editLocation: string
  editLinkedin: string
  editGithub: string
  setEditName: (v: string) => void
  setEditHeadline: (v: string) => void
  setEditLocation: (v: string) => void
  setEditLinkedin: (v: string) => void
  setEditGithub: (v: string) => void
  handleSaveProfile: () => void
  saving?: boolean
  handleCancelEdit: () => void
  openToWork: boolean
  onToggleOpenToWork: (v: boolean) => void
  openToWorkState?: SaveState
  resumeFile?: StudentProfile['resumeFile']
  onResumeDownload: () => void
  importAction?: ReactNode
}

export function publicProfileLink(origin: string, userId: string): string {
  return `${origin}/job-seekers/${userId}`
}

export function ProfileHeader({
  student: s,
  userId,
  editing,
  editName, editHeadline, editLocation, editLinkedin, editGithub,
  setEditName, setEditHeadline, setEditLocation, setEditLinkedin, setEditGithub,
  handleSaveProfile, handleCancelEdit, saving = false,
  openToWork, onToggleOpenToWork, openToWorkState = 'idle',
  onResumeDownload,
  importAction,
}: ProfileHeaderProps) {

  const [sharing, setSharing] = useState(false)

  return (
    <div className="space-y-5">
      {sharing && userId && (
        <ShareSheet open onOpenChange={setSharing} kind="profile" path={`/job-seekers/${userId}`} title="Share your profile" label="Your profile" text={`${s.name} on DirectRefer`} notice="Anyone with this link can see your name, headline, city, skills, work history, education and projects without signing in. Your contact details, links and resume stay private." />
      )}
      <ProfileHero
        id="profile-header"
        avatar={<GAvatar name={s.name} userId={userId} className="size-16 text-lg sm:size-[72px] sm:text-xl" />}
        title={<span className="inline-flex max-w-full flex-wrap items-center gap-x-2.5 gap-y-1"><span className="break-words">{s.name}</span>{s.verified && <TrustBadge tier="verified" />}</span>}
        subtitle={s.headline ? <span className="break-words">{s.headline}</span> : undefined}
        meta={s.location ? (
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.location)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-w-0 items-center gap-1.5 transition-colors hover:text-foreground"
          >
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden /> <span className="break-words">{s.location}</span>
          </a>
        ) : undefined}
        actions={!editing ? <>
          <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-[hsl(var(--surface-border))] px-3 text-xs font-medium" title={openToWork ? 'Professionals and recruiters can find you.' : 'Hidden. Nobody can find you in search.'}>
            <Switch checked={openToWork} disabled={openToWorkState === 'saving'} onCheckedChange={onToggleOpenToWork} aria-label="Open to work" />
            <span className={openToWork ? 'text-success' : 'text-muted-foreground'}>Open to work</span>
            {openToWorkState !== 'idle' && <SaveNote state={openToWorkState} className="min-w-0" />}
          </label>
          <IconButton label="Share profile" variant="ghost" size="sm" className="h-9 w-9 rounded-full p-0 text-muted-foreground" onClick={() => setSharing(true)}>
            <Share2 className="h-4 w-4" />
          </IconButton>
          <IconButton label="Download resume" variant="ghost" size="sm" className="h-9 w-9 rounded-full p-0 text-muted-foreground" onClick={onResumeDownload}>
            <Download className="h-4 w-4" />
          </IconButton>
          {importAction}
        </> : undefined}
      />

      {editing && (
        <ProfileEditor>
          <div className="grid gap-3 sm:grid-cols-2">
            <EditField label="Full name"><input className={editInputClass} placeholder="Your full name" value={editName} onChange={(e) => setEditName(e.target.value)} /></EditField>
            <EditField label="Location"><input className={editInputClass} placeholder="e.g. Pune, India" value={editLocation} onChange={(e) => setEditLocation(e.target.value)} /></EditField>
            <div className="sm:col-span-2">
              <EditField label="Headline"><input className={editInputClass} placeholder="e.g. Software Engineer | React & Node.js" value={editHeadline} onChange={(e) => setEditHeadline(e.target.value)} /></EditField>
              <div className="mt-1 flex justify-end"><WritingAssist value={editHeadline} onApply={setEditHeadline} maxLength={120} /></div>
            </div>
            <EditField label="LinkedIn"><input className={editInputClass} placeholder="e.g. linkedin.com/in/yourname" value={editLinkedin} onChange={(e) => setEditLinkedin(e.target.value)} /></EditField>
            <EditField label="GitHub"><input className={editInputClass} placeholder="e.g. github.com/yourname" value={editGithub} onChange={(e) => setEditGithub(e.target.value)} /></EditField>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={handleCancelEdit}><X className="mr-1.5 h-3.5 w-3.5" /> Cancel</Button>
            <Button size="sm" loading={saving} onClick={handleSaveProfile}><CheckCircle2 className="mr-1.5 h-3.5 w-3.5" /> Save</Button>
          </div>
        </ProfileEditor>
      )}
    </div>
  )
}
