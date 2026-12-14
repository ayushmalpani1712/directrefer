import { useState, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, Pause, Play, Search, Send, ShieldCheck, SkipBack, SkipForward, Star, FileText, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

function useTypewriter(text: string, speed = 40, active = true) {
  const [output, setOutput] = useState('')
  useEffect(() => {
    if (!active) { setOutput(''); return }
    setOutput('')
    let i = 0
    const iv = setInterval(() => {
      i++
      setOutput(text.slice(0, i))
      if (i >= text.length) clearInterval(iv)
    }, speed)
    return () => clearInterval(iv)
  }, [text, speed, active])
  return output
}

// ── Count-up hook ────────────────────────────────────────────
function useCountUp(target: number, duration = 1500, active = true) {
  const [value, setValue] = useState(0)
  useEffect(() => {
    if (!active) { setValue(0); return }
    setValue(0)
    const start = Date.now()
    const iv = setInterval(() => {
      const elapsed = Date.now() - start
      const progress = Math.min(elapsed / duration, 1)
      setValue(Math.round(progress * target))
      if (progress >= 1) clearInterval(iv)
    }, 16)
    return () => clearInterval(iv)
  }, [target, duration, active])
  return value
}

// ═══════════════════════════════════════════════════════════════
// Scene components for the interactive carousel
// ═══════════════════════════════════════════════════════════════

function TheProblemScene({ active }: { active: boolean }) {
  const apps = useCountUp(200, 1800, active)
  const responses = useCountUp(12, 1200, active)
  const referrals = useCountUp(0, 600, active)
  return (
    <div className="flex flex-col items-center gap-6 px-4 py-6 sm:py-10">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: active ? 1 : 0, y: active ? 0 : 10 }} transition={{ delay: 0.2 }} className="text-center">
        <p className="text-xs sm:text-sm text-muted-foreground/70 font-medium uppercase tracking-wider">Meanwhile on LinkedIn</p>
      </motion.div>
      <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-8">
        {[{ label: 'Applications', value: apps, color: 'text-foreground' }, { label: 'Responses', value: responses, color: 'text-amber-400' }, { label: 'Referrals', value: referrals, color: 'text-rose-400' }].map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: active ? 1 : 0, scale: active ? 1 : 0.8 }} transition={{ delay: 0.3 + i * 0.15 }} className="text-center">
            <div className={`font-display text-3xl sm:text-5xl font-extrabold ${s.color}`}>{s.value}</div>
            <div className="mt-1 text-xs sm:text-xs text-muted-foreground/60">{s.label}</div>
          </motion.div>
        ))}
      </div>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: active ? 1 : 0, y: active ? 0 : 10 }} transition={{ delay: 1.2 }} className="rounded-xl border border-rose-500/20 bg-rose-500/5 px-5 py-3 text-center">
        <p className="text-sm sm:text-base font-semibold text-rose-400">Cold applications have a 2% callback rate.</p>
      </motion.div>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: active ? 1 : 0 }} transition={{ delay: 2 }} className="mt-2 flex items-center gap-2 text-xs text-muted-foreground/50">
        <X className="h-3.5 w-3.5 text-rose-400" />
        <span>No referral. No pipeline. No visibility.</span>
      </motion.div>
    </div>
  )
}

const MOCK_PROS = [
  { name: 'Priya Sharma', role: 'SDE-2', company: 'Google', rating: 4.9, referrals: 47, gradient: 'from-[var(--logo)] to-[var(--logo-fallback)]' },
  { name: 'Arjun Patel', role: 'Senior SWE', company: 'Google', rating: 4.8, referrals: 32, gradient: 'from-sky-500 to-cyan-400' },
  { name: 'Neha Gupta', role: 'Product Manager', company: 'Google', rating: 4.7, referrals: 28, gradient: 'from-emerald-500 to-teal-400' },
]

