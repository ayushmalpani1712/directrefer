import { useCallback } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

const TABLES = { professional: 'profiles_professional', recruiter: 'profiles_recruiter' } as const

type LanguageState = { available: boolean; items: string[] }

const toList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : []

export function useOtherRoleLanguages(role: string | null | undefined, userId: string | undefined) {
  const table = role === 'professional' || role === 'recruiter' ? TABLES[role] : null
  const enabled = !!table && !!userId
  const qc = useQueryClient()

  const query = useQuery({
    queryKey: ['profile-languages', table, userId],
    enabled,
    staleTime: 60_000,
    retry: false,
    queryFn: async (): Promise<LanguageState> => {
      const { data, error } = await supabase.from(table!).select('languages').eq('user_id', userId!).maybeSingle()
      if (error) return { available: false, items: [] }
      return { available: true, items: toList((data as { languages?: unknown } | null)?.languages) }
    },
  })

  const save = useCallback(
    async (next: string[]) => {
      if (!enabled) return false
      const { data, error } = await supabase.from(table!).update({ languages: next }).eq('user_id', userId!).select('user_id')
      if (error || !Array.isArray(data) || data.length === 0) return false
      qc.setQueryData<LanguageState>(['profile-languages', table, userId], { available: true, items: next })
      return true
    },
    [enabled, table, userId, qc],
  )

  return {
    checked: !enabled || query.isFetched,
    available: query.data?.available ?? false,
    items: query.data?.items ?? [],
    save,
  }
}
