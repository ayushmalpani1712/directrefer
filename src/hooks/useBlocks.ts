import { useEffect, useSyncExternalStore } from 'react'
import { type BlockState, getBlocks, loadBlocks, subscribeBlocks } from '@/lib/blocks'

export function useBlocks(userId: string | null | undefined): BlockState {
  const blocks = useSyncExternalStore(subscribeBlocks, getBlocks, getBlocks)
  useEffect(() => { void loadBlocks(userId) }, [userId])
  return blocks
}