function DiscoverScene({ active }: { active: boolean }) {
  const typed = useTypewriter('Google', 80, active)
  return (
    <div className="flex flex-col gap-4 px-2 sm:px-4 py-4 sm:py-8">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: active ? 1 : 0, y: active ? 0 : 8 }} transition={{ delay: 0.2 }} className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5">
        <Search className="h-4 w-4 text-muted-foreground/60 shrink-0" />
        <span className="text-sm text-foreground">{typed}<span className="animate-pulse text-primary">|</span></span>
        <Badge className="ml-auto shrink-0 border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs"><ShieldCheck className="mr-1 h-3 w-3" /> Verified</Badge>
      </motion.div>
      <div className="space-y-2.5">
        {MOCK_PROS.map((p, i) => (
          <motion.div key={p.name} initial={{ opacity: 0, x: 30 }} animate={{ opacity: active ? 1 : 0, x: active ? 0 : 30 }} transition={{ delay: 0.6 + i * 0.2, type: 'spring', stiffness: 120 }} className="flex items-center gap-3 rounded-xl border border-border/40 bg-card p-3">
            <div className={`flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br text-white text-xs font-bold shrink-0 ${p.gradient}`}>{p.name.split(' ').map(n => n[0]).join('')}</div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-foreground">{p.name} <ShieldCheck className="h-3 w-3 text-emerald-400 shrink-0" /></div>
              <div className="text-xs sm:text-xs text-muted-foreground">{p.role} {'\u2022'} {p.company}</div>
            </div>
            <div className="flex items-center gap-2.5 text-xs sm:text-xs text-muted-foreground shrink-0">
              <span className="flex items-center gap-0.5"><Star className="h-3 w-3 fill-amber-400 text-amber-400" />{p.rating}</span>
              <span>{p.referrals}</span>
            </div>
            <Button size="sm" variant="outline" className="shrink-0 rounded-full text-xs sm:text-xs h-7 sm:h-8">Request</Button>
          </motion.div>
        ))}
      </div>
      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: active ? 1 : 0, y: active ? 0 : 6 }} transition={{ delay: 1.5 }} className="flex items-center justify-center gap-2 text-xs sm:text-xs text-muted-foreground">
        <ShieldCheck className="h-3 w-3 text-emerald-400" />
        <span>Google {'\u2022'} Microsoft {'\u2022'} Amazon {'\u2022'} 50+ companies</span>
      </motion.div>
    </div>
  )
}

function RequestScene({ active }: { active: boolean }) {
  const typed = useTypewriter("Hi Priya, I'm interested in the SDE-2 role at Google. I have 3 years of experience in React and Node.js.", 25, active)
  const [showResume, setShowResume] = useState(false)
  const [showSend, setShowSend] = useState(false)
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    if (!active) { setShowResume(false); setShowSend(false); setElapsed(0); return }
    const t1 = setTimeout(() => setShowResume(true), 2000)
    const t2 = setTimeout(() => setShowSend(true), 3200)
    const iv = setInterval(() => setElapsed(e => e + 1), 1000)
    return () => { clearTimeout(t1); clearTimeout(t2); clearInterval(iv) }
  }, [active])

  return (
    <div className="flex flex-col gap-4 px-2 sm:px-4 py-4 sm:py-8">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: active ? 1 : 0, y: active ? 0 : 8 }} transition={{ delay: 0.15 }} className="rounded-xl border border-border/40 bg-card p-4 space-y-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white text-xs font-bold">PS</div>
          <div>
            <div className="text-xs font-semibold text-foreground">Priya Sharma <ShieldCheck className="inline h-3 w-3 text-emerald-400" /></div>
            <div className="text-xs text-muted-foreground">SDE-2 {'\u2022'} Google</div>
          </div>
        </div>
        <div className="rounded-lg bg-muted/30 p-3 min-h-[60px]">
          <p className="text-xs text-foreground leading-relaxed">{typed}<span className="animate-pulse text-primary">|</span></p>
        </div>
        {showResume && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-2 rounded-lg border border-border/40 bg-muted/20 px-3 py-2">
            <FileText className="h-3.5 w-3.5 text-primary" />
            <span className="text-xs sm:text-xs text-muted-foreground">resume_alex.pdf</span>
            <CheckCircle2 className="ml-auto h-3.5 w-3.5 text-emerald-400" />
          </motion.div>
        )}
        {showSend && (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex items-center justify-between">
            <Button size="sm" className="rounded-full bg-primary text-white text-xs h-8 "><Send className="mr-1.5 h-3 w-3" /> Send Request</Button>
            <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
              <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />{elapsed}s elapsed
            </div>
          </motion.div>
        )}
      </motion.div>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: active ? 1 : 0 }} transition={{ delay: 1 }} className="text-center">
        <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary text-xs">60 seconds. Not 60 minutes.</Badge>
      </motion.div>
    </div>
  )
}

