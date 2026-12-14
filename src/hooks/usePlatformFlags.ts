import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/context/AuthContext'
import { parseFlags, type PlatformFlags } from '@/lib/platformFlags'

const DEFAULT_FLAGS = parseFlags({})

export function usePlatformFlags(): PlatformFlags {
  const { user } = useAuth()
  const { data } = useQuery({
    queryKey: ['platform-flags', user?.id ?? 'anon'],
    queryFn: async () => {
      const { fetchPlatformSettings } = await import('@/lib/db')
      return parseFlags(await fetchPlatformSettings())
    },
    enabled: !!user,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: true,
  })
  return data ?? DEFAULT_FLAGS
}
