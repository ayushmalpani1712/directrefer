import { useEffect, useState } from 'react'
import { BadgeCheck, HandHeart, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { canVouch, createVouch } from '@/lib/db'
import { formatMonthYear } from '@/lib/verification'

export type BadgeLevel =
  | 'self-declared'
  | 'linked'
  | 'endorsed'
  | 'proven'
  | 'profile-reviewed'
  | 'verified-employer'

export const BADGE_CONFIG: Record<BadgeLevel, { label: string; className: string; hint: string }> = {
  'self-declared': {
    label: 'Self-declared',
    className: 'border-border bg-muted text-muted-foreground',
    hint: 'Profile details are self-declared and not yet backed by endorsements or referrals.',
  },
  linked: {
    label: 'LinkedIn added',
    className: 'border-sky-500/25 bg-sky-500/10 text-sky-600 dark:text-sky-400',
    hint: 'They added a LinkedIn link. Nobody has checked it.',
  },
  endorsed: {
    label: 'Endorsed',
    className: 'border-violet-500/25 bg-violet-500/10 text-violet-600 dark:text-violet-400',
    hint: 'Vouched by people they have worked with.',
  },
  proven: {
    label: 'Proven',
    className: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    hint: 'Referrals confirmed by the other party.',
  },
  'profile-reviewed': {
    label: 'Profile reviewed',
    className: 'border-sky-600/30 bg-sky-600/15 text-sky-700 dark:text-sky-400',
    hint: 'DirectRefer compared their LinkedIn profile with this one. This does not confirm their current employer.',
  },
  'verified-employer': {
    label: 'Work email verified',
    className: 'border-emerald-600/30 bg-emerald-600/15 text-emerald-700 dark:text-emerald-400',
    hint: 'They entered a code sent to their company email address. Checked again every 6 months.',
  },
}

export function deriveBadge(input: {
  vouchCount: number | null
  provenCount: number | null
  linkedin?: string | null
  workEmailVerified?: boolean
  profileReviewed?: boolean
}): BadgeLevel {
  if (input.workEmailVerified) return 'verified-employer'
  if (input.profileReviewed) return 'profile-reviewed'
  if ((input.provenCount ?? 0) > 0) return 'proven'
  if ((input.vouchCount ?? 0) > 0) return 'endorsed'
  if (input.linkedin && input.linkedin.trim()) return 'linked'
  return 'self-declared'
}

export function badgeText(level: BadgeLevel, info: { checkedAt?: string | null; vouchCount?: number | null; provenCount?: number | null }): string {
  const label = BADGE_CONFIG[level].label
  if (level === 'verified-employer' || level === 'profile-reviewed') {
    const when = formatMonthYear(info.checkedAt)
    return when ? `${label} · ${when}` : label
  }
  if (level === 'endorsed' && info.vouchCount) return `${label} (${info.vouchCount})`
  if (level === 'proven' && info.provenCount) return `${label} (${info.provenCount})`
  return label
}

interface CheckDates {
  workEmailVerified: boolean
  workVerifiedAt: string | null
  profileReviewedAt: string | null
}

export async function fetchCheckDates(id: string): Promise<CheckDates | null> {
  try {
    const { data: auth } = await supabase.auth.getSession()
    if (!auth.session) return null
    const { data, error } = await supabase
      .from('users')
      .select('work_email_verified, work_verified_at, profile_reviewed_at')
      .eq('id', id)
      .maybeSingle()
    if (error || !data) return null
    return {
      workEmailVerified: data.work_email_verified === true,
      workVerifiedAt: (data.work_verified_at as string | null) ?? null,
      profileReviewedAt: (data.profile_reviewed_at as string | null) ?? null,
    }
  } catch {
    return null
  }
}

async function countRows(table: 'vouches' | 'proven_referrals', column: string, id: string): Promise<number | null> {
  try {
    const query = supabase.from(table).select('id', { count: 'exact', head: true })
    const { count, error } = await query.eq(column, id)
    if (error) return null
    return count ?? 0
  } catch {
    return null
  }
}

interface TrustLabelProps {
  professionalId: string
  linkedin?: string | null
  workEmailVerified?: boolean
  className?: string
}

export function TrustLabel({ professionalId, linkedin, workEmailVerified, className }: TrustLabelProps) {
  const [vouchCount, setVouchCount] = useState<number | null>(null)
  const [provenCount, setProvenCount] = useState<number | null>(null)
  const [checks, setChecks] = useState<CheckDates | null>(null)

  useEffect(() => {
    let alive = true
    fetchCheckDates(professionalId).then((c) => { if (alive) setChecks(c) })
    Promise.all([
      countRows('vouches', 'professional_id', professionalId),
      countRows('proven_referrals', 'professional_id', professionalId),
    ]).then(([v, p]) => {
      if (!alive) return
      setVouchCount(v)
      setProvenCount(p)
    })
    return () => {
      alive = false
    }
  }, [professionalId])

  const level = deriveBadge({
    vouchCount,
    provenCount,
    linkedin,
    workEmailVerified: checks ? checks.workEmailVerified : workEmailVerified,
    profileReviewed: !!checks?.profileReviewedAt,
  })
  const checkedAt = level === 'verified-employer' ? checks?.workVerifiedAt : level === 'profile-reviewed' ? checks?.profileReviewedAt : null
  const config = BADGE_CONFIG[level]

  return (
    <span
      data-testid="trust-label"
      data-level={level}
      title={config.hint}
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium',
        config.className,
        className,
      )}
    >
      <BadgeCheck className="h-3 w-3" />
      {badgeText(level, { checkedAt, vouchCount, provenCount })}
    </span>
  )
}

