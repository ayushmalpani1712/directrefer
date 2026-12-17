import {
  Activity, Bell, Bookmark, Briefcase, ClipboardList, FileText, Inbox, LayoutDashboard,
  LineChart, MessageSquare, Search, Send, Shield, User, Users, BadgeCheck, Building2,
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
}

export function navFor(role: Role, counts: NavCounts): { primary: NavItem[]; more: NavItem[]; groups?: NavGroup[] } {
  const nav = fullNavFor(role, counts)
  const keep = (i: NavItem) => !isHiddenPath(i.href, role)
  return { ...nav, primary: nav.primary.filter(keep), more: nav.more.filter(keep) }
}

function fullNavFor(role: Role, counts: NavCounts): { primary: NavItem[]; more: NavItem[]; groups?: NavGroup[] } {
  const prefix = ROLE_ROUTE[role]
  const messages: NavItem = { label: 'Messages', href: getMessagesPath(role), icon: MessageSquare, badge: counts.unreadMessages || undefined }

  if (role === 'admin') {
    return {
      primary: [],
      more: [],
      groups: ADMIN_GROUPS.map((g) => ({ label: g.label, items: g.items.map((i) => ({ label: i.label, href: i.to, icon: i.icon })) })),
    }
  }

  if (role === 'student') {
    return {
      primary: [
        { label: 'Dashboard', short: 'Home', href: '/job-seeker/dashboard', icon: LayoutDashboard },
        { label: 'Find professionals', short: 'Find', href: '/job-seeker/professionals', icon: Search },
        { label: 'My referrals', short: 'Referrals', href: '/job-seeker/referrals', icon: Send, badge: counts.pendingRequests || undefined, match: ['/job-seeker/request-referral'] },
        { label: 'Jobs', href: '/job-seeker/browse-jobs', icon: Briefcase, match: ['/jobs'] },
        messages,
      ],
      more: [
        { label: 'Profile', href: '/job-seeker/profile', icon: User },
        { label: 'Companies', href: '/job-seeker/companies', icon: Building2 },
        { label: 'Applications', href: '/job-seeker/applications', icon: FileText, match: ['/job-seeker/screening', '/job-seeker/screening-results'] },
        { label: 'Job alerts', href: '/job-seeker/job-alerts', icon: Bell },
        { label: 'Bookmarks', href: `${prefix}/bookmarks`, icon: Bookmark },
        { label: 'Activity', href: `${prefix}/activity`, icon: Activity },
        { label: 'Analytics', href: `${prefix}/analytics`, icon: LineChart },
      ],
    }
  }

  if (role === 'professional') {
    return {
      primary: [
        { label: 'Dashboard', short: 'Home', href: '/professional/dashboard', icon: LayoutDashboard },
        { label: 'Referral requests', short: 'Requests', href: '/professional/referrals', icon: Inbox, badge: counts.pendingRequests || undefined },
        messages,
        { label: 'Find candidates', short: 'Talent', href: '/professional/talent', icon: Users },
      ],
      more: [
        { label: 'Profile', href: '/professional/profile', icon: User },
        { label: 'Find professionals', href: '/professional/professionals', icon: Search },
        { label: 'Companies', href: '/professional/companies', icon: Building2 },
        { label: 'Jobs', href: '/professional/browse-jobs', icon: Briefcase },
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

export function bottomNavFor(role: Role, counts: NavCounts): NavItem[] {
  if (role === 'admin') {
    return [
      { label: 'Overview', href: '/admin/overview', icon: LayoutDashboard },
      { label: 'Users', href: '/admin/users', icon: Users },
      { label: 'Approvals', href: '/admin/approvals', icon: BadgeCheck },
      { label: 'Referrals', href: '/admin/referrals', icon: Send },
      { label: 'Trust', href: '/admin/screening', icon: Shield },
    ].filter((i) => !isHiddenPath(i.href, 'admin'))
  }
  const { primary } = navFor(role, counts)
  if (role === 'professional') {
    return [...primary, { label: 'Profile', href: '/professional/profile', icon: User }]
  }
  return primary.slice(0, 5)
}

export function isNavActive(item: NavItem, pathname: string): boolean {
  return [item.href, ...(item.match ?? [])].some((href) => pathname === href || pathname.startsWith(href + '/'))
}
