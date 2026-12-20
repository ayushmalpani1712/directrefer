import { useEffect, useState } from 'react'
import { Outlet, Link, useLocation } from 'react-router'
import { ShieldCheck } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { cn } from '@/lib/utils'
import AdminNotifications from '@/components/AdminNotifications'
import { ADMIN_GROUPS, adminItemForPath } from '@/data/admin-nav'
import { EMPTY_ADMIN_QUEUE, adminQueueCount, fetchAdminQueue, type AdminQueue } from '@/lib/admin/queue'

const SECTIONS = ADMIN_GROUPS.flatMap((g) => g.items)

export default function AdminShell() {
  const { role } = useApp()
  const { pathname } = useLocation()
  const [queue, setQueue] = useState<AdminQueue>(EMPTY_ADMIN_QUEUE)
  const current = adminItemForPath(pathname)
  const isSection = Boolean(current)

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

  if (!isSection) return <Outlet />

  const title = current?.to === '/admin/overview' ? 'Admin overview' : current?.label

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-6">
      <header className="space-y-4">
        <div>
          <h1 className="text-[22px] font-semibold leading-tight tracking-tight sm:text-[25px]">{title}</h1>
          {current?.summary && <p className="mt-1.5 text-sm text-muted-foreground">{current.summary}</p>}
        </div>
        <nav aria-label="Admin sections" className="-mx-4 overflow-x-auto px-4 [-ms-overflow-style:none] [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
          <ul className="flex w-max gap-1.5 sm:w-auto sm:flex-wrap">
            {SECTIONS.map((item) => {
              const active = pathname === item.to || pathname.startsWith(item.to + '/')
              const waiting = adminQueueCount(queue, item.to)
              const Icon = item.icon
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-medium transition-colors',
                      active
                        ? 'border-primary/40 bg-primary/10 text-foreground'
                        : 'border-[hsl(var(--surface-border))] text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {item.to === '/admin/overview' ? 'Overview' : item.label}
                    {waiting > 0 && (
                      <span className="rounded-full bg-primary px-1.5 font-mono text-[11px] leading-[18px] tabular-nums text-primary-foreground" aria-label={`${waiting} waiting`}>{waiting}</span>
                    )}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
      </header>
      <AdminNotifications />
      <Outlet context={queue} />
    </div>
  )
}
