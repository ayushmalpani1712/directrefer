import { useEffect } from 'react'
import { Link } from 'react-router'
import { Lock } from 'lucide-react'
import { Button } from '@/components/ds'
import { applyHead } from '@/lib/applyHead'

export function SignInToView() {
  useEffect(() => {
    applyHead({ title: 'Sign in to view this profile | DirectRefer', description: 'This profile is visible to signed-in members only.', robots: 'noindex, follow', pathname: window.location.pathname })
  }, [])

  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Lock className="size-5" aria-hidden />
      </div>
      <h1 className="font-display mt-4 text-2xl font-semibold">Sign in to view this profile</h1>
      <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
        Profiles like this one are only shown to signed-in members.
      </p>
      <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
        <Button asChild>
          <Link to="/login">Sign in</Link>
        </Button>
        <Button variant="secondary" asChild>
          <Link to="/">Back to home</Link>
        </Button>
      </div>
    </main>
  )
}
