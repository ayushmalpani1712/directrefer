import { Button } from '@/components/ds'
import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { SmartFill } from '@/components/SmartFill'
import { useOnboardingData } from '@/hooks/useOnboardingData'
import type { RecruiterExisting } from '@/components/smartfill/review'
import type { ProfileKind } from '@/data/constants'
import { ownsKind } from '@/lib/capabilities'

export interface ProfileImportButtonProps {
  role: ProfileKind
  loaded: boolean
  recruiterExisting?: RecruiterExisting
  onSaved?: () => void
  className?: string
}

export function ProfileImportButton({ role, loaded, recruiterExisting, onSaved, className }: ProfileImportButtonProps) {
  const [open, setOpen] = useState(false)
  const real = useOnboardingData()
  if (!ownsKind(real.realRole, real.role, role)) return null
  const ready = loaded && real.loaded

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        className={className}
        disabled={!ready}
        onClick={() => {
          if (ready) setOpen(true)
        }}
      >
        <Sparkles className="mr-1.5 h-3.5 w-3.5" aria-hidden />
        Import from resume or LinkedIn
      </Button>
      {ready && (
        <SmartFill open={open} onOpenChange={setOpen} onSaved={onSaved} recruiterExisting={recruiterExisting} kind={role} />
      )}
    </>
  )
}
