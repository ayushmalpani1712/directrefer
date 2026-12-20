import {
  LayoutDashboard, Users, Send, Coins, ClipboardList, Star, BadgeCheck,
  Flag, LineChart, TrendingUp, Settings, History, Activity, Megaphone, Clock,
  type LucideIcon,
} from 'lucide-react'
import { isHiddenPath } from '@/config/features'

export interface AdminNavItem {
  to: string
  label: string
  icon: LucideIcon
  summary?: string
}

export interface AdminNavGroup {
  id: string
  label: string
  description: string
  icon: LucideIcon
  items: AdminNavItem[]
}

const ALL_ADMIN_GROUPS: AdminNavGroup[] = [
  {
    id: 'overview',
    label: 'Overview',
    description: 'Platform health and urgent actions',
    icon: LayoutDashboard,
    items: [
      { to: '/admin/overview', label: 'Dashboard', icon: LayoutDashboard, summary: 'Platform health and what needs you now.' },
      { to: '/admin/visitors', label: 'Visitors', icon: Activity, summary: 'Who opens the site, which pages they use, how they arrive and where they get stuck.' },
      { to: '/admin/time-spent', label: 'Time spent', icon: Clock, summary: 'How long people actively use DirectRefer, by day, page, role and device.' },
      { to: '/admin/growth', label: 'Growth', icon: TrendingUp, summary: 'Sign-ups, profiles, returning people and referrals, with a plain note under each number.' },
      { to: '/admin/outreach', label: 'Outreach', icon: Megaphone, summary: 'Countable links and ready messages for inviting professionals.' },
    ],
  },
  {
    id: 'people',
    label: 'People',
    description: 'Users, referrals and incentives',
    icon: Users,
    items: [
      { to: '/admin/users', label: 'Users', icon: Users, summary: 'Find, verify, suspend and restore accounts.' },
      { to: '/admin/referrals', label: 'Referrals', icon: Send, summary: 'Every referral request and where it stands.' },
      { to: '/admin/incentives', label: 'Incentives', icon: Coins, summary: 'Approve or reject referral rewards. Each decision is logged.' },
    ],
  },
  {
    id: 'trust',
    label: 'Trust & Safety',
    description: 'Screening, scoring, approvals, moderation',
    icon: BadgeCheck,
    items: [
      { to: '/admin/screening', label: 'Screening', icon: ClipboardList, summary: 'Screening attempts waiting for review.' },
      { to: '/admin/scoring', label: 'Scoring', icon: Star, summary: 'Score candidate answers against each rubric.' },
      { to: '/admin/approvals', label: 'Approvals', icon: BadgeCheck, summary: 'Work verifications and role change requests waiting for a decision.' },
      { to: '/admin/moderation', label: 'Moderation', icon: Flag, summary: 'Reports from users and what was done about them.' },
    ],
  },
  {
    id: 'growth',
    label: 'Growth',
    description: 'Analytics and acquisition',
    icon: TrendingUp,
    items: [
      { to: '/admin/analytics', label: 'Analytics', icon: LineChart, summary: 'Sign-ups, referrals and activity over time.' },
      { to: '/admin/acquisition', label: 'Acquisition', icon: TrendingUp, summary: 'Where new users come from.' },
    ],
  },
  {
    id: 'system',
    label: 'System',
    description: 'Settings and audit log',
    icon: Settings,
    items: [
      { to: '/admin/settings', label: 'Settings', icon: Settings, summary: 'Feature switches, limits, announcements, trust scores and data requests.' },
      { to: '/admin/audit-log', label: 'Audit log', icon: History, summary: 'Every admin action, newest first.' },
    ],
  },
]

export const ADMIN_GROUPS: AdminNavGroup[] = ALL_ADMIN_GROUPS
  .map((g) => ({ ...g, items: g.items.filter((i) => !isHiddenPath(i.to, 'admin')) }))
  .filter((g) => g.items.length > 0)

export function adminItemForPath(pathname: string): AdminNavItem | undefined {
  for (const g of ADMIN_GROUPS) {
    const item = g.items.find((i) => pathname === i.to || pathname.startsWith(i.to + '/'))
    if (item) return item
  }
  return undefined
}

export function adminGroupForPath(pathname: string): AdminNavGroup | undefined {
  return ADMIN_GROUPS.find((g) => g.items.some((i) => pathname === i.to || pathname.startsWith(i.to + '/')))
}
