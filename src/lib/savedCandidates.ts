import { supabase } from '@/lib/supabase'

const TABLE = 'saved_candidates'

export async function fetchSavedCandidates(recruiterId: string): Promise<string[]> {
  try {
    const { data, error } = await supabase.from(TABLE).select('candidate_id').eq('recruiter_id', recruiterId)
    if (error || !Array.isArray(data)) return []
    return data.map((row: { candidate_id: string }) => row.candidate_id)
  } catch {
    return []
  }
}

export async function setCandidateSaved(recruiterId: string, candidateId: string, saved: boolean): Promise<boolean> {
  try {
    if (saved) {
      const { error } = await supabase.from(TABLE).upsert({ recruiter_id: recruiterId, candidate_id: candidateId }, { ignoreDuplicates: true })
      return !error
    }
    const { error } = await supabase.from(TABLE).delete().eq('recruiter_id', recruiterId).eq('candidate_id', candidateId)
    return !error
  } catch {
    return false
  }
}
