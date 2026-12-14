import { useEffect } from 'react'
import { toast } from 'sonner'

declare global {
  interface Window {
    __drSwWaiting?: boolean
    __drSwUpdate?: () => void
  }
}

export function UpdatePrompt() {
  useEffect(() => {
    const show = () => {
      toast('A new version is ready', {
        id: 'sw-update',
        description: 'Refresh to get the latest DirectRefer.',
        duration: Infinity,
        action: { label: 'Refresh', onClick: () => window.__drSwUpdate?.() },
      })
    }
    if (window.__drSwWaiting) show()
    window.addEventListener('dr:sw-update', show)
    return () => window.removeEventListener('dr:sw-update', show)
  }, [])
  return null
}