const PIPELINE_STEPS = ['Request Sent', 'Under Review', 'Accepted', 'Submitted', 'Hired']

function TrackScene({ active }: { active: boolean }) {
  const [step, setStep] = useState(0)
  useEffect(() => {
    if (!active) { setStep(0); return }
    let i = 0
    const iv = setInterval(() => { i++; setStep(i); if (i >= 3) clearInterval(iv) }, 800)
    return () => clearInterval(iv)
  }, [active])

  return (
    <div className="flex flex-col gap-5 px-2 sm:px-4 py-6 sm:py-10">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: active ? 1 : 0, y: active ? 0 : 8 }} transition={{ delay: 0.2 }} className="rounded-xl border border-border/40 bg-card p-4">
        <div className="text-xs font-medium text-muted-foreground mb-3">Referral Pipeline</div>
        <div className="flex gap-2">
          {PIPELINE_STEPS.map((label, i) => (
            <div key={label} className="flex-1 text-center">
              <motion.div className={`h-2 rounded-full mb-2 ${i < step ? 'bg-emerald-400' : 'bg-muted/30'}`} initial={{ scaleX: 0 }} animate={{ scaleX: i < step ? 1 : 0.3 }} transition={{ delay: 0.3 + i * 0.3, duration: 0.4, ease: 'easeOut' }} style={{ transformOrigin: 'left' }} />
              <span className={`text-[9px] sm:text-xs ${i < step ? 'text-emerald-400 font-medium' : 'text-muted-foreground/50'}`}>{label}</span>
              {i < step && (
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.5 + i * 0.3, type: 'spring' }}>
                  <CheckCircle2 className="mx-auto mt-1 h-3 w-3 text-emerald-400" />
                </motion.div>
              )}
            </div>
          ))}
        </div>
      </motion.div>
      {step >= 3 && (
        <motion.div initial={{ opacity: 0, y: -10, x: 10 }} animate={{ opacity: 1, y: 0, x: 0 }} transition={{ type: 'spring', stiffness: 100 }} className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 mx-auto">
          <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
          <div>
            <p className="text-xs font-semibold text-emerald-400">Referral submitted!</p>
            <p className="text-xs text-muted-foreground/60">Priya submitted your referral to Google hiring team</p>
          </div>
        </motion.div>
      )}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: active ? 1 : 0 }} transition={{ delay: 2.5 }} className="text-center">
        <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-xs">No more &ldquo;did they see it?&rdquo; messages</Badge>
      </motion.div>
    </div>
  )
}

function GetReferredScene({ active }: { active: boolean }) {
  return (
    <div className="flex flex-col items-center gap-5 px-4 py-8 sm:py-12">
      <motion.img initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: active ? 1 : 0, scale: active ? 1 : 0.8 }} transition={{ delay: 0.2, type: 'spring', stiffness: 100 }} src="/logo-emblem.webp" alt="DirectRefer" className="h-16 w-16 object-contain" />
      <motion.h3 initial={{ opacity: 0, y: 10 }} animate={{ opacity: active ? 1 : 0, y: active ? 0 : 10 }} transition={{ delay: 0.5 }} className="font-display text-lg sm:text-xl font-bold text-foreground text-center">Stop applying into the void.</motion.h3>
      <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: active ? 1 : 0, y: active ? 0 : 8 }} transition={{ delay: 0.8 }} className="text-sm text-muted-foreground text-center max-w-xs">Get referred into your next role. It&rsquo;s free for job seekers.</motion.p>
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: active ? 1 : 0, y: active ? 0 : 8 }} transition={{ delay: 1.1 }}>
        <Button size="lg" className="rounded-full bg-primary px-8  text-sm">Find a professional {'\u2014'} it&rsquo;s free</Button>
      </motion.div>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: active ? 1 : 0 }} transition={{ delay: 1.5 }}>
        <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary text-xs">Pre-launch {'\u2022'} Early access</Badge>
      </motion.div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════
