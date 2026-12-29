import { supabase } from '@/lib/supabase'

export interface BoardRow {
  name: string
  slug: string | null
  company: string | null
  work_email_checked: boolean
  confirmed: number
  reply_hours: number | null
  is_me: boolean
}

export interface Board {
  available: boolean
  open: boolean
  needed: number
  qualified: number | null
  rows: BoardRow[]
}

const CLOSED: Board = { available: false, open: false, needed: 5, qualified: null, rows: [] }

export function parseBoard(data: unknown): Board {
  if (!data || typeof data !== 'object') return CLOSED
  const d = data as Record<string, unknown>
  const rows = Array.isArray(d.rows) ? d.rows : []
  return {
    available: true,
    open: d.open === true,
    needed: typeof d.needed === 'number' ? d.needed : 5,
    qualified: typeof d.qualified === 'number' ? d.qualified : null,
    rows: rows.filter((r): r is Record<string, unknown> => !!r && typeof r === 'object').map((r) => ({
      name: typeof r.name === 'string' ? r.name : 'Someone',
      slug: typeof r.slug === 'string' ? r.slug : null,
      company: typeof r.company === 'string' && r.company ? r.company : null,
      work_email_checked: r.work_email_checked === true,
      confirmed: typeof r.confirmed === 'number' ? r.confirmed : 0,
      reply_hours: typeof r.reply_hours === 'number' ? r.reply_hours : null,
      is_me: r.is_me === true,
    })),
  }
}

export async function fetchBoard(days: number): Promise<Board> {
  const { data, error } = await supabase.rpc('top_referrers', { p_days: days })
  if (error) {
    if (error.code === 'PGRST202' || error.code === '42883') return CLOSED
    throw new Error(error.message)
  }
  return parseBoard(data)
}

export type OptIn = { state: 'unsupported' } | { state: 'no_profile' } | { state: 'ready'; on: boolean }

export async function fetchOptIn(userId: string): Promise<OptIn> {
  const { data, error } = await supabase.from('profiles_professional').select('show_on_leaderboard').eq('user_id', userId).maybeSingle()
  if (error) return { state: 'unsupported' }
  if (!data) return { state: 'no_profile' }
  return { state: 'ready', on: (data as { show_on_leaderboard?: boolean }).show_on_leaderboard === true }
}

export async function saveOptIn(userId: string, on: boolean): Promise<boolean> {
  const { error } = await supabase.from('profiles_professional').update({ show_on_leaderboard: on }).eq('user_id', userId)
  return !error
}

export function boardName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'You'
  return parts.length > 1 ? `${parts[0]} ${parts[1][0].toUpperCase()}.` : parts[0]
}
