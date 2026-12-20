import { supabase } from '@/lib/supabase'

export interface AdminQueue {
  verifications: number
  roleChanges: number
  reports: number
}

export const EMPTY_ADMIN_QUEUE: AdminQueue = { verifications: 0, roleChanges: 0, reports: 0 }

async function countOf(run: () => PromiseLike<{ count: number | null; error: unknown }>): Promise<number> {
  try {
    const { count, error } = await run()
    return error ? 0 : count ?? 0
  } catch {
    return 0
  }
}

export async function fetchAdminQueue(): Promise<AdminQueue> {
  const [verifications, roleChanges, reports] = await Promise.all([
    countOf(() => supabase.from('professional_verifications').select('id', { count: 'exact', head: true }).in('status', ['pending_review', 'needs_info'])),
    countOf(() => supabase.from('role_change_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending')),
    countOf(() => supabase.from('reports').select('id', { count: 'exact', head: true }).in('status', ['open', 'under_review'])),
  ])
  return { verifications, roleChanges, reports }
}

export function adminQueueCount(queue: AdminQueue, path: string): number {
  if (path === '/admin/approvals') return queue.verifications + queue.roleChanges
  if (path === '/admin/moderation') return queue.reports
  return 0
}
