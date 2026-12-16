import { useState, type ReactNode } from 'react'
import { MapPin, Pencil, Palette, Share2, Download, CheckCircle2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { GAvatar } from '@/components/ui-kit'
import { TrustBadge } from '@/components/TrustBadge'
import { BannerColorModal } from '@/components/BannerColorModal'
import { WritingAssist } from '@/components/WritingAssist'
import { EditField, editInputClass } from '@/components/profile/ProfileShell'
import { getBannerStyle } from '@/lib/utils'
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
  handleCancelEdit: () => void
  startEditing: () => void
  openToWork: boolean
  onToggleOpenToWork: (v: boolean) => void
  bannerTheme: string | null
  onBannerThemeChange: (g: string | null) => void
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
  handleSaveProfile, handleCancelEdit, startEditing,
  openToWork, onToggleOpenToWork,
  bannerTheme, onBannerThemeChange,
  onResumeDownload,
  importAction,
}: ProfileHeaderProps) {
  const [bannerModalOpen, setBannerModalOpen] = useState(false)
  const bs = getBannerStyle(userId, bannerTheme)

  const share = async () => {
    if (!userId) return
    try {
      await navigator.clipboard.writeText(publicProfileLink(window.location.origin, userId))
      toast.success('Public profile link copied')
    } catch {
      toast.error('Could not copy the link')
    }
  }

  return (
    <section className="surface w-full overflow-hidden">
      <div className="relative h-16 sm:h-20" style={bs.style}>
        <div className="absolute inset-0 bg-grid opacity-10" aria-hidden />
        <button
          type="button"
          onClick={() => setBannerModalOpen(true)}
          className="absolute right-3 top-3 z-10 flex items-center gap-1.5 rounded-full bg-black/40 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-black/60"
        >
          <Palette className="h-3.5 w-3.5" /> Edit banner
        </button>
      </div>
      <BannerColorModal open={bannerModalOpen} onOpenChange={setBannerModalOpen} value={bannerTheme} onChange={(g) => { onBannerThemeChange(g) }} />

      <div className="px-5 pb-5 sm:px-6 sm:pb-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:gap-4">
            <div className="relative z-10 -mt-10 shrink-0 sm:-mt-12">
              <GAvatar name={s.name} color={s.gradient} className="h-20 w-20 border-4 border-card text-xl sm:h-24 sm:w-24 sm:text-2xl" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <h1 className="break-words font-display text-xl font-semibold tracking-tight sm:text-2xl">{s.name}</h1>
                {s.verified && <TrustBadge tier="verified" />}
              </div>
              {s.headline && <p className="mt-0.5 break-words text-sm text-muted-foreground">{s.headline}</p>}
              {s.location && (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.location)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1.5 inline-flex min-w-0 items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
                >
                  <MapPin className="h-3.5 w-3.5 shrink-0" /> <span className="break-words">{s.location}</span>
                </a>
              )}
            </div>
          </div>

          {!editing && (
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 md:shrink-0 md:justify-end">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-border px-2.5 py-1.5 text-xs font-medium">
                <Switch checked={openToWork} onCheckedChange={onToggleOpenToWork} aria-label="Open to work" />
                <span className={openToWork ? 'text-success' : 'text-muted-foreground'}>Open to work</span>
              </label>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Button variant="outline" size="sm" className="rounded-full" onClick={startEditing}>
                  <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit profile
                </Button>
                <Button variant="ghost" size="sm" className="h-8 w-8 rounded-full p-0 text-muted-foreground" onClick={share} aria-label="Copy public profile link" title="Copy public profile link">
                  <Share2 className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="sm" className="h-8 w-8 rounded-full p-0 text-muted-foreground" onClick={onResumeDownload} aria-label="Download resume" title="Download resume">
                  <Download className="h-4 w-4" />
                </Button>
              </div>
              {importAction}
            </div>
          )}
        </div>

        {editing && (
          <div className="mt-5 border-t border-border pt-5">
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
              <Button variant="outline" size="sm" className="rounded-full" onClick={handleCancelEdit}><X className="mr-1.5 h-3.5 w-3.5" /> Cancel</Button>
              <Button size="sm" className="rounded-full" onClick={handleSaveProfile}><CheckCircle2 className="mr-1.5 h-3.5 w-3.5" /> Save</Button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
