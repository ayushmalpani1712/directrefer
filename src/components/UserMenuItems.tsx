import { useNavigate, useLocation } from 'react-router'
import {
  User, Settings, Bell, Sun, Moon, LogOut, ChevronRight, Shield, ShieldCheck, Eye,
  type LucideIcon,
} from 'lucide-react'
import { useTheme } from 'next-themes'
import { useEffect, useState } from 'react'
import { GAvatar } from '@/components/ui-kit'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { ROLE_META, ROLE_ROUTE, getRoleFromPath } from '@/data/constants'
import type { Role } from '@/data/constants'
import { toast } from 'sonner'

interface MenuItem {
  key: string
  label: string
  icon: LucideIcon
  onClick: () => void
  danger?: boolean
}

export function useUserMenu() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { isAdmin, student, logout, viewingAs, setViewingAs, role } = useApp()
  const { signOut } = useAuth()
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const urlRole = getRoleFromPath(pathname) ?? role
  const prefix = ROLE_ROUTE[urlRole]

  useEffect(() => setMounted(true), [])

  const isDark = mounted && theme !== 'light'

  const switchViewAs = (target: Role) => {
    setViewingAs(target)
    navigate(ROLE_ROUTE[target])
  }

  const isViewingOther = isAdmin && viewingAs !== 'admin'

  const handleLogout = async () => {
    try {
      logout()
      await signOut()
      navigate('/login')
    } catch (err) {
      console.error('Sign out failed:', err)
      toast.error('Sign out failed. Please try again.')
    }
  }

  const items: MenuItem[] = [
    ...(isViewingOther
      ? [{
          key: 'switch-back',
          label: 'Switch back to admin',
          icon: ShieldCheck,
          onClick: () => {
            setViewingAs('admin')
            navigate('/admin/overview')
          },
        }]
      : []),
    {
      key: 'profile',
      label: 'My profile',
      icon: User,
      onClick: () => navigate(`${prefix}/profile`),
    },
    ...(isAdmin
      ? [{
          key: 'admin',
          label: 'Admin panel',
          icon: Shield,
          onClick: () => {
            setViewingAs('admin')
            navigate('/admin/overview')
          },
        }]
      : []),
    ...(isAdmin
      ? (['individual', 'recruiter'] satisfies Role[])
          .filter((r) => r !== viewingAs)
          .map((r) => ({
            key: `view-as-${r}`,
            label: `View as ${ROLE_META[r].label}`,
            icon: Eye,
            onClick: () => switchViewAs(r),
          }))
      : []),
    {
      key: 'settings',
      label: 'Account settings',
      icon: Settings,
      onClick: () => navigate(urlRole === 'admin' ? '/settings' : `${prefix}/settings`),
    },
    {
      key: 'notifications',
      label: 'Notifications',
      icon: Bell,
      onClick: () => navigate(`${prefix}/notifications`),
    },
    {
      key: 'theme',
      label: mounted ? (isDark ? 'Light mode' : 'Dark mode') : 'Theme',
      icon: mounted && !isDark ? Moon : Sun,
      onClick: () => setTheme(isDark ? 'light' : 'dark'),
    },
  ]

  return { items, handleLogout, urlRole, student, isAdmin, isViewingOther, viewingAs }
}

export function UserMenuShortcuts({ onAction }: { onAction?: () => void }) {
  const { items } = useUserMenu()
  const shortcuts = items.filter((i) => i.key === 'profile' || i.key === 'settings')
  return (
    <div className="grid grid-cols-2 gap-2 pb-1 pt-2">
      {shortcuts.map((item) => (
        <button
          key={item.key}
          type="button"
          onClick={() => { item.onClick(); onAction?.() }}
          className="focus-ring flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[hsl(var(--surface-border))] bg-card px-2 text-[13px] font-semibold leading-tight text-foreground transition-colors active:bg-muted"
        >
          <item.icon className="size-4 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 break-words text-left">{item.label}</span>
        </button>
      ))}
    </div>
  )
}

export function UserMenuHeader({ onAction }: { onAction?: () => void } = {}) {
  const { student, urlRole, isViewingOther, viewingAs } = useUserMenu()
  void onAction
  return (
    <div className="flex items-center gap-3 px-1 py-2">
      <GAvatar name={student?.name ?? 'U'} tint={student?.gradient} className="h-10 w-10 text-sm" />
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold text-foreground">{student?.name ?? 'User'}</div>
        <div className="truncate text-xs text-muted-foreground">
          {student?.headline || ROLE_META[urlRole]?.label || 'User'}
        </div>
        {isViewingOther && (
          <div className="truncate text-[11px] font-medium text-primary">Viewing as: {ROLE_META[viewingAs]?.label}</div>
        )}
      </div>
    </div>
  )
}

export function UserMenuList({ onAction, skip }: { onAction?: () => void; skip?: string[] }) {
  const menu = useUserMenu()
  const { handleLogout } = menu
  const items = skip ? menu.items.filter((i) => !skip.includes(i.key)) : menu.items

  return (
    <div className="space-y-0.5">
      {items.map((item) => (
        <button
          key={item.key}
          onClick={() => { item.onClick(); onAction?.() }}
          className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-foreground transition-colors active:bg-muted hover:bg-muted"
        >
          <item.icon className="h-[18px] w-[18px] shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 break-words">{item.label}</span>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </button>
      ))}
      <button
        onClick={() => { handleLogout(); onAction?.() }}
        className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-muted-foreground transition-colors active:bg-muted hover:bg-muted"
      >
        <LogOut className="h-[18px] w-[18px] shrink-0" />
        <span>Sign out</span>
      </button>
    </div>
  )
}

