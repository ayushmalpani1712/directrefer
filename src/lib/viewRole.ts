import { getRoleFromPath, type Role } from '@/data/constants'

export function pageRole(pathname: string, role: Role, viewingAs: Role): Role {
  return getRoleFromPath(pathname) ?? (role === 'admin' ? viewingAs : role)
}
