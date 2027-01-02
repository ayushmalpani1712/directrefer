import {
  Bell, Bookmark, Briefcase, Building2, CircleQuestionMark, ClipboardList, FileText, Inbox,
  LayoutDashboard, LineChart, MessageSquare, Search, Send, Settings, Trophy, Users,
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
  more?: NavItem[]
}

export function groupItems(group: NavGroup): NavItem[] {
  return [...group.items, ...(group.more ?? [])]
}

export interface NavCounts {
  pendingRequests: number
  unreadMessages: number
  receivedWaiting?: number
  unreadNotifications?: number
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

export interface SideNav {
  top: NavItem[]
  groups: NavGroup[]
  foot: NavItem[]
}

export function sideNavFor(role: Role, counts: NavCounts, options: NavOptions = {}): SideNav {
  const nav = fullSideNavFor(role, counts, options)
  const keep = (i: NavItem) => !isHiddenPath(i.href, role)
  return {
    top: nav.top.filter(keep),
    groups: nav.groups.map((g) => ({ ...g, items: g.items.filter(keep), more: g.more?.filter(keep) })).filter((g) => groupItems(g).length > 0),
    foot: nav.foot.filter(keep),
  }
}

function fullSideNavFor(role: Role, counts: NavCounts, options: NavOptions): SideNav {
  const prefix = ROLE_ROUTE[role]
  const messages: NavItem = { label: 'Messages', href: getMessagesPath(role), icon: MessageSquare, badge: counts.unreadMessages || undefined }
  const notifications: NavItem = { label: 'Notifications', href: `${prefix}/notifications`, icon: Bell, match: ['/notifications'], badge: counts.unreadNotifications || undefined }
  const help: NavItem = { label: 'Help', href: `${prefix}/help`, icon: CircleQuestionMark, match: ['/help'] }

  if (role === 'admin') {
    return {
      top: [],
      groups: ADMIN_GROUPS.map((g) => ({ label: g.label, items: g.items.map((i) => ({ label: i.label, href: i.to, icon: i.icon })) })),
      foot: [messages, { ...notifications, match: undefined }, help],
    }
  }

  const foot: NavItem[] = [{ label: 'Settings', href: `${prefix}/settings`, icon: Settings, match: ['/settings'] }, help]

  if (role === 'individual') {
    const requestsToMe: NavItem = { label: 'Requests to me', href: '/app/requests', icon: Inbox, badge: counts.receivedWaiting || undefined }
    const topReferrers: NavItem = { label: 'Top referrers', href: '/app/top-referrers', icon: Trophy }
    const referring = options.candidates === true
    return {
      top: [{ label: 'Home', href: '/app/dashboard', icon: LayoutDashboard }, messages, notifications],
      groups: [
        {
          label: 'Get a referral',
          items: [
            { label: 'Find professionals', short: 'Find', href: '/app/professionals', icon: Search, match: ['/app/request-referral', '/professionals'] },
            { label: 'My requests', short: 'Requests', href: '/app/referrals', icon: Send },
          ],
          more: [
            { label: 'Companies', href: '/app/companies', icon: Building2, match: ['/company'] },
            { label: 'Jobs', href: '/app/browse-jobs', icon: Briefcase, match: ['/jobs'] },
            { label: 'Job applications', href: '/app/applications', icon: FileText, match: ['/app/screening', '/app/screening-results'] },
            { label: 'Job alerts', href: '/app/job-alerts', icon: Bell },
            { label: 'Saved', href: '/app/bookmarks', icon: Bookmark, match: ['/bookmarks'] },
            ...(referring ? [] : [topReferrers]),
          ],
        },
        {
          label: 'Give a referral',
          items: referring
            ? [requestsToMe, { label: 'Candidates', href: '/app/talent', icon: Users, match: ['/job-seekers'] }, topReferrers]
            : [...(counts.receivedWaiting ? [requestsToMe] : []), { label: 'Start referring', href: '/app/talent', icon: Users, match: ['/job-seekers'] }],
        },
      ],
      foot,
    }
  }

  if (role === 'recruiter' && RECRUITER_VISIBLE) {
    return {
      top: [{ label: 'Dashboard', short: 'Home', href: '/recruiter/dashboard', icon: LayoutDashboard }, messages, notifications],
      groups: [
        {
          label: 'Hiring',
          items: [
            { label: 'Jobs', href: '/recruiter/jobs', icon: Briefcase, match: ['/jobs'] },
            { label: 'Screening', href: '/recruiter/screening', icon: ClipboardList },
            { label: 'Talent', href: '/recruiter/talent', icon: Users, match: ['/job-seekers'] },
            { label: 'Analytics', href: '/recruiter/analytics', icon: LineChart },
          ],
        },
        { label: 'Company', items: [{ label: 'Company profile', href: '/recruiter/profile', icon: Building2 }] },
      ],
      foot,
    }
  }

  return { top: [], groups: [], foot }
}

const BOTTOM: Partial<Record<Role, string[]>> = {
  individual: ['/app/dashboard', '/app/professionals', '/app/referrals', '/app/messages'],
  recruiter: ['/recruiter/dashboard', '/recruiter/jobs', '/recruiter/talent', '/recruiter/messages'],
  admin: ['/admin/overview', '/admin/users', '/admin/referrals', '/admin/growth'],
}

function allItems(nav: SideNav): NavItem[] {
  return [...nav.top, ...nav.groups.flatMap(groupItems), ...nav.foot]
}

export function bottomNavFor(role: Role, counts: NavCounts, options: NavOptions = {}): NavItem[] {
  const items = allItems(sideNavFor(role, counts, options))
  return (BOTTOM[role] ?? [])
    .map((href) => items.find((i) => i.href === href))
    .filter((i): i is NavItem => Boolean(i))
    .map((i) => {
      if (i.href === '/admin/users') return { ...i, label: 'People', match: ['/admin/approvals', '/admin/moderation'] }
      if (i.href === '/admin/growth') return { ...i, label: 'Numbers', match: ['/admin/visitors', '/admin/time-spent'] }
      return i
    })
}

export function moreNavFor(role: Role, counts: NavCounts, options: NavOptions = {}): NavGroup[] {
  const shown = new Set(BOTTOM[role] ?? [])
  const nav = sideNavFor(role, counts, options)
  const rest = (items: NavItem[]) => items.filter((i) => !shown.has(i.href))
  return [...nav.groups.map((g) => ({ label: g.label, items: rest(groupItems(g)) })), { label: 'Account', items: rest([...nav.top, ...nav.foot]) }].filter((g) => g.items.length > 0)
}

export function isNavActive(item: NavItem, pathname: string): boolean {
  return [item.href, ...(item.match ?? [])].some((href) => pathname === href || pathname.startsWith(href + '/'))
}
