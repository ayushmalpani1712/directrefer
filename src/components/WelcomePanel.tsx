import { profileCompleteToast } from '@/lib/profileToast'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { BadgeCheck, ChevronRight, FileText, Linkedin, PenLine, Upload } from 'lucide-react'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ds'
import { SmartFill } from '@/components/SmartFill'
import { useAuth } from '@/context/AuthContext'
import { useOnboardingData } from '@/hooks/useOnboardingData'
import { useConfirmCard } from '@/hooks/useConfirmCard'
import { useIsMobile } from '@/hooks/use-mobile'
import { FIND_ME_DETAIL, FIND_ME_LABEL, useFindMe } from '@/hooks/useFindMe'
import { Switch } from '@/components/ui/switch'
import { onboardingFor } from '@/lib/onboarding'
import type { ImportMode } from '@/lib/importDraft'
import { essentialsMissing, readWelcomeState, shouldShowWelcome, snooze, writeWelcomeState } from '@/lib/welcomePanel'
import { cn } from '@/lib/utils'

const SHOW_DELAY_MS = 1500
const TITLE = "Let's finish your profile"
const COMPLETE_TOAST = "You're all set. Your profile is ready for referrals."
const SUBTITLES: Record<'student' | 'professional', string> = {
  student: 'Professionals read this before they refer you. Takes about 2 minutes.',
  professional: 'Candidates read this before they ask you. Takes about 2 minutes.',
}
const OPTIONS: { mode: ImportMode; label: string; icon: typeof Upload }[] = [
  { mode: 'pdf', label: 'Upload resume (PDF or Word)', icon: Upload },
  { mode: 'text', label: 'Paste resume text', icon: FileText },
  { mode: 'linkedin', label: 'Copy from my LinkedIn profile', icon: Linkedin },
]

const shownThisLoad = new Set<string>()

function isTyping(): boolean {
  const el = document.activeElement
  if (!(el instanceof HTMLElement)) return false
  if (el.matches('input, textarea, select')) return true
  return el.isContentEditable || !!el.closest('[contenteditable]:not([contenteditable="false"])')
}

const optionClass =
  'focus-ring tap-target relative group flex min-h-9 w-full items-center gap-3 rounded-lg border border-[hsl(var(--surface-border))] bg-[hsl(var(--surface))] px-3 py-1.5 text-left text-[13px] font-medium transition-colors hover:bg-[hsl(var(--surface-hover))] md:min-h-10'

