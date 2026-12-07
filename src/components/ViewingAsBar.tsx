import { Eye, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useApp } from '@/context/AppContext'
import { ROLE_META } from '@/data/constants'

export function ViewingAsBar() {
  const { role, viewingAs, setViewingAs } = useApp()

  if (role !== 'admin' || viewingAs === 'admin') return null

  const switchBack = () => {
    setViewingAs('admin')
    window.location.assign('/admin/overview')
  }

  return (
    <div className="fixed top-0 left-0 right-0 z-[60] flex items-center justify-center gap-3 bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-lg">
      <Eye className="h-4 w-4 shrink-0" />
      <span>
        Viewing as <strong>{ROLE_META[viewingAs].label}</strong>
      </span>
      <Button
        variant="outline"
        size="sm"
        className="ml-2 h-6 border-white/30 bg-white/20 px-2 py-0 text-xs text-primary-foreground hover:bg-white/30"
        onClick={switchBack}
      >
        <ShieldCheck className="mr-1 h-3 w-3" />
        Switch back to Admin
      </Button>
    </div>
  )
}
