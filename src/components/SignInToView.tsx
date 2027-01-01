import { useEffect } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ds'
import { applyHead } from '@/lib/applyHead'

export function SignInToView() {
  useEffect(() => {
    applyHead({ title: 'Sign in to view this profile | DirectRefer', description: 'This profile is visible to signed-in members only.', robots: 'noindex, follow', pathname: window.location.pathname })
  }, [])

  return (
    <div className="mx-auto flex min-h-[50vh] max-w-xl flex-col justify-center py-10">
      <h1 className="text-[clamp(1.75rem,1.4rem+1.4vw,2.5rem)] font-semibold leading-[1.1] tracking-[-0.032em]">Sign in to view this profile</h1>
      <p className="mt-3 text-v3-mute">
        Profiles like this one are only shown to signed-in members.
      </p>
      <div className="mt-7 flex flex-col gap-3 sm:flex-row">
        <Button asChild>
          <Link to="/login">Sign in</Link>
        </Button>
        <Button variant="secondary" asChild>
          <Link to="/">Back to home</Link>
        </Button>
      </div>
    </div>
  )
}
