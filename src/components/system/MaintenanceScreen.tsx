import { Wrench } from 'lucide-react'
import { Button } from '@/components/ds'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'

export function MaintenanceScreen({ message }: { message?: string }) {
  const { logout } = useApp()
  const { signOut } = useAuth()
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-sm text-center" role="status">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Wrench className="h-5 w-5" aria-hidden />
        </div>
        <h1 className="mt-4 font-display text-xl font-semibold text-foreground">We’ll be right back</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {message?.trim() || 'DirectRefer is down for maintenance. Your data is safe. Please check back soon.'}
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <Button variant="secondary" onClick={() => window.location.reload()}>Try again</Button>
          <Button variant="ghost" onClick={async () => { await signOut(); logout() }}>Sign out</Button>
        </div>
      </div>
    </main>
  )
}
