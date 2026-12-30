import type { Role } from '@/data/constants'

export function shellRole(role: Role, viewingAs: Role, pathname: string): Role {
  if (role !== 'admin') return role
  if (pathname.startsWith('/admin')) return 'admin'
  return viewingAs
}

export function effectiveRole(role: Role, viewingAs: Role): Role {
  return role === 'admin' ? viewingAs : role
}
