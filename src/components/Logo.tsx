import { cn } from '@/lib/utils'

export function Logo({ compact, className }: { compact?: boolean; className?: string }) {
  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault()
    window.location.assign('/')
  }
  return (
    <a href="/" onClick={handleClick} className={cn('tap-target focus-ring flex items-center gap-2.5 rounded-md', className)} aria-label="DirectRefer — Go to homepage">
      <img src="/logo-emblem.webp" alt="DirectRefer" width={512} height={385} decoding="async" className="logo-mark h-[26px] w-auto shrink-0" />
      {!compact && (
        <span className="text-lg font-semibold tracking-[-0.015em] text-foreground">
          DirectRefer
        </span>
      )}
    </a>
  )
}

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 385" className={cn('logo-mark h-8 w-auto shrink-0', className)} aria-hidden="true">
      <image href="/logo-emblem.webp" width="512" height="385" />
    </svg>
  )
}
