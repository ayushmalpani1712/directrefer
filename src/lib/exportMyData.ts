import { supabase } from '@/lib/supabase'
import { fetchMyPrivateProfile } from '@/lib/privateFields'

type Filter = { kind: 'eq'; column: string } | { kind: 'or'; columns: string[] }

export const EXPORT_SOURCES: { key: string; table: string; filter: Filter }[] = [
  { key: 'account', table: 'users', filter: { kind: 'eq', column: 'id' } },
  { key: 'job_seeker_profile', table: 'profiles_job_seeker', filter: { kind: 'eq', column: 'user_id' } },
  { key: 'professional_profile', table: 'profiles_professional', filter: { kind: 'eq', column: 'user_id' } },
  { key: 'recruiter_profile', table: 'profiles_recruiter', filter: { kind: 'eq', column: 'user_id' } },
  { key: 'skills', table: 'profile_skills', filter: { kind: 'eq', column: 'profile_id' } },
  { key: 'referrals', table: 'referrals', filter: { kind: 'or', columns: ['requester_id', 'professional_id'] } },
  { key: 'applications', table: 'applications', filter: { kind: 'eq', column: 'candidate_id' } },
  { key: 'screening_attempts', table: 'screening_attempts', filter: { kind: 'eq', column: 'candidate_id' } },
  { key: 'bookmarks', table: 'bookmarks', filter: { kind: 'eq', column: 'user_id' } },
  { key: 'job_alerts', table: 'job_alerts', filter: { kind: 'eq', column: 'user_id' } },
  { key: 'notifications', table: 'notifications', filter: { kind: 'eq', column: 'user_id' } },
  { key: 'trust_score', table: 'trust_scores', filter: { kind: 'eq', column: 'user_id' } },
  { key: 'conversations', table: 'conversations', filter: { kind: 'or', columns: ['user_a_id', 'user_b_id'] } },
]

export interface MyDataExport {
  exportedAt: string
  userId: string
  data: Record<string, unknown[]>
  unavailable: string[]
}

const ROW_LIMIT = 5000

export async function collectMyData(userId: string): Promise<MyDataExport> {
  const data: Record<string, unknown[]> = {}
  const unavailable: string[] = []

  const own = await fetchMyPrivateProfile()

  await Promise.all(EXPORT_SOURCES.map(async (s) => {
    if (own && (s.key === 'account' || s.key === 'job_seeker_profile')) {
      const row = own[s.key]
      data[s.key] = row ? [row] : []
      return
    }
    const base = supabase.from(s.table).select('*')
    const q = s.filter.kind === 'eq'
      ? base.eq(s.filter.column, userId)
      : base.or(s.filter.columns.map((c) => `${c}.eq.${userId}`).join(','))
    const { data: rows, error } = await q.limit(ROW_LIMIT)
    if (error) { unavailable.push(s.table); data[s.key] = [] } else data[s.key] = rows ?? []
  }))

  const conversationIds = (data.conversations as { id: string }[]).map((c) => c.id)
  if (conversationIds.length) {
    const { data: rows, error } = await supabase.from('messages').select('*').in('conversation_id', conversationIds).limit(ROW_LIMIT)
    if (error) { unavailable.push('messages'); data.messages = [] } else data.messages = rows ?? []
  } else {
    data.messages = []
  }

  return { exportedAt: new Date().toISOString(), userId, data, unavailable: unavailable.sort() }
}

export function downloadJson(fileName: string, value: unknown) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
