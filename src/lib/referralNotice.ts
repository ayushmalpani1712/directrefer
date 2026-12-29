import type { ReferralAction } from './referralFlow'

export interface ReferralNotice {
  type: string
  title: string
  description: string
}

export function referralNotice(action: ReferralAction, ctx: { role: string; student: string; proName: string; reason?: string }): ReferralNotice | null {
  const role = ctx.role || 'the role'
  switch (action) {
    case 'review':
      return { type: 'referral_under_review', title: 'Your request is being reviewed', description: `${ctx.proName} is looking at your request for ${role}.` }
    case 'accept':
      return { type: 'referral_accepted', title: 'Referral request accepted', description: `${ctx.proName} agreed to refer you for ${role}.` }
    case 'decline':
      return { type: 'referral_declined', title: 'Referral request declined', description: `${ctx.proName} can’t refer you for ${role} this time. ${ctx.reason ? `${ctx.reason} ` : ''}Try another professional at the company.` }
    case 'submit':
      return { type: 'referral_submitted', title: 'Referral submitted', description: `${ctx.proName} submitted your referral for ${role}. Confirm it when the company contacts you.` }
    case 'cancel':
      return { type: 'referral_withdrawn', title: 'Request withdrawn', description: `${ctx.student} withdrew their request for ${role}.` }
    case 'mark_applied':
      return { type: 'application_submitted', title: 'Referral confirmed', description: `${ctx.student} confirmed your referral for ${role} reached them.` }
    case 'interview':
      return { type: 'application_submitted', title: 'Interviews started', description: `${ctx.student} is interviewing for ${role} after your referral.` }
    case 'hired':
      return { type: 'referral_closed', title: 'Your referral got an offer', description: `${ctx.student} got an offer for ${role}.` }
    case 'not_selected':
      return { type: 'referral_closed', title: 'Referral result added', description: `${ctx.student} was not selected for ${role}.` }
    case 'close':
      return { type: 'referral_closed', title: 'Referral closed', description: `${ctx.student} closed the referral for ${role}.` }
  }
}

export function referralUpdateNotice(status: string | undefined, jobTitle: string): { title: string; body: string } | null {
  switch (status) {
    case 'accepted':
      return { title: 'Referral accepted', body: `Your request for ${jobTitle} was accepted.` }
    case 'rejected':
      return { title: 'Referral declined', body: `Your request for ${jobTitle} was declined.` }
    case 'referral_submitted':
      return { title: 'Referral submitted', body: `Your referral for ${jobTitle} was submitted.` }
    default:
      return null
  }
}

export function createReferralStatusTracker() {
  const known = new Map<string, string>()
  return {
    seed(referrals: { id: string; status: string }[]) {
      for (const r of referrals) if (!known.has(r.id)) known.set(r.id, r.status)
    },
    changed(id: string | undefined, status: string | undefined): boolean {
      if (!id || !status) return false
      const previous = known.get(id)
      known.set(id, status)
      return previous !== status
    },
    clear() {
      known.clear()
    },
  }
}
