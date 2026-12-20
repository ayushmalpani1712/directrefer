import { useCallback, useEffect, useMemo, useState } from 'react'
import { Copy, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ds'
import { ProfileSection, ProfileSheet } from '@/components/profile/ProfileShell'
import { Empty, Hint } from '@/pages/admin/Visitors'
import { fetchGrowthStats, type GrowthResult } from '@/lib/admin/growthStats'
import { CHANNELS, OUTREACH_RULES, campaignLink, campaignSlug, outreachMessages, trackedAs } from '@/lib/admin/outreach'
import { cn } from '@/lib/utils'

const ORIGIN = 'https://www.directrefer.in'

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(`${what} copied`)
  } catch {
    toast.error('Could not copy. Select the text and copy it by hand.')
  }
}

export default function Outreach() {
  const [channelId, setChannelId] = useState(CHANNELS[0].id)
  const [campaign, setCampaign] = useState('')
  const [result, setResult] = useState<GrowthResult | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setResult(await fetchGrowthStats())
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const channel = CHANNELS.find((c) => c.id === channelId) ?? CHANNELS[0]
  const link = useMemo(() => campaignLink(ORIGIN, channel, campaign), [channel, campaign])
  const messages = useMemo(() => outreachMessages(link), [link])
  const campaigns = result?.status === 'ok' ? result.data.campaigns ?? null : null

  return (
    <div className="space-y-6">
      <p className="max-w-[75ch] text-[13px] leading-relaxed text-muted-foreground">
        Nothing on this page sends anything. It gives you a link that can be counted and the words to send with it. You send each message yourself.
      </p>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <ProfileSheet>
            <ProfileSection title="1. Make a link for this batch">
              <Hint>Pick where you will send it and give the batch a short name. Each batch gets its own line in the results.</Hint>
              <div role="group" aria-label="Where you will send it" className="flex flex-wrap gap-1.5">
                {CHANNELS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={c.id === channelId}
                    onClick={() => setChannelId(c.id)}
                    className={cn(
                      'h-9 rounded-full border px-3.5 text-[13px] font-medium transition-colors',
                      c.id === channelId
                        ? 'border-primary/40 bg-primary/10 text-foreground'
                        : 'border-[hsl(var(--surface-border))] text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              <label className="mt-4 block text-[13px] font-medium" htmlFor="campaign-name">Batch name</label>
              <input
                id="campaign-name"
                value={campaign}
                onChange={(e) => setCampaign(e.target.value)}
                maxLength={40}
                placeholder="e.g. Dec week 4 engineers"
                className="mt-1.5 h-10 w-full max-w-sm rounded-xl border border-[hsl(var(--surface-border))] bg-transparent px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-[hsl(var(--surface-border))] px-4 py-3">
                <code className="min-w-0 flex-1 break-all font-mono text-[13px]">{link}</code>
                <Button variant="secondary" size="sm" onClick={() => void copy(link, 'Link')}>
                  <Copy className="size-4" aria-hidden /> Copy link
                </Button>
              </div>
              <p className="mt-2 text-[13px] text-muted-foreground">
                Shows in the results as <span className="font-mono text-foreground">{trackedAs(channel, campaign)}</span>
                {campaignSlug(campaign) ? '.' : '. Add a batch name to tell batches apart.'}
              </p>
            </ProfileSection>
          </ProfileSheet>

          <ProfileSheet>
            <ProfileSection title="2. Copy a message">
              <Hint>Your link is already in each one. Replace the parts in square brackets before you send.</Hint>
              <ul className="divide-y divide-[hsl(var(--surface-border))]">
                {messages.map((m) => (
                  <li key={m.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{m.title}</p>
                        <p className="mt-0.5 text-[13px] text-muted-foreground">{m.when}</p>
                      </div>
                      <Button variant="secondary" size="sm" onClick={() => void copy(m.body, m.title)}>
                        <Copy className="size-4" aria-hidden /> Copy
                      </Button>
                    </div>
                    <p className="mt-3 whitespace-pre-wrap break-words rounded-2xl bg-[hsl(var(--surface-hover))] px-4 py-3 text-[13px] leading-relaxed">{m.body}</p>
                  </li>
                ))}
              </ul>
            </ProfileSection>
          </ProfileSheet>
        </div>

        <aside className="min-w-0 space-y-6">
          <ProfileSheet>
            <ProfileSection
              title="3. See what came back"
              action={<Button variant="ghost" size="sm" onClick={() => void load()} disabled={loading} aria-label="Refresh results"><RefreshCw className="size-4" aria-hidden /></Button>}
            >
              <Hint>Visits in the last 30 days by where they came from, and how many of those visits signed in as a professional.</Hint>
              {!result && <Empty>Loading</Empty>}
              {result && result.status !== 'ok' && <Empty>The results could not be loaded. Try Refresh.</Empty>}
              {result?.status === 'ok' && !campaigns && <Empty>Results need migration 109 in the database.</Empty>}
              {campaigns && campaigns.length === 0 && <Empty>No visits recorded yet.</Empty>}
              {campaigns && campaigns.length > 0 && (
                <ul className="divide-y divide-[hsl(var(--surface-border))]">
                  {campaigns.map((c) => (
                    <li key={c.source} className="py-3 first:pt-0 last:pb-0">
                      <p className="break-all font-mono text-[13px]">{c.source}</p>
                      <p className="mt-0.5 text-[13px] text-muted-foreground">
                        <span className="font-mono tabular-nums text-foreground">{c.visits}</span> visit{c.visits === 1 ? '' : 's'},{' '}
                        <span className="font-mono tabular-nums text-foreground">{c.signed_in}</span> signed in,{' '}
                        <span className="font-mono tabular-nums text-foreground">{c.professionals}</span> as a professional
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </ProfileSection>
          </ProfileSheet>
          <div className="space-y-2 px-1 text-xs leading-relaxed text-muted-foreground">
            <p className="font-medium text-foreground">Ground rules</p>
            {OUTREACH_RULES.map((rule) => <p key={rule}>{rule}</p>)}
            <p className="pt-2 font-medium text-foreground">What the results can miss</p>
            <p>A visit is counted every time. Someone who declines cookies and then signs in with Google is counted as a visit only, so the signed-in numbers can be lower than the truth.</p>
            <p>Complete profiles and verified professionals are on the Growth page.</p>
          </div>
        </aside>
      </div>
    </div>
  )
}
