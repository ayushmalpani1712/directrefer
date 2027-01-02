import { useState } from 'react'
import { toast } from 'sonner'
import { Button, Surface } from '@/components/ds'
import { ShareReferrer } from '@/components/ShareReferrer'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { useStartReferring } from '@/hooks/useStartReferring'
import { currentJob, latestJob } from '@/lib/currentJob'

const KEY = 'dr_can_refer_dismissed'

function dismissed(): boolean {
  try {
    return window.localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function CanYouRefer() {
  const { professionals, student, loading } = useApp()
  const { user } = useAuth()
  const { start, busy } = useStartReferring()
  const [hidden, setHidden] = useState(dismissed)
  const [done, setDone] = useState(false)
  const me = professionals.find((p) => p.id === user?.id)
  const current = currentJob(student.experience)
  const job = current ?? latestJob(student.experience)

  if (done && user?.id) {
    return (
      <Surface as="section" data-can-refer="done">
        <p className="text-sm text-muted-foreground">You are open to referrals at {job?.company}.</p>
        <div className="mt-3"><ShareReferrer id={user.id} slug={me?.slug} company={job?.company ?? ''} /></div>
      </Surface>
    )
  }
  if (loading || hidden || !user?.id || !job || me?.openForReferrals) return null

  const later = () => {
    setHidden(true)
    try {
      window.localStorage.setItem(KEY, '1')
    } catch {
      return
    }
  }
  const yes = async () => {
    if (await start({ company: job.company, title: job.title })) setDone(true)
    else toast.error('Could not save. Please try again.')
  }

  return (
    <Surface as="section" className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between" data-can-refer="ask">
      <div className="min-w-0">
        <h2 className="font-display text-base font-semibold">{current ? `Can you refer people at ${job.company}?` : `Do you work at ${job.company} now?`}</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{current ? `Your profile says you work there as ${job.title}.` : `Your profile lists ${job.title} there. If you still work there, you can refer people.`} Say yes and people can ask you for a referral. You choose who to accept, and you can pause any time.</p>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button loading={busy} onClick={yes}>{current ? 'Yes, I can refer' : 'Yes, I work there'}</Button>
        <Button variant="ghost" onClick={later}>Not now</Button>
      </div>
    </Surface>
  )
}
