import { useBusy } from '@/hooks/useBusy'
import { useState, useMemo } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import {
  Activity as ActivityIcon, Bell, Bookmark as BookmarkIcon, BookmarkCheck, CheckCheck,
  Mail, MessageSquare, Search, Send, Settings2, Info, User } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Pagination } from '@/components/ui/pagination'
import { EmptyState } from '@/components/ui-kit'
import { Button, PageHeader, SegmentedTabs } from '@/components/ds'
import { useApp } from '@/context/AppContext'
import { ROLE_ROUTE, getRoleFromPath, type AppNotification } from '@/data/constants'
import { cn } from '@/lib/utils'
import { notificationRoute } from '@/lib/notificationMapping'
import { ProfessionalCard } from '@/pages/FindProfessionals'
import { ListSkeleton } from '@/components/ui/skeleton'
import { dateGroup } from '@/lib/notificationGroups'


const ICONS: Record<string, typeof Bell> = {
  accepted: CheckCheck,
  rejected: Mail,
  declined: Mail,
  message: MessageSquare,
  view: Search,
  reminder: Bell,
  system: Info,
}

const TYPE_LABELS: Record<string, string> = {
  accepted: 'Referral',
  rejected: 'Referral',
  declined: 'Referral',
  referral_submitted: 'Referral',
  application_submitted: 'Referral',
  closed: 'Referral',
  message: 'Message',
  view: 'System',
  reminder: 'System',
  system: 'System',
}

function getRelativeTime(timeStr: string): string {
  const lower = timeStr.toLowerCase().trim()
  if (lower.includes('just now') || lower.includes('seconds ago')) return 'Just now'
  const minMatch = lower.match(/(\d+)\s*min/)
  if (minMatch) return `${minMatch[1]} min ago`
  const hrMatch = lower.match(/(\d+)\s*hour/)
  if (hrMatch) return `${hrMatch[1]} hr ago`
  const dayMatch = lower.match(/(\d+)\s*day/)
  if (dayMatch) {
    const d = parseInt(dayMatch[1])
    return d === 1 ? 'Yesterday' : `${d} days ago`
  }
  const weekMatch = lower.match(/(\d+)\s*week/)
  if (weekMatch) {
    const w = parseInt(weekMatch[1])
    return w === 1 ? '1 week ago' : `${w} weeks ago`
  }
  return timeStr
}

const PAGE_SIZE = 8

const DATE_ORDER = ['Today', 'Yesterday', 'This Week', 'Earlier']

function groupNotifications(notifications: AppNotification[]) {
  const groups: Record<string, AppNotification[]> = {}
  for (const n of notifications) {
    const group = dateGroup(n.time)
    if (!groups[group]) groups[group] = []
    groups[group].push(n)
  }
  return DATE_ORDER.filter(g => groups[g]?.length).map(g => ({ label: g, items: groups[g] }))
}