export function WelcomePanel() {
  const { user } = useAuth()
  const { role, realRole, kind, loaded, data } = useOnboardingData()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const confirmCard = useConfirmCard()
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [smartOpen, setSmartOpen] = useState(false)
  const [smartMode, setSmartMode] = useState<ImportMode>('pdf')
  const contentRef = useRef<HTMLDivElement>(null)
  const userId = user?.id ?? null
  const findMe = useFindMe()
  const [findOn, setFindOn] = useState(false)
  const [findTouched, setFindTouched] = useState(false)
  const [askFind, setAskFind] = useState(false)

  const panelRole = role === realRole && kind !== 'recruiter' ? kind : null
  const missing = panelRole ? essentialsMissing(panelRole, data).length > 0 : false
  const eligible =
    !!userId &&
    !shownThisLoad.has(userId) &&
    shouldShowWelcome({ realRole, role, kind, loaded, data, state: readWelcomeState(userId), now: Date.now() })

  const latest = useRef({ realRole, role, kind, loaded, data })
  latest.current = { realRole, role, kind, loaded, data }
  const findMeRef = useRef(false)
  findMeRef.current = findMe.needsAnswer

  useEffect(() => {
    if (!eligible || !userId) return
    const timer = window.setTimeout(() => {
      if (shownThisLoad.has(userId)) return
      if (document.querySelector('[role="dialog"]')) return
      if (isTyping()) return
      const state = readWelcomeState(userId)
      if (!shouldShowWelcome({ ...latest.current, state, now: Date.now() })) return
      shownThisLoad.add(userId)
      writeWelcomeState(userId, { ...state, shownCount: state.shownCount + 1 })
      setMounted(true)
      setOpen(true)
      setAskFind(findMeRef.current)
    }, SHOW_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [eligible, userId])

  const prevMissing = useRef<boolean | null>(null)
  const toasted = useRef(false)
  useEffect(() => {
    if (!loaded || !panelRole) return
    if (prevMissing.current === true && !missing && !toasted.current) {
      toasted.current = true
      profileCompleteToast(COMPLETE_TOAST)
    }
    prevMissing.current = missing
  }, [loaded, panelRole, missing])

  if (!userId || !panelRole) return null
  if (!mounted) return null

  const { pct, items } = onboardingFor(panelRole, data)
  const fieldsDone = items.filter((i) => i.done).length

  const settleFindMe = () => {
    if (!askFind) return
    setAskFind(false)
    if (findOn) void findMe.turnOn()
    else if (findTouched) findMe.decline()
  }

  const close = () => {
    settleFindMe()
    setOpen(false)
    writeWelcomeState(userId, snooze(readWelcomeState(userId), Date.now()))
  }

  const choose = (mode: ImportMode) => {
    if (!loaded) return
    settleFindMe()
    setSmartMode(mode)
    setOpen(false)
    setSmartOpen(true)
  }

  const fillMyself = () => {
    settleFindMe()
    setOpen(false)
    writeWelcomeState(userId, snooze(readWelcomeState(userId), Date.now()))
    navigate(panelRole === 'professional' ? '/app/profile?section=work' : '/app/profile?section=looking')
  }

  return (
    <>
      <Sheet open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
        <SheetContent
          ref={contentRef}
          tabIndex={-1}
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            contentRef.current?.focus()
          }}
          side={isMobile ? 'bottom' : 'right'}
          className={cn(
            'gap-0 overflow-y-auto outline-none [&>button:last-child]:flex [&>button:last-child]:size-9 [&>button:last-child]:items-center [&>button:last-child]:justify-center [&>button:last-child]:right-2 [&>button:last-child]:top-2',
            isMobile
              ? 'max-h-[88dvh] rounded-t-2xl pb-[max(1rem,env(safe-area-inset-bottom,0px))]'
              : 'w-full sm:max-w-[420px]',
          )}
        >
          <SheetHeader className="p-5 pb-3 pr-12">
            <SheetTitle className="text-lg">{TITLE}</SheetTitle>
            <SheetDescription>{SUBTITLES[panelRole]}</SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-4 px-5 pb-5">
            <div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Profile</span>
                <span className="tabular-nums">{fieldsDone} of {items.length} fields complete</span>
              </div>
              <div
                className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
                aria-label="Profile progress"
              >
                <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
              </div>
            </div>

            {confirmCard.pending && (
              <section aria-label="Is this you?" className="rounded-xl border border-primary/25 bg-primary/[0.04] p-3">
                <p className="text-sm font-semibold">Is this you?</p>
                <p className="truncate text-base font-semibold">{confirmCard.name}</p>
                <p className="truncate text-xs text-muted-foreground">{user?.email} · only you can see this</p>
                {confirmCard.companyGuess && (
                  <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                    <BadgeCheck className="h-3.5 w-3.5 text-success" />
                    <span className="font-medium">{confirmCard.companyGuess}</span>
                    <span className="rounded-md bg-warning/10 px-1.5 py-0.5 text-[10px] font-medium text-warning">
                      Self-declared
                    </span>
                    <span className="text-muted-foreground">suggested from your work email</span>
                  </p>
                )}
                <div className="mt-3 flex gap-2">
                  <Button type="button" className="flex-1" onClick={() => void confirmCard.confirm()}>
                    Confirm
                  </Button>
                  <Button type="button" variant="secondary" className="flex-1" onClick={confirmCard.dismiss}>
                    Not now
                  </Button>
                </div>
              </section>
            )}

            <div className="flex flex-col gap-2">
              {OPTIONS.map(({ mode, label, icon: Icon }) => (
                <button key={mode} type="button" className={optionClass} onClick={() => choose(mode)}>
                  <Icon className="size-4 shrink-0 text-primary" aria-hidden />
                  <span className="flex-1">{label}</span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                </button>
              ))}
              <button type="button" className={optionClass} onClick={fillMyself}>
                <PenLine className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="flex-1">Fill it in myself</span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
              </button>
            </div>

            {askFind && panelRole === 'student' && (
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[hsl(var(--surface-border))] p-3">
                <Switch checked={findOn} onCheckedChange={(on) => { setFindOn(on); setFindTouched(true) }} aria-label={FIND_ME_LABEL} className="mt-0.5 shrink-0" />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{FIND_ME_LABEL}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{FIND_ME_DETAIL}</span>
                </span>
              </label>
            )}

            <Button type="button" variant="ghost" block onClick={close}>
              Maybe later
            </Button>
          </div>
        </SheetContent>
      </Sheet>
      {loaded && <SmartFill open={smartOpen} onOpenChange={setSmartOpen} initialMode={smartMode} />}
    </>
  )
}
