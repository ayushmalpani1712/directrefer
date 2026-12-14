import { useApp } from '@/context/AppContext'

export function usePageLoading(_minMs?: number) {
  void _minMs
  return useApp().loading
}
