import { useId, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ds'
import { Checkbox } from '@/components/ui/checkbox'
import { LogoMark } from '@/components/Logo'
import { useBusy } from '@/hooks/useBusy'

export function ConsentScreen({ onAccept, onSignOut }: { onAccept: () => Promise<boolean>; onSignOut: () => void }) {
  const [agreed, setAgreed] = useState(false)
  const [failed, setFailed] = useState(false)
  const { busy, run } = useBusy()
  const boxId = useId()

  const submit = () => run(async () => {
    setFailed(false)
    const ok = await onAccept()
    if (!ok) setFailed(true)
  })

  return (
    <main className="flex min-h-dvh items-center justify-center bg-v3-grey px-4 py-10">
      <div className="surface w-full max-w-[460px] rounded-2xl p-6 sm:p-9">
        <LogoMark className="h-8" />
        <h1 className="mt-6 text-2xl font-semibold leading-tight tracking-[-0.025em] text-v3-ink">One thing before you continue</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-v3-mute">
          Please confirm your age and that you agree to how DirectRefer works. We ask once and keep a record of your answer.
        </p>

        <div className="mt-6 flex items-start gap-3">
          <Checkbox id={boxId} checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} className="mt-0.5" />
          <label htmlFor={boxId} className="text-sm leading-relaxed text-foreground">
            I am 18 or older and I agree to the{' '}
            <Link to="/terms" target="_blank" rel="noopener" className="tap-target focus-ring rounded text-primary underline underline-offset-2">Terms</Link>{' '}and{' '}
            <Link to="/privacy" target="_blank" rel="noopener" className="tap-target focus-ring rounded text-primary underline underline-offset-2">Privacy Policy</Link>.
          </label>
        </div>

        {failed && (
          <p role="alert" className="mt-4 text-sm text-destructive">We could not save your answer. Check your connection and try again.</p>
        )}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
          <Button onClick={submit} disabled={!agreed} loading={busy}>Continue</Button>
          <Button variant="ghost" onClick={onSignOut} disabled={busy}>Sign out</Button>
        </div>
      </div>
    </main>
  )
}
