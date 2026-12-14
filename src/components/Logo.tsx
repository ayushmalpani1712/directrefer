import { cn } from '@/lib/utils'

export function Logo({ compact, className }: { compact?: boolean; className?: string }) {
  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault()
    window.location.assign('/')
  }
  return (
    <a href="/" onClick={handleClick} className={cn('focus-ring flex items-center gap-3 rounded-lg', className)} aria-label="Direct Refer — Go to homepage">
      <svg viewBox="0 0 512 385" className="h-10 w-auto shrink-0" aria-hidden="true">
        <image href="/logo-emblem.webp" width="512" height="385" />
      </svg>
      {!compact && (
        <span className="font-display text-[21px] font-bold tracking-tight text-primary">
          DirectRefer
        </span>
      )}
    </a>
  )
}

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 385" className={cn('h-8 w-auto shrink-0', className)} aria-hidden="true">
      <image href="/logo-emblem.webp" width="512" height="385" />
    </svg>
  )
}
