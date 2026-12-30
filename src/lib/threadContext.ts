import type { ReferralRequest } from '@/data/constants'
import { isFinished, type RequestSide } from '@/lib/requestRows'

export interface ThreadContext {
  request: ReferralRequest
  side: RequestSide
  more: number
}

function sentAt(r: ReferralRequest): number {
  const t = r.createdAt ? new Date(r.createdAt).getTime() : 0
  return Number.isNaN(t) ? 0 : t
}

export function threadContext(requests: ReferralRequest[], meId: string | undefined, otherId: string | undefined): ThreadContext | null {
  if (!meId || !otherId) return null
  const between = requests.filter((r) => (r.requesterId === meId && r.professionalId === otherId) || (r.requesterId === otherId && r.professionalId === meId))
  if (between.length === 0) return null
  const [request] = [...between].sort((a, b) => Number(isFinished(a.status)) - Number(isFinished(b.status)) || sentAt(b) - sentAt(a))
  return { request, side: request.requesterId === meId ? 'asked' : 'received', more: between.length - 1 }
}
