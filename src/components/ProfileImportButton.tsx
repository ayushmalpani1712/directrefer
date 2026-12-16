import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SmartFill } from '@/components/SmartFill'
import { useOnboardingData } from '@/hooks/useOnboardingData'
import type { RecruiterExisting } from '@/components/smartfill/review'
import type { Role } from '@/data/constants'
import { cn } from '@/lib/utils'

export interface ProfileImportButtonProps {
  role: Extract<Role, 'student' | 'professional' | 'recruiter'>
  loaded: boolean
  recruiterExisting?: RecruiterExisting
  onSaved?: () => void
  className?: string
}

export function ProfileImportButton({ role, loaded, recruiterExisting, onSaved, className }: ProfileImportButtonProps) {
  const [open, setOpen] = useState(false)
  const real = useOnboardingData()
  if (real.role !== role || real.realRole !== role) return null
  const ready = loaded && real.loaded

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className={cn('h-11 rounded-full md:h-9', className)}
        disabled={!ready}
        onClick={() => {
          if (ready) setOpen(true)
        }}
      >
        <Sparkles className="mr-1.5 h-3.5 w-3.5" aria-hidden />
        Import from resume or LinkedIn
      </Button>
      {ready && (
        <SmartFill open={open} onOpenChange={setOpen} onSaved={onSaved} recruiterExisting={recruiterExisting} />
      )}
    </>
  )
}
