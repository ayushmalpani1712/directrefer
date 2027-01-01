import { IconButton } from '@/components/ds'
import { memo, useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { validateChatFile, CHAT_FILE_ACCEPT } from '@/lib/chatFile'
import { Link, useLocation, useSearchParams } from 'react-router'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft, CheckCheck, Download, FileText, Image, Copy, MessageSquare, Paperclip, Pin, Search, Send,
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { EmptyState, GAvatar } from '@/components/ui-kit'
import { MessageIllustration } from '@/components/illustrations'
import { toast } from 'sonner'
import { usePlatformFlags } from '@/hooks/usePlatformFlags'
import { actionBlocked, PAUSED_COPY } from '@/lib/platformFlags'
import { PausedNotice } from '@/components/system/PausedNotice'
import { useApp } from '@/context/AppContext'
import { checkRateLimit, checkServerRateLimit } from '@/lib/rateLimit'
import { usePageLoading } from '@/hooks/usePageLoading'
import { cn } from '@/lib/utils'
import { needsReadMark } from '@/lib/messagesRead'
import { TWO_PANE_QUERY, conversationToAutoOpen } from '@/lib/messagesLayout'
import { MessagesSkeleton } from '@/components/ui/skeleton'
import ResumePreview from '@/components/ResumePreview'
import { supabase } from '@/lib/supabase'
import { openStoredFile, storedFileLink } from '@/lib/fileUrl'
import { useViewableFileUrl } from '@/hooks/useViewableFileUrl'
import { getRoleFromPath, profileUrl, type Conversation, type Role } from '@/data/constants'
import { useIsMobile } from '@/hooks/use-mobile'
import { formatRelativeTime } from '@/lib/relativeTime'
import { displayName, previewText } from '@/lib/displayName'
import { useAuth } from '@/context/AuthContext'
import { threadContext, type ThreadContext } from '@/lib/threadContext'
import { requestRow } from '@/lib/requestRows'

interface FileInfo {
  type: string
  name: string
  url: string
}

function parseFileContent(text: string): FileInfo | null {
  try {
    const parsed = JSON.parse(text)
    if (parsed.type === 'file' && parsed.name) return { type: 'file', name: parsed.name, url: parsed.url || '' }
  } catch { /* not JSON */ }
  return null
}

function getFileExtension(name: string): string {
  return (name.split('.').pop() || '').toLowerCase()
}

function isImageFile(name: string): boolean {
  return /\.(jpg|jpeg|png|gif|webp|svg|bmp)$/i.test(name)
}

function isPdfFile(name: string): boolean {
  return /\.pdf$/i.test(name)
}

function getFileIcon(name: string) {
  if (isImageFile(name)) return Image
  if (isPdfFile(name)) return FileText
  if (/\.(csv|xlsx|xls)$/i.test(name)) return FileText
  if (/\.(doc|docx)$/i.test(name)) return FileText
  return FileText
}

const FILE_TONE = 'text-primary bg-primary/10'

async function copyToClipboard(text: string): Promise<void> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text)
      return
    } catch {
      // clipboard API refused (unfocused document, permission) — try the legacy path
    }
  }
  const field = document.createElement('textarea')
  field.value = text
  field.setAttribute('readonly', '')
  field.style.position = 'fixed'
  field.style.top = '0'
  field.style.opacity = '0'
  document.body.appendChild(field)
  field.select()
  field.setSelectionRange(0, field.value.length)
  let copied = false
  try {
    copied = document.execCommand('copy')
  } catch {
    copied = false
  }
  field.remove()
  if (!copied) throw new Error('clipboard-unavailable')
}

function getProfilePath(role?: string, userId?: string, slug?: string): string | null {
  if (!userId) return null
  return profileUrl(role ?? '', userId, slug)
}

