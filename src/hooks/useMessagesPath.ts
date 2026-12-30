import { useApp } from '@/context/AppContext'
import { getMessagesPath } from '@/data/constants'
import { effectiveRole } from '@/lib/shellRole'

export function useMessagesPath(): string {
  const { role, viewingAs } = useApp()
  return getMessagesPath(effectiveRole(role, viewingAs))
}
