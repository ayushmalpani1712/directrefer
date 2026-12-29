import { Button } from '@/components/ds'
import { type ReactNode } from 'react'
import { Link } from 'react-router'
import { Star, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { EmptyState as DsEmptyState } from '@/components/ds/States'
import { Button as DsButton } from '@/components/ds/Button'
import { initials, avatarColor } from '@/data/constants'
import { readableInk } from '@/lib/contrast'
import { companyLogo } from '@/lib/companyLogo'

// ── Avatar (initials-based, solid color from official palette) ─────────
export function GAvatar({ name, userId, color, tint, className, ring }: { name: string; userId?: string; color?: string; tint?: string; className?: string; ring?: boolean }) {
  const valid = (c?: string) => (c && /^(#|rgb|hsl|oklch|var\()/i.test(c.trim()) ? c : undefined)
  const usable = valid(color)
  const bg = usable ?? valid(tint) ?? (userId ? avatarColor(userId) : avatarColor(name))
  return (
    <div
      className={cn(
        'flex shrink-0 select-none items-center justify-center rounded-full border font-semibold',
        ring && 'ring-2 ring-background',
        className ?? 'h-10 w-10 text-sm',
      )}
      style={usable ? { backgroundColor: bg, color: readableInk(bg), borderColor: 'transparent' } : { backgroundColor: `color-mix(in srgb, ${bg} 14%, hsl(var(--card)))`, color: `color-mix(in srgb, ${bg} 62%, hsl(var(--foreground)))`, borderColor: `color-mix(in srgb, ${bg} 22%, transparent)` }}
    >
      {initials(name)}
    </div>
  )
}

// ── Company chip ────────────────────────────────────────────
export function CompanyChip({ name, className }: { name: string; className?: string }) {
  const logo = companyLogo(name)
  if (logo) {
    return (
      <div className={cn('flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-white', className)}>
        <img src={logo} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain p-[12%]" />
      </div>
    )
  }
  return (
    <div className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-slate-700 to-slate-900 text-xs font-bold text-white dark:from-slate-200 dark:to-slate-400 dark:text-slate-900', className)}>
      {name.replace(/[^A-Za-z ]/g, '').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()}
    </div>
  )
}

// ── Stars ───────────────────────────────────────────────────
export function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cn('h-3.5 w-3.5', i <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'fill-muted text-muted')} />
      ))}
    </span>
  )
}

// ── Section header ──────────────────────────────────────────
export function SectionHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <h2 className="text-[22px] font-semibold tracking-tight">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[14px] text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

// ── Empty state ─────────────────────────────────────────────

export interface EmptyStateProps {
  /** Legacy: Lucide icon fallback when no illustration is provided */
  icon?: LucideIcon
  /** Full SVG illustration component (replaces the icon circle) */
  illustration?: ReactNode
  title: string
  description: string
  /** Legacy: pass a full button/link node */
  action?: ReactNode
  /** Primary CTA text — renders a styled Button linking to primaryCtaHref */
  primaryCtaLabel?: string
  /** Route or external URL for the primary CTA */
  primaryCtaHref?: string
  /** Click handler for primary CTA (used instead of href for modals/drawers) */
  onPrimaryCtaClick?: () => void
  /** Secondary CTA text (ghost button) */
  secondaryCtaLabel?: string
  /** Click handler for secondary CTA */
  onSecondaryCtaClick?: () => void
  /** Allow removing the dashed border for inline contexts */
  bordered?: boolean
  className?: string
}

