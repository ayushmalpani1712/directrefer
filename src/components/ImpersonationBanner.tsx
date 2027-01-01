import { Button } from '@/components/ds'
import { useEffect, useState } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import { getImpersonationState, stopImpersonation, type ImpersonationState } from '@/lib/impersonation'

interface ImpersonationBannerProps {
  onStop: () => void
}

export function ImpersonationBanner({ onStop }: ImpersonationBannerProps) {
  const [state, setState] = useState<ImpersonationState | null>(null)

  useEffect(() => {
    const s = getImpersonationState()
    setState(s)
  }, [])

  const handleStop = async () => {
    await stopImpersonation()
    setState(null)
    onStop()
    window.location.reload()
  }

  if (!state) return null

  return (
    <div className="fixed top-0 left-0 right-0 z-[60] flex items-center justify-center gap-3 bg-foreground px-4 py-2 text-sm font-medium text-background shadow-lg ">
      <AlertTriangle className="h-4 w-4 shrink-0" />
      <span>
        Viewing as <strong>{state.targetUserName}</strong> ({state.targetUserEmail})
      </span>
      <Button
        variant="secondary"
        size="sm"
        className="ml-2 h-6 px-2.5 py-0 text-[13px]"
        onClick={handleStop}
      >
        <X className="mr-1 h-3 w-3" />
        Stop impersonation
      </Button>
    </div>
  )
}
