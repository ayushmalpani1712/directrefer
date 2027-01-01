import { LogoMark } from '@/components/Logo'
import { Button } from '@/components/ds'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'

export function MaintenanceScreen({ message }: { message?: string }) {
  const { logout } = useApp()
  const { signOut } = useAuth()
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-sm text-center" role="status">
        <LogoMark className="mx-auto h-9" />
        <h1 className="mt-6 text-[28px] font-semibold leading-tight tracking-[-0.028em] text-foreground">We’ll be right back</h1>
        <p className="mt-2.5 text-base text-v3-mute">
          {message?.trim() || 'DirectRefer is down for maintenance. Your data is safe. Please check back soon.'}
        </p>
        <div className="mt-7 flex justify-center gap-2">
          <Button variant="secondary" onClick={() => window.location.reload()}>Try again</Button>
          <Button variant="ghost" onClick={async () => { await signOut(); logout() }}>Sign out</Button>
        </div>
      </div>
    </main>
  )
}
