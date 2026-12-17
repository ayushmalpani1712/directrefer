import type { Professional } from '@/data/constants'

export function loadsOwnProfessional(role: string | null): boolean {
  return role === 'professional' || role === 'admin'
}

export function mergeOwnProfessional(role: string | null, list: Professional[], own: Professional | null, placeholder: Professional): Professional[] {
  if (own) return [...list.filter((p) => p.id !== own.id), own]
  return role === 'professional' ? [...list, placeholder] : list
}
