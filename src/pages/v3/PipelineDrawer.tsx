import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import * as Dialog from '@radix-ui/react-dialog'
import { toast } from 'sonner'
import { useApp } from '@/context/AppContext'
import { useMessagesPath } from '@/hooks/useMessagesPath'
import type { ReferralRequest } from '@/data/constants'
import type { RequestSide } from '@/lib/requestRows'
import { Avatar } from '@/components/v3/parts'
import { ResumeInline } from '@/components/v3/ResumeInline'
import { RequestDetails } from './RequestDetails'

export type DrawerTab = 'summary' | 'thread' | 'resume'
const MESSAGE_MAX = 2000

export function PipelineDrawer({ r, side, otherId, otherName, state, tab, onTab, resume, onClose }: {
  r: ReferralRequest
  side: RequestSide
  otherId: string | undefined
  otherName: string
  state: string
  tab: DrawerTab
  onTab: (tab: DrawerTab) => void
  resume?: { url: string; name: string } | null
  onClose: () => void
}) {
  const { conversations, startConversation, sendMessage, markConversationRead } = useApp()
  const messagesPath = useMessagesPath()
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const end = useRef<HTMLDivElement | null>(null)
  const conv = useMemo(() => (otherId ? conversations.find((c) => c.otherUserId === otherId) : undefined), [conversations, otherId])
  const count = conv?.messages.length ?? 0
  const unread = conv?.unread ?? 0
  const name = otherName || (side === 'asked' ? 'the referrer' : 'the candidate')

  useEffect(() => {
    if (tab !== 'thread') return
    end.current?.scrollIntoView({ block: 'end' })
    if (conv && unread > 0) markConversationRead(conv.id)
  }, [tab, count, unread, conv, markConversationRead])

  const send = async () => {
    const body = text.trim()
    if (!body || sending || !otherId) return
    setSending(true)
    const id = conv?.id ?? await startConversation(otherId)
    const ok = id ? await sendMessage(id, body) : false
    setSending(false)
    if (ok) setText('')
    else if (id) toast.error('That did not send. Check your connection and try again.')
  }

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <Dialog.Content aria-describedby={undefined} data-pipeline-drawer className="v3 v3-sheet-in fixed inset-x-0 bottom-0 top-12 z-50 flex flex-col rounded-t-lg border-t border-v3-edge bg-v3-surface outline-none sm:left-auto sm:right-0 sm:top-0 sm:w-[480px] sm:rounded-none sm:border-l sm:border-t-0">
          <header className="flex items-center gap-3 border-b border-v3-line px-4 py-4 sm:px-6">
            <Avatar name={name} />
            <div className="min-w-0 flex-1">
              <Dialog.Title className="t-head truncate">{r.role}</Dialog.Title>
              <p className="t-meta truncate">{side === 'asked' ? 'Asked' : 'From'} {name} · {state}</p>
            </div>
            <Dialog.Close className="btn-ghost btn-edge" aria-label="Close">Close</Dialog.Close>
          </header>

          <div className="tabs px-4 sm:px-6" role="tablist" aria-label="Request">
            <button type="button" role="tab" className="tab" aria-selected={tab === 'summary'} onClick={() => onTab('summary')}>Summary</button>
            <button type="button" role="tab" className="tab" aria-selected={tab === 'thread'} onClick={() => onTab('thread')}>Thread{unread > 0 && tab !== 'thread' ? <span className="num text-v3-accent"> {unread}</span> : null}</button>
            {resume && <button type="button" role="tab" className="tab" aria-selected={tab === 'resume'} onClick={() => onTab('resume')}>Resume</button>}
          </div>

          {tab === 'summary' && (
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 sm:px-6" role="tabpanel" aria-label="Summary">
              <RequestDetails r={r} mine={side === 'asked'} />
              {!r.note && !r.jobUrl && !r.jobRef && !r.jobDescription && side === 'asked' && <p className="t-sub mt-4">Nothing extra was sent with this request.</p>}
              {resume && <p className="mt-4"><button type="button" className="btn-secondary" onClick={() => onTab('resume')}>See the resume</button></p>}
            </div>
          )}

          {tab === 'resume' && resume && (
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 sm:px-6" role="tabpanel" aria-label="Resume">
              <ResumeInline url={resume.url} fileName={resume.name} />
            </div>
          )}

          {tab === 'thread' && (
            <>
              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6" role="tabpanel" aria-label="Thread" aria-live="polite">
                {count === 0 && <p className="t-sub">No messages yet. Say hello to {name}, or ask about the next step.</p>}
                <ul className="grid gap-2">
                  {conv?.messages.map((m) => (
                    <li key={m.id} className={m.from === 'me' ? 'justify-self-end' : 'justify-self-start'} data-from={m.from}>
                      <p className={`max-w-[18rem] whitespace-pre-line break-words rounded-lg border px-3 py-2 text-sm ${m.from === 'me' ? 'border-v3-edge bg-v3-raised text-v3-ink' : 'border-v3-line text-v3-ink'}`}>{m.kind === 'file' ? 'Sent a file. Open the full chat to see it.' : m.text}</p>
                      <p className={`t-meta mt-1 ${m.from === 'me' ? 'text-right' : ''}`}>{m.time}</p>
                    </li>
                  ))}
                </ul>
                <div ref={end} />
              </div>
              <form className="border-t border-v3-line px-4 py-3 sm:px-6" onSubmit={(e) => { e.preventDefault(); void send() }}>
                <label htmlFor="thread-text" className="sr-only">Message {name}</label>
                <div className="flex items-end gap-2">
                  <textarea id="thread-text" rows={2} maxLength={MESSAGE_MAX} className="field h-auto min-h-11 flex-1 resize-none py-2" placeholder={`Message ${name}`} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send() } }} />
                  <button type="submit" className="btn-primary" disabled={sending || !text.trim() || !otherId}>{sending ? 'Sending…' : 'Send'}</button>
                </div>
                {conv && <p className="t-meta mt-2"><Link to={`${messagesPath}?conversation=${conv.id}`} className="link">Open the full chat</Link> to send a file.</p>}
              </form>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