export function NotificationsPage() {
  const { notifications, markNotificationRead, markAllNotificationsRead, loading, role } = useApp()
  const marking = useBusy()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const prefix = ROLE_ROUTE[getRoleFromPath(pathname) ?? role]
  const [filter, setFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [page, setPage] = useState(1)

  const shown = useMemo(() => {
    let result = filter === 'all' ? notifications : filter === 'unread' ? notifications.filter((n) => !n.read) : notifications.filter((n) => n.type === filter || (filter === 'rejected' && (n.type as string) === 'declined'))
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter((n) => n.title.toLowerCase().includes(q) || n.description.toLowerCase().includes(q))
    }
    return result
  }, [notifications, filter, searchQuery])

  const totalPages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE))
  const paginated = shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const groups = useMemo(() => groupNotifications(paginated), [paginated])
  const unreadCount = notifications.filter((n) => !n.read).length

  if (loading) return <ListSkeleton count={5} />

  return (
    <div className="space-y-6">
      <PageHeader
        className="mb-0 md:mb-0"
        inBar
        title="Notifications"
        description={`${unreadCount} unread`}
        actions={<>
          <Button variant="secondary" size="sm" loading={marking.busy} disabled={unreadCount === 0} onClick={() => marking.run(() => markAllNotificationsRead())}><CheckCheck className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> Mark all read</Button>
          <Button variant="ghost" size="icon" asChild><Link to={`${prefix}/settings`} aria-label="Notification settings" title="Notification settings"><Settings2 className="h-4.5 w-4.5" aria-hidden="true" /></Link></Button>
        </>}
      />

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={searchQuery}
          onChange={(e) => { setSearchQuery(e.target.value); setPage(1) }}
          placeholder="Search notifications"
          aria-label="Search notifications"
          className="h-11 pl-9 md:h-10"
        />
      </div>

      <SegmentedTabs
        label="Show notifications"
        tabs={[{ key: 'all', label: 'All' }, { key: 'unread', label: 'Unread' }, { key: 'accepted', label: 'Accepted' }, { key: 'rejected', label: 'Declined' }, { key: 'message', label: 'Messages' }, { key: 'system', label: 'System' }]}
        value={filter}
        onChange={(v) => { setFilter(v); setPage(1) }}
      />

      {shown.length === 0 ? (
        <EmptyState icon={Bell} title="All caught up" description="No notifications in this category right now." />
      ) : (
        <div className="space-y-8">
          {groups.map((group) => (
            <section key={group.label}>
              <h2 className="text-[17px] font-semibold tracking-[-0.016em]">{group.label === 'This Week' ? 'This week' : group.label}</h2>
              <ul className="mt-3 divide-y divide-v3-line overflow-hidden rounded-xl border border-v3-line bg-card shadow-xs">
                {group.items.map((n) => {
                  const Icon = ICONS[n.type] ?? Bell
                  const deepLink = notificationRoute(n.entity_type, n.entity_id, prefix, n.type)
                  return (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => {
                          markNotificationRead(n.id)
                          if (deepLink) navigate(deepLink)
                        }}
                        className="focus-ring flex w-full items-start gap-4 px-4 py-4 text-left transition-colors hover:bg-v3-grey sm:px-5"
                      >
                        <Icon className="mt-0.5 size-5 shrink-0 text-v3-mute" aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className={cn('block text-[15px] leading-snug text-v3-ink', n.read ? 'font-medium' : 'font-semibold')}>{n.title}</span>
                          <span className="mt-0.5 block text-[15px] leading-snug text-v3-mute">{n.description}</span>
                          <span className="mt-1.5 block text-sm text-v3-mute">{TYPE_LABELS[n.type] ?? 'Other'}, {getRelativeTime(n.time)}</span>
                        </span>
                        {!n.read && <span className="shrink-0 rounded-full bg-v3-brand-soft px-2.5 py-0.5 text-[13px] font-medium text-v3-accent">New</span>}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
      )}
    </div>
  )
}

export function BookmarksPage() {
  const { visibleProfessionals: professionals, bookmarks, loading } = useApp()
  const saved = professionals.filter((p) => bookmarks.includes(p.id))

  if (loading) return <ListSkeleton count={5} />

  return (
    <div className="space-y-6">
      <PageHeader className="mb-0 md:mb-0" title="Bookmarks" description="Professionals you've saved for later" />
      {saved.length === 0 ? (
        <EmptyState
          icon={BookmarkIcon}
          title="No bookmarks yet"
          description="Save professionals while browsing and they'll show up here."
          primaryCtaLabel="Browse professionals"
          primaryCtaHref="/app/professionals"
        />
      ) : (
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]">
          {saved.map((p, i) => <ProfessionalCard key={p.id} p={p} index={i} />)}
        </div>
      )}
    </div>
  )
}

const ACT_ICON: Record<string, typeof Bell> = {
  referral: Send,
  profile: User,
  bookmark: BookmarkCheck,
  message: MessageSquare,
}

export function ActivityPage() {
  const { activity, loading } = useApp()
  if (loading) return <ListSkeleton count={5} />

  return (
    <div className="space-y-6">
      <PageHeader className="mb-0 md:mb-0" title="Activity feed" description="A timeline of everything happening on your account" />
      {activity.length === 0 ? (
        <EmptyState
          icon={ActivityIcon}
          title="No activity yet"
          description="Your referral activity will appear here as you send requests and interact with professionals."
        />
      ) : (
        <ol className="divide-y divide-v3-line overflow-hidden rounded-xl border border-v3-line bg-card shadow-xs">
          {activity.map((a) => {
            const Icon = ACT_ICON[a.kind] ?? User
            return (
              <li key={a.id} className="flex items-start gap-4 px-4 py-4 sm:px-5">
                <Icon className="mt-0.5 size-5 shrink-0 text-v3-mute" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] leading-snug">{a.text}</p>
                  <p className="mt-1 text-sm text-v3-mute">{a.time}</p>
                </div>
              </li>
            )
          })}
        </ol>
      )}
      <p className="text-sm text-v3-mute">Activity is kept for 90 days. You can export your data in Settings.</p>
    </div>
  )
}
