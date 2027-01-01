import { Button } from '@/components/ds'
import { useEffect } from 'react'
import { Link } from 'react-router'
import { PublicFrame } from '@/components/public/PublicFrame'
import { SystemMessage } from '@/components/system/SystemMessage'
import { applyHead } from '@/lib/applyHead'
import { trackNotFound } from '@/lib/tracker'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { ROLE_ROUTE, RECRUITER_VISIBLE } from '@/data/constants'

export default function NotFound({ standalone = false }: { standalone?: boolean }) {
  const { role, viewingAs } = useApp()
  const { user } = useAuth()
  const base = ROLE_ROUTE[role === 'admin' ? viewingAs : role]

  useEffect(() => {
    trackNotFound(window.location.pathname)
  }, [])

  useEffect(() => {
    applyHead({ title: 'Page not found | DirectRefer', description: 'This page does not exist or has moved.', robots: 'noindex, follow', pathname: window.location.pathname })
  }, [])

  const recruiter = role === 'recruiter' && RECRUITER_VISIBLE
  const body = (
    <SystemMessage
      title="We can’t find that page"
      actions={<>
        <Button asChild><Link to={user ? '/dashboard' : '/'}>{user ? 'Back to dashboard' : 'Go to the home page'}</Link></Button>
        <Button variant="secondary" asChild><Link to={recruiter ? `${base}/talent` : `${base}/professionals`}>{recruiter ? 'Find talent' : 'Find professionals'}</Link></Button>
      </>}
      note={<>Think this is a mistake? <Link to="/help" className="tap-target font-medium text-v3-ink underline underline-offset-[3px]">Let us know</Link>.</>}
    >
      The page you’re looking for doesn’t exist or has been moved.
    </SystemMessage>
  )
  return standalone ? <PublicFrame><div className="in">{body}</div></PublicFrame> : body
}