// Interactive Mock – 5-scene carousel
// ═══════════════════════════════════════════════════════════════

const SCENES = [
  { label: 'The Problem', component: TheProblemScene },
  { label: 'Discover', component: DiscoverScene },
  { label: 'Request', component: RequestScene },
  { label: 'Track', component: TrackScene },
  { label: 'Get Referred', component: GetReferredScene },
]
const SCENE_COUNT = 5
const SCENE_INTERVAL = 5000

export default function SceneCarousel() {
  const [idx, setIdx] = useState(0)
  const [playing, setPlaying] = useState(true)
  const next = () => setIdx(i => Math.min(i + 1, SCENE_COUNT - 1))
  const prev = () => setIdx(i => Math.max(i - 1, 0))

  useEffect(() => {
    if (!playing || idx === SCENE_COUNT - 1) return
    const t = setTimeout(next, SCENE_INTERVAL)
    return () => clearTimeout(t)
  }, [idx, playing])

  const Scene = SCENES[idx].component

  return (
    <div className="mx-auto max-w-3xl px-0 sm:px-4">
      <div className="overflow-hidden rounded-xl sm:rounded-2xl border border-border/60 bg-card shadow-2xl">
        <div className="flex items-center gap-2 border-b border-border/40 bg-muted/20 px-3 sm:px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          <div className="ml-3 hidden sm:flex h-6 flex-1 max-w-xs items-center rounded-md bg-muted/30 px-2.5 text-[11px] text-muted-foreground">www.directrefer.in</div>
          <div className="ml-auto flex items-center gap-1">
            <Badge variant="outline" className="hidden sm:inline-flex border-border/60 text-xs text-muted-foreground">{idx + 1}/{SCENE_COUNT}</Badge>
          </div>
        </div>
        <div className="flex items-center justify-between border-b border-border/30 bg-muted/10 px-3 sm:px-4 py-2">
          <span className="text-xs sm:text-xs font-medium text-muted-foreground/70">{SCENES[idx].label}</span>
          <div className="flex items-center gap-1">
            {SCENES.map((_, i) => (
              <button key={i} onClick={() => setIdx(i)} className={`h-2.5 min-w-[10px] rounded-full transition-all duration-300 ${i === idx ? 'w-7 bg-primary' : i < idx ? 'w-2.5 bg-primary/40' : 'w-2.5 bg-muted-foreground/20'}`} aria-label={`Go to scene ${i + 1}`} />
            ))}
          </div>
        </div>
        <div className="h-[300px] sm:h-[360px]">
          <AnimatePresence mode="wait">
            <motion.div key={idx} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.3 }}>
              <Scene active />
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="flex items-center justify-between border-t border-border/30 bg-muted/10 px-3 sm:px-4 py-2.5">
          <Button variant="ghost" size="sm" className="h-11 w-11 p-0 text-muted-foreground hover:text-foreground" onClick={prev} disabled={idx === 0}><SkipBack className="h-4 w-4" /></Button>
          <Button variant="ghost" size="sm" className="h-11 w-11 p-0 text-muted-foreground hover:text-foreground" onClick={() => setPlaying(p => !p)}>{playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}</Button>
          <Button variant="ghost" size="sm" className="h-11 w-11 p-0 text-muted-foreground hover:text-foreground" onClick={next} disabled={idx === SCENE_COUNT - 1}><SkipForward className="h-4 w-4" /></Button>
        </div>
      </div>
    </div>
  )
}
