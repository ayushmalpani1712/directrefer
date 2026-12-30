import { supabase } from '@/lib/supabase'

export interface BlockedPerson {
  id: string
  name: string
}

export interface BlockState {
  hidden: ReadonlySet<string>
  mine: BlockedPerson[]
}

export const NO_BLOCKS: BlockState = { hidden: new Set<string>(), mine: [] }

let state: BlockState = NO_BLOCKS
let loadedFor: string | null = null
const listeners = new Set<() => void>()

function set(next: BlockState) {
  state = next
  listeners.forEach((l) => l())
}

export function subscribeBlocks(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function getBlocks(): BlockState {
  return state
}

export function toBlockState(rows: { user_id: string; mine: boolean; full_name: string | null }[]): BlockState {
  const hidden = new Set<string>()
  const mine: BlockedPerson[] = []
  for (const r of rows) {
    if (!r?.user_id) continue
    hidden.add(r.user_id)
    if (r.mine) mine.push({ id: r.user_id, name: r.full_name?.trim() || 'A member' })
  }
  return { hidden, mine }
}

export async function loadBlocks(userId: string | null | undefined, force = false): Promise<void> {
  if (!userId) {
    loadedFor = null
    if (state !== NO_BLOCKS) set(NO_BLOCKS)
    return
  }
  if (!force && loadedFor === userId) return
  loadedFor = userId
  try {
    const { data, error } = await supabase.rpc('my_block_list')
    if (error || !Array.isArray(data)) return
    set(toBlockState(data))
  } catch {
    return
  }
}

export async function blockUser(userId: string, targetId: string): Promise<boolean> {
  if (!userId || !targetId || userId === targetId) return false
  try {
    const { error } = await supabase.from('blocked_users').insert({ blocker_id: userId, blocked_id: targetId })
    if (error && error.code !== '23505') return false
    await loadBlocks(userId, true)
    return true
  } catch {
    return false
  }
}

export async function unblockUser(userId: string, targetId: string): Promise<boolean> {
  if (!userId || !targetId) return false
  try {
    const { error } = await supabase.from('blocked_users').delete().eq('blocker_id', userId).eq('blocked_id', targetId)
    if (error) return false
    await loadBlocks(userId, true)
    return true
  } catch {
    return false
  }
}
