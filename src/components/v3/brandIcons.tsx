import { cn } from '@/lib/utils'

export function GoogleIcon({ className }: { className?: string }) {
  return (
    <span className={cn('grid size-5 shrink-0 place-items-center rounded-[3px] bg-white', className)} aria-hidden>
      <svg viewBox="0 0 24 24" className="size-3.5">
        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
      </svg>
    </span>
  )
}

export function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('size-5 shrink-0', className)} aria-hidden>
      <rect width="24" height="24" rx="3" fill="#0A66C2" />
      <path fill="#fff" d="M7.1 9.6h-3v9.3h3V9.6zM5.6 4.9a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5zM19.9 13.6c0-2.8-1.5-4.2-3.6-4.2-1.4 0-2.3.8-2.7 1.5V9.6h-3v9.3h3v-5c0-1.2.5-2 1.6-2s1.6.8 1.6 2v5h3.1v-5.3z" />
    </svg>
  )
}
