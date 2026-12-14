import { useEffect, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router'
import { motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, CheckCircle2, FileText, AlertCircle, Send, RotateCcw, Clock, Trophy } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { ListSkeleton } from '@/components/ui/skeleton'
import { useIsMobile } from '@/hooks/use-mobile'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import { logAndCheckActivity } from '@/lib/suspiciousActivity'
import { cn } from '@/lib/utils'
import { isFeatureEnabled } from '@/config/features'
import { ScreeningProgress } from '@/components/ScreeningProgress'
import { VideoUpload } from '@/components/VideoUpload'
import { SkillsAssessment } from '@/components/SkillsAssessment'

interface Criteria {
  id: string
  name: string
  description: string
  category: string
  weight: number
}

interface ScreeningAnswer {
  criteria_id: string
  answer: string
}

interface PreviousAttempt {
  id: string
  score: number
  max_score: number
  passed: boolean
  created_at: string
  attempt_number: number
}

const COOLDOWN_DAYS = 7

export default function ScreeningSubmit() {
  const { jobId } = useParams<{ jobId: string }>()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [criteria, setCriteria] = useState<Criteria[]>([])
  const [answers, setAnswers] = useState<ScreeningAnswer[]>([])
  const [jobTitle, setJobTitle] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [existingAttempt, setExistingAttempt] = useState<string | null>(null)
  const [previousAttempts, setPreviousAttempts] = useState<PreviousAttempt[]>([])
  const [bestScore, setBestScore] = useState<number | null>(null)
  const [canRetake, setCanRetake] = useState(true)
  const [cooldownRemaining, setCooldownRemaining] = useState('')
  const [attemptNumber, setAttemptNumber] = useState(1)
  const [currentStep, setCurrentStep] = useState(0)
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [videoDuration, setVideoDuration] = useState<number | null>(null)
  const [skillsResults, setSkillsResults] = useState<Record<string, unknown> | null>(null)
  const [showPreviousAttempts, setShowPreviousAttempts] = useState(false)
  const isMobile = useIsMobile()

  useEffect(() => {
    if (!jobId || !user) return
    const load = async () => {
      setLoading(true)
      try {
        const { data: job } = await supabase.from('jobs').select('title').eq('id', jobId).maybeSingle()
        if (job) setJobTitle(job.title)

        const { data: allAttempts } = await supabase
          .from('screening_attempts')
          .select('id, score, max_score, passed, created_at')
          .eq('candidate_id', user.id)
          .eq('job_id', jobId)
          .order('created_at', { ascending: false })

        if (allAttempts && allAttempts.length > 0) {
          const passedAttempt = allAttempts.find(a => a.passed)
          if (passedAttempt) {
            setExistingAttempt(passedAttempt.id)
            setLoading(false)
            return
          }

          const best = Math.max(...allAttempts.map(a => a.score))
          setBestScore(best)
          setAttemptNumber(allAttempts.length + 1)

          const mappedAttempts: PreviousAttempt[] = allAttempts.map((a, idx) => ({
            id: a.id,
            score: a.score,
            max_score: a.max_score,
            passed: a.passed,
            created_at: a.created_at,
            attempt_number: allAttempts.length - idx,
          }))
          setPreviousAttempts(mappedAttempts)

          const lastAttempt = allAttempts[0]
          const lastDate = new Date(lastAttempt.created_at)
          const cooldownEnd = new Date(lastDate.getTime() + COOLDOWN_DAYS * 24 * 60 * 60 * 1000)
          const now = new Date()

          if (now < cooldownEnd) {
            setCanRetake(false)
            const remaining = cooldownEnd.getTime() - now.getTime()
            const days = Math.ceil(remaining / (24 * 60 * 60 * 1000))
            setCooldownRemaining(`${days} day${days !== 1 ? 's' : ''}`)
          }
        }

        const { data: crits } = await supabase
          .from('screening_criteria')
          .select('id, name, description, category, weight')
          .eq('is_active', true)

        if (crits) {
          setCriteria(crits)
          setAnswers(crits.map((c: Criteria) => ({ criteria_id: c.id, answer: '' })))
        }
      } catch (err) {
        console.error('Failed to load screening:', err)
        toast.error('Failed to load screening')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [jobId, user])

  const updateAnswer = (criteriaId: string, answer: string) => {
    setAnswers(prev => prev.map(a => a.criteria_id === criteriaId ? { ...a, answer } : a))
  }

  const allAnswered = answers.every(a => a.answer.trim().length > 0)

  const handleSubmit = async () => {
    if (!user || !jobId || !allAnswered) return
    setSubmitting(true)
    try {
      const rows = criteria.map((crit) => {
        const answer = answers.find(a => a.criteria_id === crit.id)
        return {
          candidate_id: user.id,
          job_id: jobId,
          criteria_id: crit.id,
          result: 'pending',
          details: { answer: answer?.answer ?? '' },
          evidence: {
            video_url: videoUrl,
            video_duration_seconds: videoDuration,
            skills_results: skillsResults,
          },
          status: 'pending_review',
        }
      })
      const { error: insertError } = await supabase.from('screening_attempts').insert(rows)
      if (insertError) throw insertError
      const { data: app } = await supabase
        .from('applications')
        .select('id')
        .eq('candidate_id', user.id)
        .eq('job_id', jobId)
        .maybeSingle()
      if (app) {
        const { updateApplicationStatus } = await import('@/lib/v2/applications')
        await updateApplicationStatus(app.id, 'screening', user.id)
      }
      toast.success('Screening submitted successfully!')
      void logAndCheckActivity('rapid_screening', { jobId })
        .then(({ blocked }) => {
          if (blocked) toast.warning('Unusual screening volume detected on your account. Please slow down.')
        })
      navigate(`/job-seeker/screening-results/${jobId}`)
    } catch (err) {
      console.error('Failed to submit screening:', err)
      toast.error('Couldn’t submit your answers. Nothing was saved. Try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="space-y-6 py-6"><ListSkeleton count={4} /></div>

  if (existingAttempt) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20">
        <CheckCircle2 className="h-12 w-12 text-emerald-500" />
        <h2 className="text-lg font-semibold">Already Screened</h2>
        <p className="text-sm text-muted-foreground text-center max-w-sm">
          You have already passed the screening for this position. You can proceed to request a referral.
        </p>
        <Link to="/job-seeker/browse-jobs">
          <Button className="bg-primary text-white shadow-sm hover:shadow-md transition-all duration-200">Browse Jobs</Button>
        </Link>
      </div>
    )
  }

  if (!canRetake && previousAttempts.length > 0) {
    return (
      <div className="space-y-6 max-w-2xl mx-auto">
        <div className="flex items-center gap-2">
          <Link to="/job-seeker/browse-jobs" className="text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <span className="text-xs text-muted-foreground">Back to jobs</span>
        </div>

        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="transition-[border-color,box-shadow] duration-200 hover:border-border/80 hover:shadow-sm">
            <CardContent className="p-6 text-center space-y-4">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/10">
                <Clock className="h-8 w-8 text-amber-500" />
              </div>
              <h2 className="text-lg font-semibold">Cooldown Period</h2>
              <p className="text-sm text-muted-foreground text-center max-w-sm">
                You can retake the screening in <span className="font-medium text-foreground">{cooldownRemaining}</span>.
                Minimum {COOLDOWN_DAYS} days between attempts.
              </p>
            </CardContent>
          </Card>
        </motion.div>

        {/* Attempt history */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <Card className="transition-[border-color,box-shadow] duration-200 hover:border-border/80 hover:shadow-sm">
            <CardContent className="p-5 space-y-3">
              <h3 className="text-sm font-semibold">Attempt History</h3>
              <div className="space-y-2">
                {previousAttempts.map((attempt) => (
                  <div
                    key={attempt.id}
                    className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-mono text-muted-foreground">#{attempt.attempt_number}</span>
                      <div>
                        <div className="flex items-center gap-2">
                          <Trophy className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-sm font-medium">{attempt.score}%</span>
                          {attempt.passed ? (
                            <Badge variant="success" className="text-xs">Passed</Badge>
                          ) : (
                            <Badge variant="secondary" className="text-xs">Failed</Badge>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {new Date(attempt.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {bestScore !== null && (
                <div className="flex items-center justify-between text-xs pt-2 border-t border-border/60">
                  <span className="text-muted-foreground">Best Score</span>
                  <span className="font-medium">{bestScore}%</span>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        <Link to="/job-seeker/browse-jobs">
          <Button variant="outline" className="w-full">Browse Jobs</Button>
        </Link>
      </div>
    )
  }

  const screeningSteps = [
    { id: 'questionnaire', label: 'Questionnaire', icon: FileText, timeEstimate: '~5 min' },
    { id: 'skills', label: 'Skills Assessment', icon: Trophy, timeEstimate: '~10 min' },
    ...(isFeatureEnabled('videoScreening')
      ? [{ id: 'video', label: 'Video Interview', icon: Send, timeEstimate: '~15 min' }]
      : []),
    { id: 'complete', label: 'Submit', icon: CheckCircle2, timeEstimate: '' },
  ]

  if (isMobile) {
    const totalSteps = criteria.length
    const currentCriteria = criteria[currentStep]
    const currentAnswer = currentCriteria ? answers.find(a => a.criteria_id === currentCriteria.id) : null

    return (
      <div className="bg-background">
        {attemptNumber > 1 && (
          <div className="pt-4">
            <Badge variant="outline" className="text-xs gap-1">
              <RotateCcw className="h-2.5 w-2.5" /> #{attemptNumber}
            </Badge>
          </div>
        )}

        <div className="pt-4 pb-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
            <span>Step {currentStep + 1} of {totalSteps}</span>
            <span>{Math.round(((currentStep + 1) / totalSteps) * 100)}%</span>
          </div>
          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-300"
              style={{ width: `${((currentStep + 1) / totalSteps) * 100}%` }}
            />
          </div>
        </div>

        <div className="py-3">
          <ScreeningProgress
            steps={screeningSteps}
            currentStepIndex={currentStep}
            variant="compact"
          />
        </div>

        {previousAttempts.length > 0 && (
          <div className="pb-3">
            <button
              onClick={() => setShowPreviousAttempts(!showPreviousAttempts)}
              className="w-full flex items-center justify-between text-xs font-medium text-muted-foreground py-2"
            >
              <span>Previous Attempts ({previousAttempts.length})</span>
              <motion.div animate={{ rotate: showPreviousAttempts ? 180 : 0 }} transition={{ duration: 0.2 }}>
                <ArrowRight className="h-3.5 w-3.5 rotate-90" />
              </motion.div>
            </button>
            <motion.div
              initial={false}
              animate={{ height: showPreviousAttempts ? 'auto' : 0, opacity: showPreviousAttempts ? 1 : 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="space-y-2 pb-2">
                {previousAttempts.map((attempt) => (
                  <div
                    key={attempt.id}
                    className="flex items-center justify-between rounded-xl border border-border/60 bg-card px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-mono text-muted-foreground">#{attempt.attempt_number}</span>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <Trophy className="h-3 w-3 text-muted-foreground" />
                          <span className="text-xs font-medium">{attempt.score}%</span>
                          {attempt.passed ? (
                            <Badge variant="success" className="text-xs">Passed</Badge>
                          ) : (
                            <Badge variant="secondary" className="text-xs">Failed</Badge>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {new Date(attempt.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
                {bestScore !== null && (
                  <div className="flex items-center justify-between text-xs pt-1.5 border-t border-border/60">
                    <span className="text-muted-foreground">Best Score</span>
                    <span className="font-medium">{bestScore}%</span>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}

        {!canRetake && cooldownRemaining && (
          <div className="pb-3">
            <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 shrink-0">
                  <Clock className="h-5 w-5 text-amber-500" />
                </div>
                <div>
                  <p className="text-sm font-medium">Cooldown Period</p>
                  <p className="text-xs text-muted-foreground">
                    Retake in <span className="font-medium text-foreground">{cooldownRemaining}</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {currentStep < totalSteps && currentCriteria && (
          <div className="pb-20">
            <div className="rounded-2xl border border-border/60 bg-card p-4 space-y-3">
              <div className="space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold leading-tight">{currentCriteria.name}</h3>
                  <Badge variant="secondary" className="shrink-0 text-xs capitalize">{currentCriteria.category}</Badge>
                </div>
                {currentCriteria.description && (
                  <p className="text-xs text-muted-foreground leading-relaxed">{currentCriteria.description}</p>
                )}
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span>Weight:</span>
                  <span className="font-medium text-foreground">{currentCriteria.weight}x</span>
                </div>
              </div>
              <Textarea
                value={currentAnswer?.answer ?? ''}
                onChange={(e) => updateAnswer(currentCriteria.id, e.target.value)}
                placeholder="Type your answer here..."
                className="min-h-[160px] text-sm resize-none rounded-xl border-border/60"
              />
            </div>
          </div>
        )}

        {currentStep < totalSteps && currentCriteria && (
          <div className="fixed bottom-[calc(64px+env(safe-area-inset-bottom,0px))] inset-x-0 z-30 bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-t border-border/40 py-3">
            <div className="flex items-center justify-between gap-3">
              <Button
                variant="outline"
                onClick={() => setCurrentStep(prev => Math.max(0, prev - 1))}
                disabled={currentStep === 0}
                className="h-12 px-4 rounded-xl"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div className="flex-1">
                <Button
                  onClick={() => setCurrentStep(prev => Math.min(totalSteps - 1, prev + 1))}
                  disabled={!currentAnswer?.answer.trim()}
                  className="w-full h-12 rounded-xl bg-primary text-white shadow-sm font-medium gap-2"
                >
                  {currentStep === totalSteps - 1 ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" /> Review
                    </>
                  ) : (
                    <>
                      Next <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}

        {currentStep === totalSteps && (
          <div className="pb-20 space-y-3">
            <div className="rounded-2xl border border-border/60 bg-card p-4 space-y-3">
              <h3 className="text-sm font-semibold">Review & Submit</h3>
              <div className="space-y-2 text-xs text-muted-foreground">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  <span>{criteria.length} questionnaire answers</span>
                </div>
                <div className="flex items-center gap-2">
                  {skillsResults ? (
                    <><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /><span>Skills assessment completed</span></>
                  ) : (
                    <><AlertCircle className="h-3.5 w-3.5 text-amber-500" /><span>Skills assessment skipped</span></>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {videoUrl ? (
                    <><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /><span>Video recorded ({videoDuration ?? 0}s)</span></>
                  ) : (
                    <><AlertCircle className="h-3.5 w-3.5 text-amber-500" /><span>{isFeatureEnabled('videoScreening') ? 'Video interview skipped' : 'Video interview not required'}</span></>
                  )}
                </div>
              </div>
            </div>
            <div className="fixed bottom-[calc(64px+env(safe-area-inset-bottom,0px))] inset-x-0 z-30 bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-t border-border/40 py-3">
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  onClick={() => setCurrentStep(totalSteps - 1)}
                  className="h-12 px-4 rounded-xl shrink-0"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={!allAnswered || submitting}
                  className="flex-1 h-12 rounded-xl bg-primary text-white shadow-sm font-medium gap-2"
                >
                  {submitting ? 'Submitting...' : <><Send className="h-4 w-4" /> Submit Screening</>}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="flex items-center gap-2">
        <Link to="/job-seeker/browse-jobs" className="text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <span className="text-xs text-muted-foreground">Back to jobs</span>
      </div>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <Card className="transition-[border-color,box-shadow] duration-200 hover:border-border/80 hover:shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-bold">Screening: {jobTitle}</h1>
                  {attemptNumber > 1 && (
                    <Badge variant="outline" className="text-xs gap-1">
                      <RotateCcw className="h-2.5 w-2.5" /> Attempt #{attemptNumber}
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  Answer all {criteria.length} questions to complete the screening
                </p>
              </div>
              {bestScore !== null && (
                <div className="text-right">
                  <div className="flex items-center gap-1 text-sm font-medium">
                    <Trophy className="h-3.5 w-3.5 text-muted-foreground" />
                    {bestScore}%
                  </div>
                  <p className="text-xs text-muted-foreground">Previous best</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      <ScreeningProgress
        steps={screeningSteps}
        currentStepIndex={currentStep}
        variant="compact"
      />

      {previousAttempts.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
          <Card className="transition-[border-color,box-shadow] duration-200 hover:border-border/80 hover:shadow-sm">
            <CardContent className="p-4">
              <h3 className="text-xs font-semibold mb-2">Previous Attempts</h3>
              <div className="flex flex-wrap gap-2">
                {previousAttempts.map((attempt) => (
                  <div
                    key={attempt.id}
                    className="flex items-center gap-1.5 rounded-md border border-border/60 px-2.5 py-1.5"
                  >
                    <span className="text-xs font-mono text-muted-foreground">#{attempt.attempt_number}</span>
                    <span className={cn(
                      'text-xs font-medium',
                      attempt.passed ? 'text-emerald-500' : 'text-muted-foreground',
                    )}>
                      {attempt.score}%
                    </span>
                    {attempt.passed && <CheckCircle2 className="h-3 w-3 text-emerald-500" />}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {currentStep === 0 && (
        <div className="space-y-4">
          {criteria.map((crit, i) => {
            const answer = answers.find(a => a.criteria_id === crit.id)
            return (
              <motion.div
                key={crit.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 * (i + 1) }}
              >
                <Card className="transition-[border-color,box-shadow] duration-200 hover:border-border/80 hover:shadow-sm">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold">{crit.name}</h3>
                        {crit.description && (
                          <p className="text-xs text-muted-foreground mt-0.5">{crit.description}</p>
                        )}
                      </div>
                      <Badge variant="secondary" className="shrink-0 text-xs capitalize">{crit.category}</Badge>
                    </div>
                    <Textarea
                      value={answer?.answer ?? ''}
                      onChange={(e) => updateAnswer(crit.id, e.target.value)}
                      placeholder="Type your answer here..."
                      className="min-h-[100px] text-sm"
                    />
                  </CardContent>
                </Card>
              </motion.div>
            )
          })}

          {criteria.length > 0 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
              <Card className="transition-[border-color,box-shadow] duration-200 hover:border-border/80 hover:shadow-sm">
                <CardContent className="p-5 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    {allAnswered ? (
                      <><CheckCircle2 className="h-4 w-4 text-emerald-500" /> All questions answered</>
                    ) : (
                      <><AlertCircle className="h-4 w-4 text-amber-500" /> {answers.filter(a => !a.answer.trim()).length} questions remaining</>
                    )}
                  </div>
                  <Button
                    onClick={() => setCurrentStep(1)}
                    disabled={!allAnswered}
                    className="bg-primary text-white shadow-sm hover:shadow-md transition-all duration-200 gap-2"
                  >
                    Next <ArrowRight className="h-4 w-4" />
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </div>
      )}

      {currentStep === 1 && user && jobId && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <SkillsAssessment
            jobId={jobId}
            userId={user.id}
            onComplete={(results) => {
              setSkillsResults(results as unknown as Record<string, unknown>)
              setCurrentStep(isFeatureEnabled('videoScreening') ? 2 : 3)
            }}
            onCancel={() => setCurrentStep(0)}
          />
        </motion.div>
      )}

      {currentStep === 2 && user && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          {isFeatureEnabled('videoScreening') ? (
            <VideoUpload
              userId={user.id}
              jobId={jobId}
              onUploadComplete={(url, duration) => {
                setVideoUrl(url)
                setVideoDuration(duration)
                setCurrentStep(3)
              }}
              onCancel={() => setCurrentStep(1)}
            />
          ) : (
            <Card>
              <CardContent className="p-6 text-center">
                <h3 className="text-sm font-semibold">Video interview unavailable</h3>
                <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-muted-foreground">
                  Video interviews are temporarily unavailable. Your questionnaire and skills answers
                  are enough for review — continue to submit.
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  <Button variant="outline" onClick={() => setCurrentStep(1)}>
                    <ArrowLeft className="mr-1.5 h-4 w-4" /> Back
                  </Button>
                  <Button onClick={() => setCurrentStep(3)}>
                    Continue <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </motion.div>
      )}

      {currentStep === 3 && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
          <Card className="transition-[border-color,box-shadow] duration-200 hover:border-border/80 hover:shadow-sm">
            <CardContent className="p-5 space-y-3">
              <h3 className="text-sm font-semibold">Review & Submit</h3>
              <div className="space-y-2 text-xs text-muted-foreground">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  <span>{criteria.length} questionnaire answers</span>
                </div>
                <div className="flex items-center gap-2">
                  {skillsResults ? (
                    <><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /><span>Skills assessment completed</span></>
                  ) : (
                    <><AlertCircle className="h-3.5 w-3.5 text-amber-500" /><span>Skills assessment skipped</span></>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {videoUrl ? (
                    <><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /><span>Video recorded ({videoDuration ?? 0}s)</span></>
                  ) : (
                    <><AlertCircle className="h-3.5 w-3.5 text-amber-500" /><span>{isFeatureEnabled('videoScreening') ? 'Video interview skipped' : 'Video interview not required'}</span></>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="transition-[border-color,box-shadow] duration-200 hover:border-border/80 hover:shadow-sm">
            <CardContent className="p-5 flex items-center justify-between">
              <Button variant="outline" onClick={() => setCurrentStep(isFeatureEnabled('videoScreening') ? 2 : 1)} className="gap-1.5">
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={!allAnswered || submitting}
                className="bg-primary text-white shadow-sm hover:shadow-md transition-all duration-200 gap-2"
              >
                {submitting ? 'Submitting...' : <><Send className="h-4 w-4" /> Submit Screening</>}
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  )
}