const VOUCH_MESSAGES: Record<string, string> = {
  sign_in_required: 'Sign in to vouch.',
  no_self_vouch: 'You can’t vouch for yourself.',
  already_vouched: 'You’ve already vouched for this person.',
  no_interaction: 'Only vouch for people you’ve actually worked with — we couldn’t find a past interaction.',
  rate_limited: 'You’ve hit today’s vouch limit. Try again tomorrow.',
  not_professional: 'Only professional profiles can be vouched.',
  unsupported: 'Vouching isn’t available yet — it activates after the trust migration runs.',
  network: 'Couldn’t save that vouch. Please try again.',
}

interface VouchButtonProps {
  professionalId: string
  className?: string
}

export function VouchButton({ professionalId, className }: VouchButtonProps) {
  const [eligible, setEligible] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    let alive = true
    canVouch(professionalId).then((result) => {
      if (alive) setEligible(result)
    })
    return () => {
      alive = false
    }
  }, [professionalId])

  if (eligible === null) return null
  if (done) {
    return (
      <span className={cn('inline-flex h-9 items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 text-xs font-medium text-emerald-600', className)}>
        <HandHeart className="h-3.5 w-3.5" /> Vouched
      </span>
    )
  }
  if (!eligible) return null

  const vouch = async () => {
    setBusy(true)
    const result = await createVouch(professionalId)
    setBusy(false)
    if (result.ok) {
      setDone(true)
      toast.success(result.flagged ? 'Vouched — pending review' : 'Vouched!')
    } else {
      toast.error(VOUCH_MESSAGES[result.error] ?? VOUCH_MESSAGES.network)
    }
  }

  return (
    <button
      type="button"
      data-testid="vouch-button"
      disabled={busy}
      onClick={() => void vouch()}
      className={cn(
        'tap-target relative inline-flex h-9 items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-3.5',
        'text-sm font-medium text-primary transition-colors hover:bg-primary/15 disabled:opacity-60',
        className,
      )}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <HandHeart className="h-4 w-4" />}
      Vouch
    </button>
  )
}
