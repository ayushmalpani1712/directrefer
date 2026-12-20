import { useEffect, useState } from 'react'
import { Check, Copy, Mail, Share2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Modal } from '@/components/ds'
import { createShareLink, deleteShareLink, fetchMyShareLinks, shareTargets, shareUrl, type ShareKind, type ShareLink } from '@/lib/shareLinks'

interface ShareSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  kind: ShareKind
  path: string
  title: string
  label: string
  text: string
  notice?: string
}

const LINK = 'inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[hsl(var(--surface-border))] px-4 text-sm font-medium transition-colors hover:bg-[hsl(var(--surface-hover))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30'

function opened(n: number): string {
  if (n === 0) return 'Not opened yet'
  return n === 1 ? 'Opened 1 time' : `Opened ${n} times`
}

export function ShareSheet({ open, onOpenChange, kind, path, title, label, text, notice }: ShareSheetProps) {
  const [removing, setRemoving] = useState(false)
  const [code, setCode] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [links, setLinks] = useState<ShareLink[]>([])
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) return
    let live = true
    setReady(false)
    setCode(null)
    createShareLink(kind, path, label)
      .then(async (c) => {
        const mine = c ? await fetchMyShareLinks() : []
        if (!live) return
        setCode(c)
        setLinks(mine)
        setReady(true)
      })
      .catch(() => { if (live) setReady(true) })
    return () => { live = false }
  }, [open, kind, path, label])

  const url = shareUrl(window.location.origin, path, code)
  const targets = shareTargets(url, text)
  const current = links.find((l) => l.code === code)
  const others = links.filter((l) => l.code !== code)
  const canNative = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      toast.success('Link copied')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Couldn’t copy the link.')
    }
  }

  const turnOff = async () => {
    if (!code || removing) return
    setRemoving(true)
    const ok = await deleteShareLink(code)
    setRemoving(false)
    if (ok) {
      toast.success('Link turned off. It no longer opens for anyone.')
      onOpenChange(false)
    } else {
      toast.error('Couldn’t turn the link off. Try again.')
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={code ? 'This is your personal link. We count how many people open it.' : 'Send this link to anyone.'}
    >
      <div className="space-y-5">
        <div>
          <label htmlFor="share-link" className="text-[13px] font-medium">Your link</label>
          <div className="mt-1.5 flex gap-2">
            <input
              id="share-link"
              readOnly
              value={ready ? url : 'Preparing your link'}
              onFocus={(e) => e.currentTarget.select()}
              className="h-10 min-w-0 flex-1 rounded-full border border-[hsl(var(--surface-border))] bg-transparent px-4 text-[13px] text-muted-foreground"
            />
            <Button onClick={copy} disabled={!ready}>
              {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />} Copy
            </Button>
          </div>
          {current && (
            <p className="mt-2 text-[13px] text-muted-foreground" aria-live="polite">
              <span className="font-mono tabular-nums text-foreground">{current.clicks}</span> {current.clicks === 1 ? 'person has' : 'people have'} opened this link.
            </p>
          )}
          {notice && <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{notice}</p>}
          {notice && code && (
            <button type="button" onClick={() => void turnOff()} disabled={removing} className="mt-2 text-[13px] font-medium text-primary hover:underline disabled:opacity-60">
              {removing ? 'Turning off' : 'Turn this link off'}
            </button>
          )}
        </div>

        <div>
          <p className="text-[13px] font-medium">Send it with</p>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            <a className={LINK} href={targets.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp</a>
            <a className={LINK} href={targets.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
            <a className={LINK} href={targets.x} target="_blank" rel="noopener noreferrer">X</a>
            <a className={LINK} href={targets.email}><Mail className="size-4" aria-hidden /> Email</a>
            {canNative && (
              <button type="button" className={`${LINK} col-span-2`} onClick={() => { navigator.share({ title, text, url }).catch(() => undefined) }}>
                <Share2 className="size-4" aria-hidden /> More apps
              </button>
            )}
          </div>
        </div>

        {others.length > 0 && (
          <div>
            <p className="text-[13px] font-medium">Other links you shared</p>
            <ul className="mt-1.5 max-h-44 divide-y divide-[hsl(var(--surface-border))] overflow-y-auto rounded-2xl border border-[hsl(var(--surface-border))]">
              {others.map((l) => (
                <li key={l.code} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]">
                  <span className="min-w-0 truncate">{l.label || l.path}</span>
                  <span className="shrink-0 text-muted-foreground">{opened(l.clicks)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  )
}
