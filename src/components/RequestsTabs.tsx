import { Link } from 'react-router'
import { cn } from '@/lib/utils'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'

const TAB = 'focus-ring tap-target relative flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-all'

export function RequestsTabs({ active }: { active: 'sent' | 'received' }) {
  const { requests, role, roleLoaded } = useApp()
  const { user } = useAuth()
  if (roleLoaded && role !== 'individual') return null
  const sent = requests.filter((r) => r.requesterId === user?.id).length
  const received = requests.filter((r) => r.professionalId === user?.id).length
  const items = [
    { key: 'sent' as const, label: 'Sent by me', href: '/app/referrals', count: sent },
    { key: 'received' as const, label: 'Sent to me', href: '/app/requests', count: received },
  ]
  return (
    <nav aria-label="Referral requests" className="flex min-h-[46px] items-center gap-1 rounded-lg border border-border bg-muted/50 p-1 sm:max-w-md">
      {items.map((i) => (
        <Link
          key={i.key}
          to={i.href}
          aria-current={i.key === active ? 'page' : undefined}
          className={cn(TAB, i.key === active ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}
        >
          {i.label}
          {i.count > 0 && <span className="ml-1 rounded-md border border-border px-1.5 py-0.5 text-xs font-medium tabular-nums">{i.count}</span>}
        </Link>
      ))}
    </nav>
  )
}
