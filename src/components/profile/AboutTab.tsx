import { Button } from '@/components/ds'
import { ProfilePanel } from '@/components/profile/ProfileShell'
import { Pencil, User } from 'lucide-react'
import type { StudentProfile } from '@/context/AppContext'

interface AboutTabProps {
  student: StudentProfile
  onEdit?: () => void
}

export function AboutTab({ student: s, onEdit }: AboutTabProps) {
  return (
    <div className="divide-y divide-[hsl(var(--surface-border))]">
      <ProfilePanel>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="min-w-0 text-[17px] font-semibold tracking-[-0.016em] text-foreground">About</h3>
            {s.headline && onEdit && (
              <Button variant="ghost" size="sm" aria-label="Edit headline" onClick={onEdit}><Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit</Button>
            )}
          </div>
          {s.headline ? (
            <p className="text-[15px] leading-relaxed text-foreground">{s.headline}</p>
          ) : (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
                <User className="h-5 w-5 text-muted-foreground" />
              </div>
              <p className="mt-3 text-sm text-muted-foreground">No bio added yet.</p>
              <Button variant="link" size="sm" className="mt-1 h-auto p-0 text-xs text-primary" onClick={onEdit}>
                Add bio
              </Button>
            </div>
          )}
        </ProfilePanel>
    </div>
  )
}
