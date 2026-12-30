import {
  Activity, Bell, Bookmark, Briefcase, ClipboardList, FileText, LayoutDashboard,
  LineChart, MessageSquare, Search, Send, Settings, Trophy, User, Users, Building2,
  type LucideIcon,
} from 'lucide-react'
import { ADMIN_GROUPS } from '@/data/admin-nav'
import { isHiddenPath } from '@/config/features'
import { ROLE_ROUTE, RECRUITER_VISIBLE, getMessagesPath, type Role } from '@/data/constants'

export interface NavItem {
  label: string
  short?: string
  href: string
  icon: LucideIcon
  badge?: number
  match?: string[]
}

export interface NavGroup {
  label: string
  items: NavItem[]
}

export interface NavCounts {
  pendingRequests: number
  unreadMessages: number
  receivedWaiting?: number
}

export function navCounts(requests: { status: string; professionalId: string }[], conversations: { unread: number }[], userId: string | undefined): NavCounts {
  const waiting = requests.filter((r) => r.status === 'requested' || r.status === 'under_review')
  return {
    pendingRequests: waiting.length,
    receivedWaiting: waiting.filter((r) => r.professionalId === userId).length,
    unreadMessages: conversations.reduce((a, c) => a + c.unread, 0),
  }
}

export interface NavOptions {
  candidates?: boolean
}

export function navFor(role: Role, counts: NavCounts, options: NavOptions = {}): { primary: NavItem[]; more: NavItem[]; groups?: NavGroup[] } {
  const nav = fullNavFor(role, counts, options)
  const keep = (i: NavItem) => !isHiddenPath(i.href, role)
  return { ...nav, primary: nav.primary.filter(keep), more: nav.more.filter(keep) }
}

function fullNavFor(role: Role, counts: NavCounts, options: NavOptions): { primary: NavItem[]; more: NavItem[]; groups?: NavGroup[] } {
  const prefix = ROLE_ROUTE[role]
  const messages: NavItem = { label: 'Messages', href: getMessagesPath(role), icon: MessageSquare, badge: counts.unreadMessages || undefined }

  if (role === 'admin') {
    const side = ADMIN_GROUPS.find((g) => g.id === 'more')
    return {
      primary: [],
      more: (side?.items ?? []).filter((i) => i.to !== '/admin/settings').map((i) => ({ label: i.label, href: i.to, icon: i.icon })),
      groups: ADMIN_GROUPS.filter((g) => g.id !== 'more').map((g) => ({ label: g.label, items: g.items.map((i) => ({ label: i.label, href: i.to, icon: i.icon })) })),
    }
  }

  if (role === 'individual') {
    return {
      primary: [
        { label: 'Find', href: '/app/professionals', icon: Search, match: ['/app/request-referral', ...(options.candidates ? ['/app/talent'] : [])] },
        { label: 'Companies', href: '/app/companies', icon: Building2 },
        { label: 'Pipeline', href: '/app/referrals', icon: Send, badge: (counts.receivedWaiting ?? 0) + counts.unreadMessages || undefined, match: ['/app/requests', '/app/messages'] },
        { label: 'Profile', href: '/app/profile', icon: User },
      ],
      more: [
        { label: 'Overview', href: '/app/dashboard', icon: LayoutDashboard },
        ...(options.candidates ? [] : [{ label: 'Give a referral', short: 'Refer', href: '/app/talent', icon: Users }]),
        { label: 'Top referrers', href: '/app/top-referrers', icon: Trophy },
        { label: 'Jobs', href: '/app/browse-jobs', icon: Briefcase, match: ['/jobs'] },
        { label: 'Applications', href: '/app/applications', icon: FileText, match: ['/app/screening', '/app/screening-results'] },
        { label: 'Job alerts', href: '/app/job-alerts', icon: Bell },
        { label: 'Bookmarks', href: `${prefix}/bookmarks`, icon: Bookmark },
        { label: 'Activity', href: `${prefix}/activity`, icon: Activity },
        { label: 'Analytics', href: `${prefix}/analytics`, icon: LineChart },
      ],
    }
  }

  if (role === 'recruiter' && RECRUITER_VISIBLE) {
    return {
      primary: [
        { label: 'Dashboard', short: 'Home', href: '/recruiter/dashboard', icon: LayoutDashboard },
        { label: 'Jobs', href: '/recruiter/jobs', icon: Briefcase },
        { label: 'Screening', href: '/recruiter/screening', icon: ClipboardList },
        { label: 'Talent', href: '/recruiter/talent', icon: Users },
        messages,
      ],
      more: [
        { label: 'Company profile', href: '/recruiter/profile', icon: User },
        { label: 'Activity', href: `${prefix}/activity`, icon: Activity },
        { label: 'Analytics', href: `${prefix}/analytics`, icon: LineChart },
      ],
    }
  }

  return { primary: [], more: [] }
}

export function bottomNavFor(role: Role, counts: NavCounts, options: NavOptions = {}): NavItem[] {
  if (role === 'admin') {
    return [
      { label: 'Home', href: '/admin/overview', icon: LayoutDashboard },
      { label: 'People', href: '/admin/users', icon: Users, match: ['/admin/approvals', '/admin/moderation'] },
      { label: 'Referrals', href: '/admin/referrals', icon: Send },
      { label: 'Numbers', href: '/admin/growth', icon: LineChart, match: ['/admin/visitors', '/admin/time-spent'] },
      { label: 'More', href: '/admin/settings', icon: Settings, match: ['/admin/outreach', '/admin/audit-log'] },
    ].filter((i) => !isHiddenPath(i.href, 'admin'))
  }
  return navFor(role, counts, options).primary.slice(0, 5)
}

export function isNavActive(item: NavItem, pathname: string): boolean {
  return [item.href, ...(item.match ?? [])].some((href) => pathname === href || pathname.startsWith(href + '/'))
}
