import { Button } from '@/components/ds'
import { useEffect } from 'react'
import { Link } from 'react-router'
import { motion } from 'framer-motion'
import { Compass, Home, Search } from 'lucide-react'
import { applyHead } from '@/lib/applyHead'
import { trackNotFound } from '@/lib/tracker'
import { useApp } from '@/context/AppContext'
import { ROLE_ROUTE, RECRUITER_VISIBLE } from '@/data/constants'

export default function NotFound({ standalone = false }: { standalone?: boolean }) {
  const { role, viewingAs } = useApp()
  const base = ROLE_ROUTE[role === 'admin' ? viewingAs : role]

  useEffect(() => {
    trackNotFound(window.location.pathname)
  }, [])

  useEffect(() => {
    applyHead({ title: 'Page not found | DirectRefer', description: 'This page does not exist or has moved.', robots: 'noindex, follow', pathname: window.location.pathname })
  }, [])

  const Wrapper = standalone ? 'main' : 'div'
  return (
    <Wrapper className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4 }}>
        <div className="text-[64px] font-semibold leading-none tracking-tight tabular-nums text-v3-mute">
          404
        </div>
        <h1 className="font-display mt-4 text-2xl font-semibold">This page took a wrong turn</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved. Let's get you back on track.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
          <Button className="bg-primary" asChild>
            <Link to="/dashboard"><Home className="mr-1.5 h-4 w-4" /> Back to dashboard</Link>
          </Button>
          <Button variant="secondary" asChild>
            <Link to={role === 'recruiter' && RECRUITER_VISIBLE ? `${base}/talent` : `${base}/professionals`}><Search className="mr-1.5 h-4 w-4" /> {role === 'recruiter' && RECRUITER_VISIBLE ? 'Find talent' : 'Find professionals'}</Link>
          </Button>
        </div>
        <div className="mt-8 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <Compass className="h-3.5 w-3.5" /> If you believe this is a bug, <Link to="/help" className="tap-target text-primary hover:underline">let us know</Link>
        </div>
      </motion.div>
    </Wrapper>
  )
}
