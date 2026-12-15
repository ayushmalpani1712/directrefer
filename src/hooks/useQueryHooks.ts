import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export function useCompanies() {
  return useQuery({
    queryKey: ['companies'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('companies')
        .select('*')
        .order('name')
      if (error || !data) return []
      return data
    },
    staleTime: 30 * 60 * 1000,
  })
}
