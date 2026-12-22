import { cn } from '@/lib/utils'

const SIZES = {
  sm: 'h-5',
  md: 'h-9',
  lg: 'h-12',
} as const

export function BrandLoader({ size = 'md', label = 'Loading', className }: { size?: keyof typeof SIZES; label?: string; className?: string }) {
  return (
    <span role="status" aria-label={label} className={cn('inline-flex shrink-0 items-center justify-center', className)}>
      <img src="/logo-mark.png" alt="" width={512} height={385} decoding="async" draggable={false} className={cn('brand-loader w-auto select-none', SIZES[size])} />
    </span>
  )
}

export function BootScreen({ label = 'Loading DirectRefer', className }: { label?: string; className?: string }) {
  return (
    <div role="status" aria-label={label} className={cn('flex min-h-dvh flex-col items-center justify-center gap-[18px] bg-background', className)}>
      <img src="/logo-mark.png" alt="" width={512} height={385} decoding="async" draggable={false} className="brand-loader h-[72px] w-auto select-none" />
      <span className="text-[22px] font-semibold leading-none tracking-[-0.02em] text-foreground">DirectRefer</span>
    </div>
  )
}
