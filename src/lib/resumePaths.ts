import { supabase } from '@/lib/supabase'

export async function fetchResumePaths(ids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  const unique = [...new Set(ids.filter(Boolean))]
  if (unique.length === 0) return out
  try {
    const { data, error } = await supabase.rpc('seeker_resume_paths', { p_ids: unique })
    if (error || !Array.isArray(data)) return out
    for (const row of data as Array<{ user_id: string; resume_url: string | null }>) {
      if (row.resume_url) out.set(row.user_id, row.resume_url)
    }
  } catch {
    return out
  }
  return out
}
