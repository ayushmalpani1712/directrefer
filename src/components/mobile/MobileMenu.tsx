import { Link } from 'react-router'
import { MobileSheet } from '@/components/mobile/MobileSheet'
import { UserMenuHeader, UserMenuList } from '@/components/UserMenuItems'
import { isNavActive, moreNavFor } from '@/data/nav'
import { useShellNav } from '@/hooks/useShellNav'
import { cn } from '@/lib/utils'

export function MobileMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { navRole, counts, pathname, candidates } = useShellNav()
  const groups = moreNavFor(navRole, counts, { candidates })
  return (
    <MobileSheet open={open} onClose={onClose} title="Menu">
      <div className="px-4 pb-4">
        <UserMenuHeader onAction={onClose} />
        {groups.map((g) => (
          <nav key={g.label} aria-label={g.label} className="border-t border-v3-line py-3">
            <h3 className="px-3 pb-1 text-[13px] font-medium tracking-normal text-v3-mute">{g.label}</h3>
            <ul className="grid sm:grid-cols-2 sm:gap-x-3">
              {g.items.map((item) => {
                const active = isNavActive(item, pathname)
                return (
                  <li key={item.href}>
                    <Link
                      to={item.href}
                      viewTransition
                      onClick={onClose}
                      aria-current={active ? 'page' : undefined}
                      className={cn('focus-ring flex min-h-11 items-center gap-3 rounded-md px-3 text-[15px] font-medium active:bg-v3-raised', active && 'bg-v3-raised')}
                    >
                      <item.icon className={cn('size-[18px] shrink-0', active ? 'text-v3-brand' : 'text-v3-mute')} strokeWidth={1.75} aria-hidden />
                      <span className="min-w-0 flex-1 break-words">{item.label}</span>
                      {item.badge ? <span className="tabular text-[13px] font-semibold text-v3-mute">{item.badge}</span> : null}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </nav>
        ))}
        <div className="border-t border-v3-line pt-3">
          <UserMenuList onAction={onClose} skip={['settings', 'notifications']} />
        </div>
      </div>
    </MobileSheet>
  )
}
