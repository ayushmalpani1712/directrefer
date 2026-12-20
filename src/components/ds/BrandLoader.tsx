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
