import { useState } from 'react'
import { toast } from 'sonner'
import { profileUrl } from '@/data/constants'
import { shareLinks } from '@/lib/currentJob'

export function ShareReferrer({ id, slug, company }: { id: string; slug?: string; company: string }) {
  const [copied, setCopied] = useState(false)
  const links = shareLinks(profileUrl('professional', id, slug), company)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${links.text} ${links.url}`)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      toast.error('Could not copy. Press and hold the link to copy it.')
    }
  }
  return (
    <div data-share-referrer>
      <p className="t-strong">Tell people you can refer them</p>
      <p className="t-sub mt-1">More people ask when you share your link. You still choose who to accept.</p>
      <p className="t-meta mt-3 break-all">{links.url}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn-secondary" onClick={copy}>{copied ? 'Copied' : 'Copy link'}</button>
        <a className="btn-secondary" href={links.linkedin} target="_blank" rel="noopener noreferrer">Share on LinkedIn</a>
        <a className="btn-secondary" href={links.whatsapp} target="_blank" rel="noopener noreferrer">Share on WhatsApp</a>
      </div>
    </div>
  )
}
