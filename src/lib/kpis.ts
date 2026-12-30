import type { Professional, ReferralRequest } from '@/data/constants'
import { isConfirmed } from '@/lib/requestRows'
import { slotsLeft } from '@/lib/professionalRules'

export interface Kpi {
  key: string
  label: string
  value: string
  href: string
}

type Req = Pick<ReferralRequest, 'status' | 'requesterId' | 'professionalId'>
type Me = Pick<Professional, 'openForReferrals' | 'maxPerMonth' | 'usedThisMonth' | 'avgReplyHours'>

const waiting = (r: Req) => r.status === 'requested' || r.status === 'under_review'

function replyValue(hours: number): string {
  if (hours < 24) return `${Math.max(1, Math.round(hours))}h`
  return `${Math.max(1, Math.round(hours / 24))}d`
}

export function kpisFor(input: { requests: Req[]; userId: string | undefined; me?: Me; fields?: { done: number; total: number } }): Kpi[] {
  const { requests, userId, me, fields } = input
  if (!userId) return []
  const asked = requests.filter((r) => r.requesterId === userId)
  const out: Kpi[] = []
  if (fields && fields.total > 0 && fields.done < fields.total) {
    out.push({ key: 'fields', label: 'fields complete', value: `${fields.done} of ${fields.total}`, href: '/app/profile' })
  }
  const onMe = requests.filter((r) => r.professionalId === userId && waiting(r)).length
  if (me?.openForReferrals || onMe > 0) out.push({ key: 'on_me', label: 'waiting on you', value: String(onMe), href: '/app/requests' })
  if (me?.openForReferrals) {
    out.push({ key: 'slots', label: 'slots left', value: String(slotsLeft(me)), href: '/app/profile?section=work' })
  }
  out.push({ key: 'pending', label: 'pending requests', value: String(asked.filter(waiting).length), href: '/app/referrals' })
  out.push({ key: 'referred', label: 'referred', value: String(asked.filter((r) => isConfirmed(r.status)).length), href: '/app/referrals' })
  if (me?.openForReferrals && me.avgReplyHours !== null && me.avgReplyHours !== undefined) {
    out.push({ key: 'reply', label: 'your usual reply', value: replyValue(me.avgReplyHours), href: '/app/requests' })
  }
  return out.slice(0, 4)
}
