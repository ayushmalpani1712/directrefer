import { useEffect, useState } from 'react'
import { Outlet, Link, useLocation } from 'react-router'
import { ShieldCheck } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { cn } from '@/lib/utils'
import AdminNotifications from '@/components/AdminNotifications'
import { adminGroupForPath, adminItemForPath } from '@/data/admin-nav'
import { EMPTY_ADMIN_QUEUE, adminQueueCount, fetchAdminQueue, type AdminQueue } from '@/lib/admin/queue'

const pill = 'focus-ring -mb-px inline-flex h-11 items-center gap-2 whitespace-nowrap border-b-2 text-[15px] font-medium transition-colors'
const pillOn = 'border-v3-ink text-v3-ink'
const pillOff = 'border-transparent text-v3-mute hover:text-v3-ink'
const scroller = '-mx-4 overflow-x-auto px-4 [-ms-overflow-style:none] [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden'

function Count({ value }: { value: number }) {
  if (value <= 0) return null
  return <span className="rounded-md bg-primary px-1.5 text-[13px] leading-[18px] tabular-nums text-primary-foreground" aria-label={`${value} waiting`}>{value}</span>
}

export default function AdminShell() {
  const { role } = useApp()
  const { pathname } = useLocation()
  const [queue, setQueue] = useState<AdminQueue>(EMPTY_ADMIN_QUEUE)
  const current = adminItemForPath(pathname)
  const group = adminGroupForPath(pathname)
  const isDetail = Boolean(current) && pathname !== current?.to

  useEffect(() => {
    if (role !== 'admin') return
    let live = true
    fetchAdminQueue().then((q) => { if (live) setQueue(q) })
    return () => { live = false }
  }, [role, pathname])

  if (role !== 'admin') {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-muted-foreground" aria-hidden />
          <h2 className="mt-4 text-lg font-semibold">Admins only</h2>
          <p className="mt-2 text-sm text-muted-foreground">Your account can’t open this page.</p>
        </div>
      </div>
    )
  }

  if (!current || !group) return <Outlet />

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-6">
      <header className="space-y-4">
        {!isDetail && (
          <div>
            <h1 className="text-[26px] font-semibold leading-[1.12] tracking-[-0.03em] sm:text-[34px]">{current.label}</h1>
            <p className="mt-2 text-base text-v3-mute">{current.summary}</p>
          </div>
        )}
        {group.items.length > 1 && !isDetail && (
          <nav aria-label={`${group.label} pages`} className={cn(scroller, 'lg:hidden')}>
            <ul className="flex w-max min-w-full gap-6 border-b border-v3-line">
              {group.items.map((item) => {
                const active = pathname === item.to || pathname.startsWith(item.to + '/')
                return (
                  <li key={item.to}>
                    <Link to={item.to} aria-current={active ? 'page' : undefined} className={cn(pill, active ? pillOn : pillOff)}>
                      {item.label}
                      <Count value={adminQueueCount(queue, item.to)} />
                    </Link>
                  </li>
                )
              })}
            </ul>
          </nav>
        )}
      </header>
      <AdminNotifications />
      <Outlet context={queue} />
    </div>
  )
}
