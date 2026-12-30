import type { ReferralRequest, ReferralStatus } from '@/data/constants'

export const REQUEST_STEPS = ['Requested', 'Accepted', 'Submitted', 'Interviewing', 'Outcome'] as const
export const REPLY_WINDOW_DAYS = 14
export const MOVE_AFTER_DAYS = 5
export const APPLY_NUDGE_DAYS = 7

export type RequestSide = 'asked' | 'received'

export interface RequestRow {
  tab: 'active' | 'done'
  step: number
  state: string
  line: string
  warn: boolean
}

const DONE: ReferralStatus[] = ['hired', 'not_selected', 'closed', 'declined', 'withdrawn', 'expired']

export function isFinished(status: ReferralStatus): boolean {
  return DONE.includes(status)
}

export function daysLeftToReply(createdAt: string | undefined, now: number = Date.now()): number | null {
  if (!createdAt) return null
  const then = new Date(createdAt).getTime()
  if (Number.isNaN(then)) return null
  return Math.max(0, REPLY_WINDOW_DAYS - Math.floor((now - then) / 86_400_000))
}

export function shortDate(createdAt: string | undefined, fallback: string): string {
  if (!createdAt) return fallback
  const d = new Date(createdAt)
  if (Number.isNaN(d.getTime())) return fallback
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

function closesIn(days: number | null): string {
  if (days === null) return ''
  if (days === 0) return ' Closes today.'
  return ` Closes in ${days} day${days === 1 ? '' : 's'}.`
}

function attached(r: Pick<ReferralRequest, 'jobUrl' | 'jobRef' | 'jobDescription' | 'studentResumeUrl'>): string {
  const parts = [r.jobUrl && 'job link', r.jobRef && 'job ID', r.jobDescription && 'job description', r.studentResumeUrl && 'resume'].filter(Boolean) as string[]
  if (parts.length === 0) return ''
  const text = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
  return `${text.charAt(0).toUpperCase()}${text.slice(1)} ${parts.length === 1 ? 'is' : 'are'} attached. `
}

export interface RowContext {
  other: string
  company: string
  reason?: string
  now?: number
  unreachable?: boolean
  appliedAt?: string | null
  blocked?: boolean
}

export function daysWaiting(createdAt: string | undefined, now: number = Date.now()): number | null {
  if (!createdAt) return null
  const then = new Date(createdAt).getTime()
  if (Number.isNaN(then)) return null
  return Math.max(0, Math.floor((now - then) / 86_400_000))
}

export function canMove(r: Pick<ReferralRequest, 'status' | 'createdAt'>, unreachable: boolean, now: number = Date.now()): boolean {
  if (r.status !== 'requested' && r.status !== 'under_review') return false
  if (unreachable) return true
  const waited = daysWaiting(r.createdAt, now)
  return waited !== null && waited >= MOVE_AFTER_DAYS
}

export function requestRow(r: ReferralRequest, side: RequestSide, ctx: RowContext): RequestRow {
  const who = ctx.other || (side === 'asked' ? 'They' : 'The person')
  const company = ctx.company || 'the company'
  const left = daysLeftToReply(r.createdAt, ctx.now)
  const urgent = left !== null && left <= 5
  const row = (step: number, state: string, line: string, warn = false): RequestRow => ({ tab: isFinished(r.status) ? 'done' : 'active', step, state, line, warn })
  if (ctx.blocked) return { tab: 'done', step: 0, state: 'Closed', line: 'This request is closed.', warn: false }

  if (side === 'asked') {
    switch (r.status) {
      case 'requested': return ctx.unreachable
        ? row(1, 'Requested', `${who} has not been active lately, so a reply is unlikely. Move this request to someone who is active.`, true)
        : canMove(r, false, ctx.now)
          ? row(1, 'Requested', `No reply in ${daysWaiting(r.createdAt, ctx.now)} days. You can move this request to someone who is active.`, true)
          : row(1, 'Requested', `No reply yet.${closesIn(left)}`, urgent)
      case 'under_review': return row(1, 'In review', `${who} is looking at your request.${closesIn(left)}`, urgent)
      case 'accepted': return row(2, 'Accepted', `${who} accepted and will submit your referral. Nothing for you to do.`)
      case 'referral_submitted': return row(3, 'Submitted', `${who} says your referral is submitted. Did ${company} contact you?`)
      case 'application_submitted': return ctx.appliedAt
        ? row(3, 'Applied', `You applied on ${shortDate(ctx.appliedAt, 'the company site')}. Tell us when interviews start.`)
        : ctx.appliedAt === null
          ? row(3, 'Confirmed', (daysWaiting(r.createdAt, ctx.now) ?? 0) >= APPLY_NUDGE_DAYS ? 'Mark it applied when you do.' : 'You confirmed the referral reached you. Mark it applied once you apply on the company site.')
          : row(3, 'Confirmed', 'You confirmed the referral reached you. Tell us when interviews start.')
      case 'interviewing': return row(4, 'Interviewing', 'You are interviewing. Add the result when you have it.')
      case 'hired': return row(5, 'Outcome · offer', 'You got an offer.')
      case 'not_selected': return row(5, 'Outcome · not selected', 'Not selected this time.')
      case 'closed': return row(0, 'Closed · no update', 'You closed this with no update from the company.')
      case 'declined': return row(0, 'Declined', `${who} could not refer you this time.${ctx.reason ? ` ${ctx.reason}` : ''}`)
      case 'withdrawn': return row(0, 'Withdrawn', `You withdrew this request. This does not count against ${who}.`)
      case 'expired': return row(0, 'Expired', `Closed after ${REPLY_WINDOW_DAYS} days with no reply.`)
    }
  }
  switch (r.status) {
    case 'requested':
    case 'under_review': return row(1, r.status === 'requested' ? 'Requested' : 'In review', `${attached(r)}${left === null ? 'Waiting for your reply.' : left === 0 ? 'Reply today.' : `Reply within ${left} day${left === 1 ? '' : 's'}.`}`, urgent)
    case 'accepted': return row(2, 'Accepted', `You accepted. Refer ${who} inside ${company}, then mark it here.`)
    case 'referral_submitted': return row(3, 'Submitted', `Waiting for ${who} to confirm the referral reached them.`)
    case 'application_submitted': return ctx.appliedAt
      ? row(3, 'Applied', `${who} applied on ${shortDate(ctx.appliedAt, 'the company site')}. Nothing more to do.`)
      : row(3, 'Confirmed', `${who} confirmed your referral. Nothing more to do.`)
    case 'interviewing': return row(4, 'Interviewing', `${who} is interviewing. Nothing for you to do.`)
    case 'hired': return row(5, 'Outcome · offer', `${who} got an offer. This counts as a confirmed referral.`)
    case 'not_selected': return row(5, 'Outcome · not selected', `${who} was not selected. Your referral still counts as confirmed.`)
    case 'closed': return row(0, 'Closed', `${who} closed this referral.`)
    case 'declined': return row(0, 'Declined', 'You declined this request.')
    case 'withdrawn': return row(0, 'Withdrawn', `${who} withdrew. This does not count against you.`)
    case 'expired': return row(0, 'Expired', `Closed after ${REPLY_WINDOW_DAYS} days with no reply from you.`, true)
  }
}

export function isConfirmed(status: ReferralStatus): boolean {
  return status === 'application_submitted' || status === 'interviewing' || status === 'hired' || status === 'not_selected' || status === 'closed'
}
