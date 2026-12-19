import { supabase } from '@/lib/supabase'

export type TermsStatus = 'needed' | 'accepted' | 'unknown'

export async function fetchTermsStatus(userId: string): Promise<TermsStatus> {
  try {
    const { data, error } = await supabase.from('users').select('terms_accepted_at').eq('id', userId).maybeSingle()
    if (error || !data) return 'unknown'
    return (data as { terms_accepted_at: string | null }).terms_accepted_at ? 'accepted' : 'needed'
  } catch {
    return 'unknown'
  }
}

export async function acceptTerms(): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc('accept_terms')
    return !error && !!data
  } catch {
    return false
  }
}
