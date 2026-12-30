import { useState } from 'react'
import { toast } from 'sonner'
import { Button, Field, Surface, TextInput } from '@/components/ds'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { saveShowOnFind } from '@/lib/profileSettings'
import { CompanyPicker, type CompanyValue } from '@/components/CompanyPicker'
import { domainFromEmail } from '@/lib/companyLookup'

export function StartReferring() {
  const { professionals, updateProfessional, toggleProfessionalOpenForReferrals } = useApp()
  const { user } = useAuth()
  const me = professionals.find((p) => p.id === user?.id)
  const [picked, setPicked] = useState<CompanyValue>({ name: me?.company ?? '', domain: me?.companyDomain ?? null })
  const company = picked.name
  const [title, setTitle] = useState(me?.designation ?? '')
  const [busy, setBusy] = useState(false)
  const [tried, setTried] = useState(false)
  const companyError = tried && !company.trim() ? 'Enter the company you work at.' : null
  const titleError = tried && !title.trim() ? 'Enter your job title.' : null

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (!user?.id || !company.trim() || !title.trim() || busy) return
    setBusy(true)
    try {
      const saved = await updateProfessional(user.id, { company: company.trim(), companyDomain: picked.domain, designation: title.trim() })
      const opened = saved && await toggleProfessionalOpenForReferrals(true)
      if (!opened) {
        toast.error('Could not save. Please try again.')
        return
      }
      await saveShowOnFind(user.id, true)
      toast.success('You are open to referrals')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Surface as="section" padding="lg" className="mx-auto w-full max-w-lg">
      <h2 className="font-display text-lg font-semibold tracking-tight">Start giving referrals</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        Tell us where you work. That is all. No work email and no documents.
      </p>
      <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
        <Field label="Company" error={companyError}>
          {(control) => <CompanyPicker id={control.id} aria-describedby={control['aria-describedby']} aria-invalid={control['aria-invalid']} value={picked} onChange={setPicked} emailDomain={domainFromEmail(user?.email)} placeholder="Where you work now" />}
        </Field>
        <Field label="Job title" error={titleError}>
          {(control) => <TextInput {...control} value={title} onChange={(e) => setTitle(e.target.value)} autoComplete="organization-title" maxLength={120} placeholder="For example: Software Engineer" />}
        </Field>
        <Button type="submit" loading={busy} className="w-full">Start giving referrals</Button>
      </form>
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        People looking for a referral at your company can find you and send a request. You choose which ones to accept, and you can pause any time from your profile.
      </p>
    </Surface>
  )
}
