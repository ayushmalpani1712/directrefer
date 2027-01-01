import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Menu, X } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'

const LINKS = [
  { to: '/app/professionals', label: 'Find professionals' },
  { to: '/referral-jobs', label: 'Referral jobs' },
  { to: '#how-it-works', label: 'How it works' },
  { to: '#trust', label: 'Why trust it' },
  { to: '/guides', label: 'Guides' },
]

export function PublicBrand({ dark }: { dark?: boolean }) {
  return (
    <Link to="/" className="brand" aria-label="DirectRefer home">
      <img src={dark ? '/logo-emblem-dark.webp' : '/logo-emblem.webp'} width={512} height={385} alt="" />
      <span>DirectRefer</span>
    </Link>
  )
}

export function PublicHeader() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      menu.current?.querySelector('button')?.focus()
    }
    const onPointer = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  const links = LINKS.map((l) => (
    <li key={l.to}>
      {l.to.startsWith('#')
        ? <a href={pathname === '/' ? l.to : `/${l.to}`} onClick={() => setOpen(false)}>{l.label}</a>
        : <Link to={l.to} viewTransition onClick={() => setOpen(false)}>{l.label}</Link>}
    </li>
  ))

  return (
    <header className="top">
      <div className="in">
        <PublicBrand />
        <nav className="top__links" aria-label="Main"><ul>{links}</ul></nav>
        <div className="top__end">
          {user ? (
            <Link className="btn" to="/dashboard">Go to dashboard</Link>
          ) : (
            <>
              <Link className="top__in" to="/login">Sign in</Link>
              <Link className="btn" to="/login?mode=signup">Create account</Link>
            </>
          )}
          <div className="menu" ref={menu}>
            <button type="button" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
              {open ? <X className="icon" strokeWidth={1.75} aria-hidden /> : <Menu className="icon" strokeWidth={1.75} aria-hidden />}
            </button>
            {open && (
              <ul>
                {links}
                {!user && <li><Link to="/login" onClick={() => setOpen(false)}>Sign in</Link></li>}
              </ul>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
