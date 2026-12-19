import { Button } from '@/components/ds'
import { Card, CardContent } from '@/components/ui/card'
import { Chip } from '@/components/ui-kit'
import { Pencil, User, Info, Wrench } from 'lucide-react'
import type { StudentProfile } from '@/context/AppContext'

interface AboutTabProps {
  student: StudentProfile
  onEdit?: () => void
}

export function AboutTab({ student: s, onEdit }: AboutTabProps) {
  return (
    <div className="space-y-6">
      <Card className="w-full overflow-hidden">
        <CardContent className="p-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground"><Info className="h-4 w-4 shrink-0 text-primary" aria-hidden />About</h3>
            {s.headline && onEdit && (
              <Button variant="ghost" size="sm" className="h-8 text-primary" aria-label="Edit headline" onClick={onEdit}><Pencil className="h-3.5 w-3.5" /></Button>
            )}
          </div>
          {s.headline ? (
            <p className="text-sm leading-relaxed text-foreground">{s.headline}</p>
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
        </CardContent>
      </Card>

      {s.skills.length > 0 && (
        <Card className="w-full overflow-hidden">
          <CardContent className="p-6">
            <h3 className="mb-3 flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground"><Wrench className="h-4 w-4 shrink-0 text-primary" aria-hidden />Skills</h3>
            <div className="flex flex-wrap gap-2">
              {s.skills.map((sk) => (
                <Chip key={sk} tone="primary">{sk}</Chip>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
