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
    id: 'home',
    label: 'Home',
    description: 'What needs you today',
    icon: LayoutDashboard,
    items: [
      { to: '/admin/overview', label: 'Home', icon: LayoutDashboard, summary: 'What needs you today, and the main numbers.' },
    ],
  },
  {
    id: 'people',
    label: 'People',
    description: 'Accounts, checks and reports',
    icon: Users,
    items: [
      { to: '/admin/users', label: 'All people', icon: Users, summary: 'Find a person, edit their profile, suspend or restore their account.' },
      { to: '/admin/approvals', label: 'Approvals', icon: BadgeCheck, summary: 'Work checks and role changes waiting for your yes or no.' },
      { to: '/admin/moderation', label: 'Reports', icon: Flag, summary: 'Complaints from users and what was done about them.' },
      { to: '/admin/incentives', label: 'Rewards', icon: Coins, summary: 'Approve or reject referral rewards. Each decision is logged.' },
      { to: '/admin/screening', label: 'Screening', icon: ClipboardList, summary: 'Screening attempts waiting for review.' },
      { to: '/admin/scoring', label: 'Scoring', icon: Star, summary: 'Score candidate answers against each rubric.' },
    ],
  },
  {
    id: 'referrals',
    label: 'Referrals',
    description: 'Every referral request',
    icon: Send,
    items: [
      { to: '/admin/referrals', label: 'Referrals', icon: Send, summary: 'Every referral request and where it stands.' },
    ],
  },
  {
    id: 'numbers',
    label: 'Numbers',
    description: 'Growth, visitors and time spent',
    icon: TrendingUp,
    items: [
      { to: '/admin/growth', label: 'Growth', icon: TrendingUp, summary: 'Sign-ups, profiles, returning people and referrals, with a plain note under each number.' },
      { to: '/admin/visitors', label: 'Visitors', icon: Activity, summary: 'Who opens the site, which pages they use, how they arrive and where they get stuck.' },
      { to: '/admin/time-spent', label: 'Time spent', icon: Clock, summary: 'How long people actively use DirectRefer, by day, page, role and device.' },
      { to: '/admin/analytics', label: 'Analytics', icon: LineChart, summary: 'Sign-ups, referrals and activity over time.' },
      { to: '/admin/acquisition', label: 'Acquisition', icon: TrendingUp, summary: 'Where new users come from.' },
    ],
  },
  {
    id: 'more',
    label: 'More',
    description: 'Invites, switches and history',
    icon: Settings,
    items: [
      { to: '/admin/outreach', label: 'Invite people', icon: Megaphone, summary: 'Countable links and ready messages for inviting professionals.' },
      { to: '/admin/settings', label: 'Site settings', icon: Settings, summary: 'Feature switches, limits, announcements, trust scores and data requests.' },
      { to: '/admin/audit-log', label: 'Admin history', icon: History, summary: 'Every admin action, newest first.' },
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