function ThreadAbout({ about, company, otherName, show, className }: { about: ThreadContext | null; company: string; otherName: string; show: boolean; className?: string }) {
  if (!show) return null
  const first = otherName.split(' ')[0] || 'them'
  if (!about) {
    return (
      <div className={cn('shrink-0 border-b border-[hsl(var(--surface-border))] bg-v3-grey px-4 py-2.5 text-sm text-v3-mute', className)} data-thread-about="none">
        Messages only. There is no referral request between you and {first} yet.
      </div>
    )
  }
  const { request: r, side, more } = about
  const state = requestRow(r, side, { other: first, company }).state
  return (
    <div className={cn('flex shrink-0 items-center gap-3 border-b border-[hsl(var(--surface-border))] bg-v3-grey px-4 py-2.5 text-sm text-v3-mute', className)} data-thread-about="request">
      <div className="min-w-0 flex-1">
        <p className="truncate"><span className="font-medium text-foreground">{r.role || 'Referral request'}</span>{company ? ` at ${company}` : ''}</p>
        <p className="truncate">{state}{r.jobRef ? `, job ID ${r.jobRef}` : ''}{more > 0 ? `, ${more} more with ${first}` : ''}</p>
      </div>
      <Link to={side === 'asked' ? '/app/referrals' : '/app/requests'} className="tap-target inline-flex shrink-0 items-center font-medium text-foreground underline decoration-[hsl(var(--surface-border))] underline-offset-4">View request</Link>
    </div>
  )
}

