import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button, Modal } from '@/components/ds'
import { Switch } from '@/components/ui/switch'
import { ProfileSection, ProfileSheet } from '@/components/profile/ProfileShell'
import { Empty, Hint } from '@/pages/admin/Visitors'
import { fetchPlatformSettings, updatePlatformSetting } from '@/lib/db'
import { fetchWinbackPreview, sendWinback, type WinbackPreview } from '@/lib/email'

const WELCOME_KEY = 'pro_welcome_email_enabled'

function people(n: number): string {
  return n === 1 ? '1 person' : `${n} people`
}

export function GrowthEmails({ sent }: { sent?: { welcome_sent: number; winback_sent: number } }) {
  const [preview, setPreview] = useState<WinbackPreview | null | undefined>(undefined)
  const [welcomeOn, setWelcomeOn] = useState<boolean | null>(null)
  const [busy, setBusy] = useState<'test' | 'send' | 'welcome' | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [reading, setReading] = useState(false)

  const load = useCallback(async () => {
    const [p, settings] = await Promise.all([fetchWinbackPreview(), fetchPlatformSettings()])
    setPreview(p)
    setWelcomeOn(WELCOME_KEY in settings ? settings[WELCOME_KEY] === true : null)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const sendTest = async () => {
    setBusy('test')
    const out = await sendWinback('test')
    setBusy(null)
    if (out?.sent) toast.success('Test sent to your own inbox')
    else toast.error('The test could not be sent')
  }

  const sendAll = async () => {
    setBusy('send')
    const out = await sendWinback('send')
    setBusy(null)
    setConfirming(false)
    if (!out) {
      toast.error('The emails could not be sent. Nothing went out.')
      return
    }
    const parts = [`${out.sent} sent`]
    if (out.skipped) parts.push(`${out.skipped} skipped`)
    if (out.failed) parts.push(`${out.failed} failed`)
    if (out.failed) toast.error(parts.join(', '))
    else toast.success(parts.join(', '))
    void load()
  }

  const toggleWelcome = async (next: boolean) => {
    setBusy('welcome')
    const ok = await updatePlatformSetting(WELCOME_KEY, next)
    setBusy(null)
    if (ok) {
      setWelcomeOn(next)
      toast.success(next ? 'Welcome email switched on' : 'Welcome email switched off')
    } else {
      toast.error('Could not change the setting')
    }
  }

  return (
    <ProfileSheet>
      <ProfileSection title="Win-back email">
        <Hint>One email to people who started a referrer profile, left out their company or job title, and have not touched it for a week. It points them to Smart fill and says their profile is hidden, not deleted. Each person gets it once. Nothing is sent until you press Send.</Hint>
        {preview === undefined && <Empty>Loading</Empty>}
        {preview === null && <Empty>The list could not be loaded. It needs migration 109 and the new site version.</Empty>}
        {preview && (
          <>
            <p className="text-sm">
              <span className="font-mono tabular-nums">{preview.eligible}</span> waiting to be sent
              {preview.already_sent > 0 && <>, <span className="font-mono tabular-nums">{preview.already_sent}</span> already handled</>}.
            </p>
            {preview.recipients.length > 0 && (
              <ul className="mt-3 divide-y divide-[hsl(var(--surface-border))] text-[13px]">
                {preview.recipients.map((r, i) => (
                  <li key={`${r.name}-${i}`} className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
                    <span className="min-w-0 truncate">{r.name || 'No name'}</span>
                    <span className="shrink-0 text-muted-foreground">
                      asked <span className="font-mono tabular-nums text-foreground">{r.asked}</span>, waiting <span className="font-mono tabular-nums text-foreground">{r.waiting}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => setReading(true)}>Read the email</Button>
              <Button variant="secondary" size="sm" loading={busy === 'test'} disabled={busy !== null} onClick={() => void sendTest()}>Send a test to me</Button>
              <Button size="sm" disabled={busy !== null || preview.eligible === 0} onClick={() => setConfirming(true)}>Send to {people(preview.eligible)}</Button>
            </div>
          </>
        )}
      </ProfileSection>

      <ProfileSection title="Welcome email">
        <Hint>Sent once to each new professional when they first sign in, with one button to complete their profile. People who joined more than 14 days ago do not get it.</Hint>
        {welcomeOn === null ? (
          <Empty>The switch appears after migration 109.</Empty>
        ) : (
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm">{welcomeOn ? 'On. New professionals get it.' : 'Off. No welcome email is sent.'}</p>
            <Switch checked={welcomeOn} disabled={busy !== null} onCheckedChange={(v) => void toggleWelcome(v)} aria-label="Welcome email for new professionals" />
          </div>
        )}
        {sent && (
          <p className="mt-3 text-[13px] text-muted-foreground">
            Sent so far: <span className="font-mono tabular-nums text-foreground">{sent.welcome_sent}</span> welcome, <span className="font-mono tabular-nums text-foreground">{sent.winback_sent}</span> win-back.
          </p>
        )}
      </ProfileSection>

      <Modal
        open={reading}
        onOpenChange={setReading}
        title={preview?.sample.subject ?? 'Win-back email'}
        description="This is the version for the first person on the list. Names and numbers change for each person."
        footer={<Button variant="secondary" onClick={() => setReading(false)}>Close</Button>}
      >
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{preview?.sample.text}</p>
      </Modal>

      <Modal
        open={confirming}
        onOpenChange={(open) => { if (busy !== 'send') setConfirming(open) }}
        title={`Send the win-back email to ${people(preview?.eligible ?? 0)}?`}
        description="This sends real emails now and cannot be undone. Each person gets it once, so pressing Send again later only reaches people who have not had it."
        footer={
          <>
            <Button variant="secondary" disabled={busy === 'send'} onClick={() => setConfirming(false)}>Cancel</Button>
            <Button loading={busy === 'send'} onClick={() => void sendAll()}>Send now</Button>
          </>
        }
      />
    </ProfileSheet>
  )
}
