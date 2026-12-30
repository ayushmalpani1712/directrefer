import { Link } from 'react-router'
import { useCapabilities } from '@/hooks/useCapabilities'
import { cn } from '@/lib/utils'

export function FindMode({ mode, className }: { mode: 'get' | 'give'; className?: string }) {
  const caps = useCapabilities()
  if (!caps.canViewCandidates) return null
  return (
    <div className={cn('v3 bg-transparent', className)} data-find-mode>
      <nav className="seg sm:inline-grid" aria-label="What you want to do">
        <Link to="/app/professionals" aria-current={mode === 'get' ? 'page' : undefined}>I want a referral</Link>
        <Link to="/app/talent" aria-current={mode === 'give' ? 'page' : undefined}>I can refer</Link>
      </nav>
    </div>
  )
}