export function EmptyState({
  icon: Icon,
  illustration,
  title,
  description,
  action,
  primaryCtaLabel,
  primaryCtaHref,
  onPrimaryCtaClick,
  secondaryCtaLabel,
  onSecondaryCtaClick,
  bordered = true,
  className,
}: EmptyStateProps) {
  const primaryButton = primaryCtaLabel && primaryCtaHref ? (
    <DsButton asChild>
      <Link to={primaryCtaHref}>{primaryCtaLabel}</Link>
    </DsButton>
  ) : primaryCtaLabel && onPrimaryCtaClick ? (
    <DsButton onClick={onPrimaryCtaClick}>{primaryCtaLabel}</DsButton>
  ) : null

  const secondaryButton = secondaryCtaLabel && onSecondaryCtaClick ? (
    <DsButton variant="ghost" onClick={onSecondaryCtaClick}>{secondaryCtaLabel}</DsButton>
  ) : null

  const actions = action || primaryButton || secondaryButton ? (
    <>
      {action}
      {primaryButton}
      {secondaryButton}
    </>
  ) : undefined

  return (
    <DsEmptyState
      icon={Icon}
      illustration={illustration}
      title={title}
      description={description}
      action={actions}
      bordered={bordered}
      className={className}
    />
  )
}

// ── Progress ring ───────────────────────────────────────────
export function ProgressRing({ value, size = 64, stroke = 5, label }: { value: number; size?: number; stroke?: number; label?: string }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="fill-none stroke-muted" />
        <circle
          cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} strokeLinecap="round"
          className="fill-none stroke-primary transition-[stroke-dashoffset] duration-1000 ease-out"
          strokeDasharray={c}
          strokeDashoffset={c - (c * value) / 100}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xs font-bold">{value}%</span>
        {label && <span className="text-[8px] text-muted-foreground">{label}</span>}
      </div>
    </div>
  )
}

// ── Skill chip ──────────────────────────────────────────────
export function Chip({ children, tone = 'default' }: { children: ReactNode; tone?: 'default' | 'primary' | 'outline' }) {
  return (
    <span className={cn(
      'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
      tone === 'default' && 'border border-[hsl(var(--surface-border))] text-muted-foreground',
      tone === 'primary' && 'border border-primary/30 text-primary',
      tone === 'outline' && 'border border-border text-muted-foreground',
    )}>
      {children}
    </span>
  )
}

// ── Report User Dialog ───────────────────────────────────────

import { useState } from 'react'
import { Flag } from 'lucide-react'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'
import { checkRateLimit, checkServerRateLimit } from '@/lib/rateLimit'

const REPORT_REASONS = [
  'Spam or fake profile',
  'Inappropriate content',
  'Harassment or abuse',
  'Scam or fraud',
  'Wrong role / impersonation',
  'Other',
]

export function ReportDialog({ targetUserId, targetUserName }: { targetUserId: string; targetUserName: string }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async () => {
    if (!reason) {
      toast.error('Please select a reason')
      return
    }
    if (!checkRateLimit('report-submit', 3, 300_000)) {
      toast.error('Too many reports. Please wait 5 minutes before reporting again.')
      return
    }
    if (!await checkServerRateLimit('report', 3, 300)) {
      toast.error('Report rate limit exceeded. Please wait before reporting again.')
      return
    }
    setLoading(true)
    try {
      const { createReport } = await import('@/lib/db')
      const ok = await createReport(targetUserId, reason, description)
      if (ok) {
        toast.success('Report submitted. Our team will review it.')
        setOpen(false)
        setReason('')
        setDescription('')
      } else {
        toast.error('Failed to submit report')
      }
    } catch {
      toast.error('Failed to submit report')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-rose-500">
          <Flag className="h-3.5 w-3.5" /> Report
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Report {targetUserName}</DialogTitle>
          <DialogDescription>Help us keep the community safe. Your report is anonymous.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {REPORT_REASONS.map((r) => (
              <button
                key={r}
                onClick={() => setReason(r)}
                className={cn(
                  'rounded-lg border px-3 py-2 text-left text-sm transition-all',
                  reason === r ? 'border-rose-500 bg-rose-500/10 text-rose-500' : 'border-border hover:border-muted-foreground/30',
                )}
              >
                {r}
              </button>
            ))}
          </div>
          <Textarea
            placeholder="Additional details (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
          />
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
          <Button className="bg-rose-500 hover:bg-rose-600" onClick={handleSubmit} disabled={loading || !reason}>
            {loading ? 'Submitting…' : 'Submit report'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