function ThreadDetails({ active, about, company, profilePath, showRequest }: { active: Conversation; about: ThreadContext | null; company: string; profilePath: string | null; showRequest: boolean }) {
  const first = active.name.split(' ')[0] || 'them'
  const files = active.messages.filter((m) => m.kind === 'file').map((m) => ({ id: m.id, file: parseFileContent(m.text) })).filter((x): x is { id: string; file: FileInfo } => !!x.file)
  const state = about ? requestRow(about.request, about.side, { other: first, company }).state : ''
  return (
    <aside className="hidden w-[272px] flex-none flex-col overflow-y-auto border-l border-[hsl(var(--surface-border))] bg-card 2xl:flex" aria-label="Conversation details" data-thread-details>
      <div className="border-b border-[hsl(var(--surface-border))] px-5 py-5">
        <GAvatar name={active.name} tint={active.gradient} className="h-12 w-12 text-sm" />
        <h2 className="mt-3 text-base font-semibold [overflow-wrap:anywhere]">{active.name}</h2>
        {active.subtitle && <p className="mt-0.5 text-sm text-v3-mute [overflow-wrap:anywhere]">{active.subtitle}</p>}
        {profilePath && <Link to={profilePath} className="tap-target mt-3 inline-flex items-center text-sm font-medium text-primary">View profile</Link>}
      </div>
      {showRequest && (
        <div className="border-b border-[hsl(var(--surface-border))] px-5 py-5">
          <h3 className="text-[13px] font-medium text-v3-mute">Referral request</h3>
          {about ? (
            <dl className="mt-3 space-y-3 text-sm">
              <div><dt className="text-[13px] text-v3-mute">Role</dt><dd className="font-medium [overflow-wrap:anywhere]">{about.request.role || 'Referral request'}</dd></div>
              {company && <div><dt className="text-[13px] text-v3-mute">Company</dt><dd className="[overflow-wrap:anywhere]">{company}</dd></div>}
              <div><dt className="text-[13px] text-v3-mute">Status</dt><dd>{state}</dd></div>
              {about.request.jobRef && <div><dt className="text-[13px] text-v3-mute">Job ID</dt><dd className="[overflow-wrap:anywhere]">{about.request.jobRef}</dd></div>}
              {about.more > 0 && <div><dt className="text-[13px] text-v3-mute">Other requests</dt><dd>{about.more} more with {first}</dd></div>}
            </dl>
          ) : (
            <p className="mt-3 text-sm text-v3-mute">There is no referral request between you and {first} yet.</p>
          )}
          {about && <Link to={about.side === 'asked' ? '/app/referrals' : '/app/requests'} className="tap-target mt-3 inline-flex items-center text-sm font-medium text-primary">View request</Link>}
        </div>
      )}
      <div className="px-5 py-5">
        <h3 className="text-[13px] font-medium text-v3-mute">Files in this chat</h3>
        {files.length === 0 ? (
          <p className="mt-3 text-sm text-v3-mute">No files shared yet.</p>
        ) : (
          <ul className="mt-2">
            {files.map(({ id, file }) => (
              <li key={id}>
                <button type="button" disabled={!file.url} onClick={() => openStoredFile(file.url).catch((err: Error) => toast.error(err.message))} className="tap-target focus-ring -mx-2 flex w-[calc(100%+1rem)] items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-v3-grey disabled:cursor-default disabled:hover:bg-transparent">
                  <Paperclip className="size-4 shrink-0 text-v3-mute" aria-hidden />
                  <span className="min-w-0 truncate">{file.name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  )
}

function linkify(text: string): (string | React.JSX.Element)[] {
  const urlRegex = /(https?:\/\/[^\s]+)/g
  const parts = text.split(urlRegex)
  return parts.map((part, i) => {
    if (urlRegex.test(part)) {
      urlRegex.lastIndex = 0
      return (
        <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="tap-target underline underline-offset-2 opacity-90 hover:opacity-100">
          {part}
        </a>
      )
    }
    return part
  })
}

function FileAttachment({ fileInfo, isMe }: { fileInfo: FileInfo; isMe: boolean }) {
  const [previewOpen, setPreviewOpen] = useState(false)
  const [imgError, setImgError] = useState(false)
  const name = fileInfo.name
  const url = fileInfo.url
  const hasUrl = !!url
  const image = useViewableFileUrl(isImageFile(name) ? url : undefined)

  const Icon = getFileIcon(name)
  const colorClass = FILE_TONE

  const handlePreviewClick = useCallback(() => {
    if (!hasUrl) {
      toast.info('File was shared without an upload — no download available')
      return
    }
    if (isPdfFile(name)) {
      setPreviewOpen(true)
    } else {
      openStoredFile(url).catch((err: Error) => toast.error(err.message))
    }
  }, [hasUrl, name, url])

  const handleDownload = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!hasUrl) return
    openStoredFile(url).catch((err: Error) => toast.error(err.message))
  }, [hasUrl, url])

  if (isImageFile(name) && hasUrl && !imgError && !image.error) {
    return (
      <>
        <a
          href={image.url}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            'block overflow-hidden rounded-2xl border transition-colors max-w-[70vw] sm:max-w-[280px]',
            isMe ? 'border-primary/30' : 'border-border'
          )}
        >
          <img
            src={image.url}
            alt={name}
            className="w-full h-auto object-cover hover:opacity-90 transition-opacity"
            onError={() => setImgError(true)}
            loading="lazy"
          />
          <div className={cn(
            'flex items-center justify-between px-3 py-1.5 text-2xs',
            isMe ? 'bg-primary/10 text-primary-foreground/80' : 'bg-muted text-muted-foreground'
          )}>
            <span className="truncate">{name}</span>
            <Download className="h-3 w-3 shrink-0 ml-2" />
          </div>
        </a>
        {isPdfFile(name) && (
          <ResumePreview url={url} fileName={name} open={previewOpen} onOpenChange={setPreviewOpen} />
        )}
      </>
    )
  }

  return (
    <>
      <div
        className={cn(
          'flex items-center gap-1 rounded-2xl border p-1.5 transition-colors max-w-[85vw] sm:max-w-[300px]',
          hasUrl ? '' : 'opacity-80',
          isMe ? 'border-primary/30 bg-primary/10 hover:bg-primary/15' : 'border-border bg-muted/60 hover:bg-muted/80'
        )}
      >
        <button
          type="button"
          onClick={handlePreviewClick}
          className={cn('flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1.5 text-left focus-ring', hasUrl ? 'cursor-pointer' : 'cursor-default')}
        >
          <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', colorClass)}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium truncate">{name}</div>
            <div className="text-2xs text-muted-foreground">
              {hasUrl ? (
                <span className="flex items-center gap-1">
                  {isPdfFile(name) ? 'Click to preview' : 'Click to open'}
                  <span>({getFileExtension(name).toUpperCase()})</span>
                </span>
              ) : 'Shared without file data'}
            </div>
          </div>
        </button>
        {hasUrl && (
          <button
            type="button"
            onClick={handleDownload}
            aria-label={`Download ${name}`}
            title="Download"
            className="tap-target relative flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-primary/15 transition-colors focus-ring"
          >
            <Download className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </button>
        )}
      </div>
      {isPdfFile(name) && hasUrl && (
        <ResumePreview url={url} fileName={name} open={previewOpen} onOpenChange={setPreviewOpen} />
      )}
    </>
  )
}

const ConversationRow = memo(function ConversationRow({ c, onOpen, selected = false, wide = false }: { c: Conversation; onOpen: (id: string) => void; selected?: boolean; wide?: boolean }) {
  const name = displayName(c.name)
  const preview = previewText(c.lastMessage)
  return (
    <button
      type="button"
      onClick={() => onOpen(c.id)}
      aria-current={selected ? 'true' : undefined}
      className={cn(
        'flex min-h-[68px] w-full items-center gap-3 border-b text-left transition-colors [contain-intrinsic-size:auto_68px] [content-visibility:auto]',
        wide
          ? 'border-[hsl(var(--surface-border))] px-5 py-3.5 hover:bg-[hsl(var(--surface-hover))] focus-visible:bg-[hsl(var(--surface-hover))] focus-visible:outline-none'
          : 'border-border/60 py-3.5 active:bg-muted/50',
        selected && 'bg-v3-grey shadow-[inset_2px_0_0_var(--v3-brand)]',
      )}
    >
      <span className="relative shrink-0">
        <GAvatar name={name} tint={c.gradient} className={wide ? 'h-10 w-10 text-xs' : 'h-11 w-11 text-xs'} />
        {c.online && <span className={cn('absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 bg-success', wide ? 'border-card' : 'border-background')} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1.5 text-[15px] font-semibold">
            {c.pinned && <Pin className="h-3 w-3 shrink-0 rotate-45 text-muted-foreground" aria-label="Pinned" />}
            <span className="truncate">{name}</span>
          </span>
          <span className="shrink-0 text-2xs tabular-nums text-muted-foreground">{conversationTime(c)}</span>
        </span>
        <span className="mt-0.5 flex min-h-5 items-center justify-between gap-2">
          <span className="truncate text-sm text-v3-mute">{preview || 'No messages yet'}</span>
          {c.unread > 0 && <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-2xs font-semibold tabular-nums text-white" aria-label={`${c.unread} unread`}>{c.unread > 99 ? '99+' : c.unread}</span>}
        </span>
      </span>
    </button>
  )
})

function messageTime(m: { time: string; createdAt?: string }): string {
  return (m.createdAt && formatRelativeTime(m.createdAt)) || m.time
}

function conversationTime(c: { time: string; messages: { time: string; createdAt?: string }[] }): string {
  const last = c.messages[c.messages.length - 1]
  return last ? messageTime(last) : c.time
}

export default function Messages() {
  const loading = usePageLoading(400)
  const { sendMessage, markConversationRead, loadThread, student, conversations, role, requests, professionals } = useApp()
  const { user } = useAuth()
  const messagingPaused = actionBlocked(usePlatformFlags(), 'messaging', role)
  const { pathname } = useLocation()
  const urlRole: Role = getRoleFromPath(pathname) ?? role
  const isMobile = useIsMobile()
  const [searchParams, setSearchParams] = useSearchParams()
  const [activeId, setActiveId] = useState(() => searchParams.get('conversation') ?? '')
  const [draft, setDraft] = useState(() => (searchParams.get('conversation') ? (searchParams.get('draft') ?? '').slice(0, 2000) : ''))
  const [q, setQ] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const sendingRef = useRef(false)

  const active = conversations.find((c) => c.id === activeId)
  const sorted = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return conversations
      .filter((c) => c.name.toLowerCase().includes(needle))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned))
  }, [conversations, q])

  const copyChat = async () => {
    if (!active) return
    try {
      const transcript = active.messages.map((m) => {
        const fi = m.kind === 'file' ? parseFileContent(m.text) : null
        return `${m.from === 'me' ? 'You' : active.name}: ${fi ? `📎 ${fi.name}` : m.text}`
      }).join('\n')
      await copyToClipboard(transcript)
      toast.success('Chat copied to clipboard')
    } catch {
      toast.error('Copy blocked by this browser — select the text and press Ctrl+C')
    }
  }

  useEffect(() => {
    const convId = searchParams.get('conversation')
    const prefill = searchParams.get('draft')
    if (!convId) return
    setActiveId(convId)
    if (prefill !== null) {
      if (prefill) setDraft(prefill.slice(0, 2000))
      setSearchParams({ conversation: convId }, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const paramsRef = useRef(searchParams)
  paramsRef.current = searchParams
  useEffect(() => {
    if ((paramsRef.current.get('conversation') ?? '') === activeId) return
    setSearchParams(activeId ? { conversation: activeId } : {}, { replace: true })
  }, [activeId, setSearchParams])

  useEffect(() => {
    const next = conversationToAutoOpen(activeId, conversations, window.matchMedia(TWO_PANE_QUERY).matches, searchParams.get('conversation'))
    if (next) setActiveId(next)
  }, [conversations, activeId, searchParams])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [active?.messages[active.messages.length - 1]?.id, activeId])

  const activeUnread = active?.unread ?? 0
  useEffect(() => {
    if (needsReadMark(activeId, activeUnread, document.visibilityState === 'visible')) markConversationRead(activeId!)
    const onVisible = () => {
      if (needsReadMark(activeId, activeUnread, document.visibilityState === 'visible')) markConversationRead(activeId!)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [activeId, activeUnread, markConversationRead])

  useEffect(() => {
    if (activeId) void loadThread(activeId)
  }, [activeId, loadThread])

  const [loadingOlder, setLoadingOlder] = useState(false)
  const loadOlder = async () => {
    if (!activeId || loadingOlder) return
    setLoadingOlder(true)
    await loadThread(activeId, true)
    setLoadingOlder(false)
  }
  const olderButton = active?.hasMore ? (
    <div className="flex justify-center py-2">
      <button type="button" onClick={loadOlder} disabled={loadingOlder} className="tap-target focus-ring rounded-md border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground disabled:opacity-60">
        {loadingOlder ? 'Loading…' : 'Earlier messages'}
      </button>
    </div>
  ) : null

  if (conversations.length === 0 && !loading) {
    return (
      <div className="flex h-full min-h-[400px] items-center justify-center">
        <h1 className="sr-only">Messages</h1>
        <EmptyState
          illustration={<MessageIllustration />}
          title="Start a conversation"
          description="No messages yet. Once you send or receive a referral request, you'll be able to chat directly with professionals here."
          primaryCtaLabel={urlRole === 'individual' ? 'Browse professionals' : 'Discover talent'}
          primaryCtaHref={urlRole === 'individual' ? '/app/professionals' : '/recruiter/talent'}
        />
      </div>
    )
  }

  if (loading) return <MessagesSkeleton />

  const send = async (kind: 'text' | 'file' = 'text', _text?: string, fileUrl?: string, fileName?: string) => {
    if (messagingPaused) { toast.error(PAUSED_COPY.messaging); return }
    if (!activeId || sendingRef.current) return
    const body = kind === 'file' ? (fileName ?? 'File') : draft.trim()
    if (!body) return
    sendingRef.current = true
    const convId = activeId
    if (kind === 'text') setDraft('')
    const restore = () => { if (kind === 'text') setDraft((d) => d || body) }
    try {
      if (!checkRateLimit('message-send', 30, 60_000)) {
        toast.error('Slow down. You can send up to 30 messages a minute.')
        restore()
        return
      }
      if (!await checkServerRateLimit('message', 30, 300)) {
        toast.error('Too many messages. Wait a moment and try again.')
        restore()
        return
      }
      if (!await sendMessage(convId, body, kind, fileUrl, fileName)) restore()
    } finally {
      sendingRef.current = false
    }
  }

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (messagingPaused) { toast.error(PAUSED_COPY.messaging); return }
    e.target.value = ''
    const invalid = validateChatFile(file)
    if (invalid) {
      toast.error(invalid)
      return
    }
    setUploading(true)

    try {
      const ext = file.name.split('.').pop() || 'bin'
      const { data: { user: me } } = await supabase.auth.getUser()
      if (!me) throw new Error('Not signed in')
      const path = `chat/${me.id}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`

      const { data, error } = await supabase.storage
        .from('resumes')
        .upload(path, file, {
          contentType: file.type || 'application/octet-stream',
          upsert: false,
        })

      if (error) {
        console.warn('Storage upload failed:', error.message)
        toast.error('Upload failed. Nothing was sent. Try again.')
        return
      }

      send('file', file.name, storedFileLink('resumes', data.path), file.name)
    } catch (err) {
      console.error('File upload failed:', err)
      toast.error('Upload failed. Nothing was sent. Try again.')
    } finally {
      setUploading(false)
    }
  }

  const unreadTotal = conversations.reduce((n, c) => n + (c.unread || 0), 0)
  const profilePath = getProfilePath(active?.otherUserRole, active?.otherUserId, active?.otherUserSlug)
  const about = threadContext(requests, user?.id, active?.otherUserId)
  const aboutCompany = about ? professionals.find((p) => p.id === (about.side === 'asked' ? active?.otherUserId : user?.id))?.company ?? '' : ''
  const showAbout = urlRole !== 'recruiter' && !!active?.otherUserId

  if (isMobile) {
    return (
      <div className="bg-background">
        <h1 className="sr-only">Messages</h1>
        {!active ? (
          /* Mobile conversation list */
          <div className="flex flex-col">
            <div className="sticky top-[calc(var(--header-height)+env(safe-area-inset-top,0px))] z-20 -mx-4 border-b border-[hsl(var(--surface-border))] bg-background px-4 pb-3 pt-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search conversations..." aria-label="Search conversations" className="w-full h-11 rounded-md border border-[hsl(var(--surface-border))] bg-transparent pl-9 pr-4 text-sm outline-none" />
              </div>
            </div>
            <div className="pb-2">
              {sorted.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <MessageIllustration />
                  <h3 className="mt-4 text-base font-semibold">No conversations yet</h3>
                  <p className="mt-1 text-sm text-muted-foreground">Start a conversation from a professional's profile.</p>
                </div>
              ) : sorted.map((c) => (
                <ConversationRow key={c.id} c={c} onOpen={setActiveId} />
              ))}
            </div>
          </div>
        ) : (
          /* Mobile chat thread */
          <div className="fixed inset-x-0 top-0 z-[35] flex flex-col bg-background px-4 pt-[env(safe-area-inset-top,0px)] bottom-[var(--dock-space,calc(58px+max(0.625rem,env(safe-area-inset-bottom,0px))+0.625rem))]">
            <div className="-mx-4 flex shrink-0 items-center gap-3 border-b border-border bg-background px-4 py-2">
              <button type="button" onClick={() => setActiveId('')} className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground active:bg-muted" aria-label="Back">
                <ArrowLeft className="h-5 w-5" />
              </button>
              {profilePath ? (
                <Link to={profilePath} className="tap-target flex items-center gap-2.5 min-w-0 flex-1">
                  <GAvatar name={active!.name} tint={active!.gradient} className="h-8 w-8 text-2xs shrink-0" />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{active!.name}</div>
                    <div className="text-2xs text-muted-foreground">{active!.online ? 'Online' : 'Away'}</div>
                  </div>
                </Link>
              ) : (
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <GAvatar name={active!.name} tint={active!.gradient} className="h-8 w-8 text-2xs shrink-0" />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{active!.name}</div>
                    <div className="text-2xs text-muted-foreground">{active!.online ? 'Online' : 'Away'}</div>
                  </div>
                </div>
              )}
            </div>
            <ThreadAbout about={about} company={aboutCompany} otherName={active!.name} show={showAbout} className="-mx-4" />

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-4">
              <div className="space-y-3">
                {olderButton}
                {active!.messages.map((m) => {
                  const fileInfo = m.kind === 'file' ? parseFileContent(m.text) : null
                  return (
                    <div key={m.id} className={cn('flex', m.from === 'me' ? 'justify-end' : 'justify-start')}>
                      <div className={cn('flex max-w-[80%] items-end gap-2', m.from === 'me' && 'flex-row-reverse')}>
                        {m.from === 'them' && <GAvatar name={active!.name} tint={active!.gradient} className="h-6 w-6 text-[8px] shrink-0" />}
                        <div>
                          {fileInfo ? (
                            <FileAttachment fileInfo={fileInfo} isMe={m.from === 'me'} />
                          ) : (
                            <div className={cn('rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed', m.from === 'me' ? 'rounded-br-md bg-v3-brand-soft text-v3-ink' : 'rounded-bl-md bg-v3-raised')}>
                              {linkify(m.text)}
                            </div>
                          )}
                          <div className={cn('mt-0.5 flex items-center gap-1 text-xs text-muted-foreground', m.from === 'me' && 'justify-end')}>
                            {messageTime(m)} {m.from === 'me' && <CheckCheck className={cn('h-2.5 w-2.5', m.is_read ? 'text-primary' : 'text-muted-foreground')} />}
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
                <div ref={bottomRef} />
              </div>
            </div>

            <div className="-mx-4 shrink-0 border-t border-border bg-background p-3">
              {messagingPaused && <PausedNotice action="messaging" className="mb-2" />}
              <fieldset disabled={messagingPaused} className="m-0 min-w-0 border-0 p-0"><div className="flex items-center gap-2">
                <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileSelect} accept={CHAT_FILE_ACCEPT} />
                <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading} aria-label="Attach a file" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground active:bg-muted">
                  {uploading ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" /> : <Paperclip className="h-4.5 w-4.5" />}
                </button>
                {student?.resumeFile?.url && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!student.resumeFile?.url) return
                      send('file', student.resumeFile.name, student.resumeFile.url, student.resumeFile.name)
                      toast.success('Resume shared')
                    }}
                    disabled={uploading}
                    aria-label="Share your resume"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-primary active:bg-muted disabled:opacity-50"
                  >
                    <FileText className="h-4.5 w-4.5" />
                  </button>
                )}
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && send()}
                  placeholder={`Message ${active!.name.split(' ')[0]}...`}
                  aria-label="Message"
                  className="h-11 min-w-0 flex-1 rounded-md border border-[hsl(var(--surface-border))] bg-transparent px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                />
                <button type="button" onClick={() => send()} disabled={!draft.trim() || uploading} aria-label="Send message" className="tap-target relative flex size-10 shrink-0 items-center justify-center rounded-full bg-v3-brand text-white disabled:opacity-50 transition-transform">
                  <Send className="h-4 w-4" />
                </button>
              </div></fieldset>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="flex h-[calc(100dvh-7.5rem)] min-h-[520px] flex-col overflow-hidden rounded-2xl border border-v3-line bg-card shadow-xs lg:flex-row">
      {/* Conversation list */}
      <aside className={cn('w-full flex-1 flex-col bg-card lg:flex lg:w-80 lg:flex-none lg:border-r lg:border-[hsl(var(--surface-border))] xl:w-[360px] 2xl:w-80', activeId && 'hidden lg:flex')}>
        <div className="border-b border-[hsl(var(--surface-border))] px-5 pb-4 pt-5">
          <h1 className="text-2xl font-semibold tracking-[-0.025em]">Messages</h1>
          <p className="mt-0.5 text-sm text-v3-mute">
            {conversations.length === 0 ? 'No conversations yet' : <><span className="tabular-nums">{conversations.length}</span> {conversations.length === 1 ? 'conversation' : 'conversations'}{unreadTotal > 0 && <>, <span className="tabular-nums text-foreground">{unreadTotal}</span> unread</>}</>}
          </p>
          <div className="relative mt-4">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search conversations…" aria-label="Search conversations" className="h-10 rounded-md bg-transparent pl-9 text-sm" />
          </div>
        </div>
        <ScrollArea className="[&>[data-radix-scroll-area-viewport]>div]:!block flex-1">
          {sorted.map((c) => (
            <ConversationRow key={c.id} c={c} onOpen={setActiveId} selected={activeId === c.id} wide />
          ))}
        </ScrollArea>
      </aside>

      {/* Chat pane */}
      <div className={cn('flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background', !activeId && 'hidden lg:flex')}>
        {!active ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <MessageSquare className="size-6 text-v3-mute" strokeWidth={1.75} aria-hidden />
            <p className="text-base font-semibold text-v3-ink">{conversations.length === 0 ? 'No conversations yet' : 'Select a conversation'}</p>
            <p className="max-w-xs text-sm text-v3-mute">{conversations.length === 0 ? 'Conversations start when a referral request is accepted.' : 'Pick someone on the left to read and reply.'}</p>
          </div>
        ) : (<>
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-[hsl(var(--surface-border))] bg-card px-5 py-3.5">
          <button type="button" className="tap-target relative flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted lg:hidden" onClick={() => setActiveId('')} aria-label="Back to conversations">
            <ArrowLeft className="h-5 w-5" />
          </button>
          {profilePath ? (
            <Link to={profilePath}>
              <GAvatar name={active.name} tint={active.gradient} className="h-9 w-9 text-xs cursor-pointer hover:ring-2 hover:ring-primary/30 transition-colors" />
            </Link>
          ) : (
            <GAvatar name={active.name} tint={active.gradient} className="h-9 w-9 text-xs" />
          )}
          <div className="min-w-0 flex-1">
            {profilePath ? (
              <Link to={profilePath} className="tap-target truncate text-sm font-semibold hover:text-primary transition-colors">{active.name}</Link>
            ) : (
              <div className="truncate text-sm font-semibold">{active.name}</div>
            )}
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              {active.online && <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden />}
              <span className="truncate">{[active.online ? 'Online' : 'Away', active.subtitle].filter(Boolean).join(', ')}</span>
            </div>
          </div>
          <IconButton label="Copy conversation" variant="ghost" size="icon" onClick={copyChat}><Copy className="h-4 w-4" aria-hidden="true" /></IconButton>
        </div>
        <ThreadAbout about={about} company={aboutCompany} otherName={active.name} show={showAbout} className="px-5 2xl:hidden" />

        {/* Messages */}
        <ScrollArea className="flex-1 px-5 py-5">
          <div className="space-y-4">
            {olderButton}
            <AnimatePresence initial={false}>
              {active.messages.map((m) => {
                const fileInfo = m.kind === 'file' ? parseFileContent(m.text) : null
                const displayText = fileInfo ? fileInfo.name : m.text

                return (
                  <motion.div
                    key={m.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={cn('flex', m.from === 'me' ? 'justify-end' : 'justify-start')}
                  >
                    <div className={cn('flex max-w-[75%] items-end gap-2', m.from === 'me' && 'flex-row-reverse')}>
                      {m.from === 'them' && <GAvatar name={active.name} tint={active.gradient} className="h-7 w-7 text-2xs" />}
                      <div>
                        {fileInfo ? (
                          <FileAttachment fileInfo={fileInfo} isMe={m.from === 'me'} />
                        ) : (
                          <div className={cn(
                            'rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed',
                            m.from === 'me' ? 'rounded-br-md bg-v3-brand-soft text-v3-ink' : 'rounded-bl-md bg-v3-raised text-foreground',
                          )}>
                            {linkify(displayText)}
                          </div>
                        )}
                        <div className={cn('mt-1 flex items-center gap-1 text-2xs tabular-nums text-muted-foreground', m.from === 'me' && 'justify-end')}>
                          {messageTime(m)} {m.from === 'me' && (
                            <CheckCheck className={cn('h-3 w-3', m.is_read ? 'text-primary' : 'text-muted-foreground')} />
                          )}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )
              })}
            </AnimatePresence>
            <div ref={bottomRef} />
          </div>
        </ScrollArea>

        {/* Composer */}
        <div className="shrink-0 border-t border-[hsl(var(--surface-border))] bg-card px-4 py-3">
          {messagingPaused && <PausedNotice action="messaging" className="mb-2" />}
              <fieldset disabled={messagingPaused} className="m-0 min-w-0 border-0 p-0"><div className="flex items-center gap-2">
            <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileSelect} accept={CHAT_FILE_ACCEPT} />
            <IconButton label="Send file" variant="ghost" size="icon" className="size-10 shrink-0" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
              {uploading ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
              ) : (
                <Paperclip className="h-4.5 w-4.5" />
              )}
            </IconButton>
            <IconButton label={student?.resumeFile?.url ? 'Share your resume' : 'No resume attached'}
              variant="ghost"
              size="icon"
              className="size-10 shrink-0"
              disabled={!student?.resumeFile?.url || uploading}
              onClick={() => {
                if (student?.resumeFile?.url) {
                  send('file', student.resumeFile.name, student.resumeFile.url, student.resumeFile.name)
                  toast.success('Resume shared')
                } else {
                  toast.info('No resume attached. Upload one from your profile.')
                }
              }}
            >
              <FileText className={cn('h-4.5 w-4.5', student?.resumeFile?.url ? 'text-primary' : 'text-muted-foreground opacity-50')} />
            </IconButton>
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && send()}
              placeholder={`Message ${active.name.split(' ')[0]}…`}
              aria-label="Message"
              className="h-11 rounded-md bg-transparent px-4"
            />
            <IconButton label="Send message" variant="primary" size="icon" className="size-11 shrink-0 rounded-full" onClick={() => send()} disabled={!draft.trim() || uploading}>
              <Send className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </div></fieldset>
        </div>
        </>)}
      </div>
      {active && <ThreadDetails active={active} about={about} company={aboutCompany} profilePath={profilePath} showRequest={showAbout} />}
    </div>
  )
}
