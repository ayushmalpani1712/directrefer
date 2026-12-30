import { findable } from '@/lib/listing'
import { useBlocks } from '@/hooks/useBlocks'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { settleSentMessage } from '@/lib/settleSentMessage'
import { loadsOwnProfessional, mergeOwnProfessional } from '@/lib/ownProfessional'
import { useAuth } from '@/context/AuthContext'
import {
  GRADIENTS,
  type Professional,
  type ReferralRequest,
  type Role,
  type Conversation,
  type Message,
  type AppNotification,
  type Job,
  declineFeedback,
} from '@/data/constants'
import { supabase } from '@/lib/supabase'
import { mapNotificationType } from '@/lib/notificationMapping'
import { nextState, type ReferralAction, type ReferralActor } from '@/lib/referralFlow'
import { runReferralAction } from '@/lib/referralActions'
import { createReferralStatusTracker, referralNotice, referralUpdateNotice } from '@/lib/referralNotice'
import { shouldAskNps } from '@/lib/nps'
import { notifyNewMessage, notifyReferralUpdate, notifyUser } from '@/lib/notifications'
import { setWorkspaceCookie, getWorkspaceCookie, clearWorkspaceCookie } from '@/lib/utils'
import { logClientError } from '@/lib/log'
import { recordStateTransition } from '@/lib/v2/state-history'
import { autoAwardOnAcceptance } from '@/lib/incentives'
import { mergeSkills, normalizeSkills } from '@/lib/skills'
import { FriendlyDbError } from '@/lib/dbErrors'
import { fetchResumePaths } from '@/lib/resumePaths'
import type { CandidateFacts } from '@/lib/fresher'
import { fetchSavedCandidates, setCandidateSaved } from '@/lib/savedCandidates'
import { syncNotifPrefs } from '@/lib/notifPrefsSync'
import type { AccountOrigin } from '@/lib/capabilities'
import { formatLocation } from '@/lib/location'

async function loadDb() {
  return await import('@/lib/db')
}

const RATE_LIMIT = 5
const RATE_WINDOW_MS = 24 * 60 * 60 * 1000


export interface StudentProfile {
  name: string
  headline: string
  location: string
  email: string
  openToWork: boolean
  profileCompletion: number
  verified: boolean
  gradient: string
  bannerTheme?: string | null
  skills: string[]
  preferredRoles: string[]
  preferredCompanies: string[]
  expectedSalary: string
  careerInterests: string[]
  languages: string[]
  experience: { title: string; org: string; period: string; desc: string }[]
  education: { school: string; degree: string; period: string; detail: string }[]
  projects: { name: string; desc: string; tags: string[] }[]
  certifications: string[]
  achievements: string[]
  links: { linkedin: string; github: string; website: string }
  resumeFile?: { name: string; size: string; date: string; url?: string }
  noticePeriod?: string
  workPreference?: string
  whyFit?: string
}

export interface Candidate {
  id: string
  slug?: string
  name: string
  role: string
  company: string
  stage: string
  rating: number
  source: string
  gradient: string
  skills: string[]
  location: string
  exp: number
  profileRole?: string
  headline?: string
  facts?: CandidateFacts
}

interface AppState {
  role: Role
  setRole: (r: Role) => void
  roleLoaded: boolean
  ownProfileLoaded: boolean
  requestsLoaded: boolean
  roleUnknown: boolean
  isAdmin: boolean
  viewingAs: Role
  accountOrigin: AccountOrigin
  setViewingAs: (r: Role) => void
  authed: boolean
  loading: boolean
  logout: () => void

  professionals: Professional[]
  updateProfessional: (id: string, patch: Partial<Professional>) => Promise<boolean>
  updateRecruiter: (patch: Record<string, unknown>) => void

  student: StudentProfile
  updateStudent: (patch: Partial<StudentProfile>) => Promise<boolean>
  addStudentCertification: (cert: string) => void
  removeStudentCertification: (cert: string) => void
  addStudentAchievement: (ach: string) => void
  removeStudentAchievement: (ach: string) => void
  addStudentProject: (proj: { name: string; desc: string; tags: string[] }) => void
  removeStudentProject: (name: string) => void
  replaceStudentProject: (oldName: string, proj: { name: string; desc: string; tags: string[] }) => void
  addStudentSkill: (skill: string) => void
  removeStudentSkill: (skill: string) => void
  addStudentExperience: (exp: { title: string; org: string; period: string; desc: string }) => void
  removeStudentExperience: (index: number) => void
  addStudentEducation: (edu: { school: string; degree: string; period: string; detail: string }) => void
  removeStudentEducation: (index: number) => void
  setStudentResume: (file: { name: string; size: string; date: string; url?: string }) => void
  removeStudentResume: () => void

  bookmarks: string[]
  toggleBookmark: (id: string) => void
  savedCandidates: string[]
  toggleCandidate: (id: string) => void

  requests: ReferralRequest[]
  addRequest: (r: ReferralRequest) => Promise<{ ok: boolean; message?: string }>
  loadThread: (conversationId: string, older?: boolean) => Promise<boolean>
  referralAction: (id: string, action: ReferralAction, reason?: string) => Promise<boolean>
  setRequestStatus: (id: string, status: ReferralRequest['status'], passReason?: string) => Promise<boolean>
  advancePipelineStage: (id: string) => Promise<boolean>
  submitReferral: (id: string) => Promise<boolean>
  cancelReferral: (id: string) => Promise<boolean>
  updateApplicationStatus: (id: string, status: 'application_submitted' | 'closed') => Promise<boolean>
  referralsSentToday: number
  canSendReferral: boolean
  nextReferralReset: string

  conversations: Conversation[]
  setConversations: React.Dispatch<React.SetStateAction<Conversation[]>>
  sendMessage: (conversationId: string, text: string, kind?: 'text' | 'file', fileUrl?: string, fileName?: string) => Promise<boolean>
  markConversationRead: (id: string) => void
  startConversation: (targetUserId: string) => Promise<string | null>
  toggleStudentOpenToWork: (value: boolean) => Promise<boolean>
  toggleProfessionalOpenForReferrals: (value: boolean) => Promise<boolean>
  toggleProfessionalOpenToWork: (value: boolean) => Promise<boolean>

  notifications: AppNotification[]
  markNotificationRead: (id: string) => void
  markAllNotificationsRead: () => void
  unreadNotificationCount: number

  activity: { id: string; kind: string; text: string; time: string }[]

  jobs: Job[]
  setJobs: React.Dispatch<React.SetStateAction<Job[]>>
  updateJob: (id: string, patch: Partial<Job>, opts?: { silent?: boolean }) => Promise<boolean>

  candidates: { id: string; slug?: string; name: string; role: string; company: string; stage: string; rating: number; source: string; gradient: string; skills: string[]; location: string; exp: number; profileRole: string; headline?: string; facts?: CandidateFacts }[]
  refreshCandidates: () => Promise<void>

  myReferralCount: number
  myAcceptedCount: number
  myPendingCount: number
  myRejectedCount: number

  visibleProfessionals: Professional[]
  getUserOnlineStatus: (userId: string) => boolean

  npsOpen: boolean
  setNpsOpen: (open: boolean) => void
}

const Ctx = createContext<AppState | null>(null)

const VALID_ROLES: Role[] = ['individual', 'recruiter', 'admin']
const LEGACY_INDIVIDUAL = ['student', 'professional', 'job_seeker']

function asRole(value: string | null | undefined): Role | null {
  if (!value) return null
  if (LEGACY_INDIVIDUAL.includes(value)) return 'individual'
  return (VALID_ROLES as string[]).includes(value) ? (value as Role) : null
}

function readPersistedRole(): Role | null {
  try {
    const cookie = getWorkspaceCookie()
    const fromCookie = asRole(cookie)
    if (fromCookie) return fromCookie
  } catch { /* ignore */ }
  try {
    const stored = localStorage.getItem('dr_active_role')
    const fromStore = asRole(stored)
    if (fromStore) {
      setWorkspaceCookie(fromStore)
      return fromStore
    }
  } catch { /* ignore */ }
  return null
}

function persistRole(r: Role) {
  try { localStorage.setItem('dr_active_role', r) } catch { /* ignore */ }
  setWorkspaceCookie(r)
}

const VIEWING_AS_KEY = 'dr_viewing_as'
const VIEWING_AS_ROLES: Role[] = ['admin', 'individual', 'recruiter']

function readViewingAs(): Role {
  try {
    const stored = localStorage.getItem(VIEWING_AS_KEY)
    const viewing = asRole(stored)
    if (viewing && VIEWING_AS_ROLES.includes(viewing)) return viewing
  } catch { /* ignore */ }
  return 'admin'
}

function persistViewingAs(r: Role) {
  try {
    if (r === 'admin') localStorage.removeItem(VIEWING_AS_KEY)
    else localStorage.setItem(VIEWING_AS_KEY, r)
  } catch { /* ignore */ }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const [role, setRole] = useState<Role>(() => readPersistedRole() || 'individual')
  const [isAdmin, setIsAdmin] = useState(false)
  const [authed, setAuthed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [npsOpen, setNpsOpen] = useState(false)
  const [roleLoaded, setRoleLoaded] = useState(false)
  const [ownProfileLoaded, setOwnProfileLoaded] = useState(false)
  const [requestsLoaded, setRequestsLoaded] = useState(false)
  const [roleUnknown, setRoleUnknown] = useState(false)
  const [viewingAs, setViewingAsState] = useState<Role>(() => readViewingAs())
  const [accountOrigin, setAccountOrigin] = useState<AccountOrigin>(null)

  const setViewingAs = useCallback((r: Role) => {
    persistViewingAs(r)
    setViewingAsState(r)
  }, [])
  const roleRef = useRef<Role>(role)
  useEffect(() => { roleRef.current = role }, [role])

  // Persist active workspace role so page refreshes land on the correct workspace.
  // Only persist AFTER roleLoaded to avoid writing the default 'student' to cookie
  // before loadRealData has a chance to resolve the correct role from URL/DB.
  useEffect(() => { if (roleLoaded && !roleUnknown) persistRole(role) }, [role, roleLoaded, roleUnknown])

  const [professionals, setProfessionals] = useState<Professional[]>([])
  const [student, setStudent] = useState<StudentProfile>({
    name: '',
    headline: '',
    location: '',
    email: '',
    openToWork: false,
    profileCompletion: 0,
    verified: false,
    gradient: GRADIENTS[0],
    skills: [],
    preferredRoles: [],
    preferredCompanies: [],
    expectedSalary: '',
    careerInterests: [],
    languages: [],
    experience: [],
    education: [],
    projects: [],
    certifications: [],
    achievements: [],
    links: { linkedin: '', github: '', website: '' },
  })
  const studentSnapshotRef = useRef<StudentProfile>(student)
  const projectWriteChainRef = useRef<Promise<unknown>>(Promise.resolve())

  // Serializes project-column writes in gesture order so a later gesture's
  // full-state payload always lands after an earlier one (no stale overwrite).
  function queueProjectWrite(write: () => Promise<unknown>): Promise<unknown> {
    const run = projectWriteChainRef.current.then(write, write)
    projectWriteChainRef.current = run.catch(() => {})
    return run
  }
  const [bookmarks, setBookmarks] = useState<string[]>([])
  const [savedCandidates, setSavedCandidates] = useState<string[]>([])
  const [requests, setRequests] = useState<ReferralRequest[]>([])
  const referralStatusTracker = useRef(createReferralStatusTracker()).current
  useEffect(() => { referralStatusTracker.clear() }, [user?.id, referralStatusTracker])
  useEffect(() => { referralStatusTracker.seed(requests) }, [requests, referralStatusTracker])
  const [requestTimestamps, setRequestTimestamps] = useState<number[]>([])
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [jobs, setJobs] = useState<Job[]>([])
  const [candidates, setCandidates] = useState<{ id: string; slug?: string; name: string; role: string; company: string; stage: string; rating: number; source: string; gradient: string; skills: string[]; location: string; exp: number; profileRole: string; headline?: string; facts?: CandidateFacts }[]>([])

  const userId = user?.id
  const refreshCandidates = useCallback(async () => {
    if (!userId) return
    try {
      const { fetchCandidates } = await loadDb()
      const cands = await fetchCandidates(userId)
      setCandidates(cands)
    } catch { /* ignore */ }
  }, [userId])

  useEffect(() => {
    if (user?.id) setLoading(true)
    else if (!authLoading) setLoading(false)
  }, [user?.id, authLoading])

  // ── Load real data from Supabase when user is authenticated ──
  useEffect(() => {
    if (!user) {
      // User signed out — clear all state to prevent stale data bleed
      setConversations([])
      setProfessionals([])
      setRequests([])
      setRequestTimestamps([])
      setBookmarks([])
      setNotifications([])
      setJobs([])
      setCandidates([])
      setSavedCandidates([])
      setRole('individual')
      setAccountOrigin(null)
      setIsAdmin(false)
      setAuthed(false)
      setRoleLoaded(false)
      setOwnProfileLoaded(false)
      return
    }
    const currentUser = user
    setOwnProfileLoaded(false)

    // Clear all mutable state immediately on user change to prevent
    // stale data from a previous account bleeding into the new session.
    setConversations([])
    setProfessionals([])
    setRequests([])
    setRequestTimestamps([])
    setBookmarks([])
    setNotifications([])
    setJobs([])
    setCandidates([])
    setSavedCandidates([])

    async function loadRealData() {
      const userId = currentUser.id
      const meta = currentUser.user_metadata
      const [dbModule, userRowResult] = await Promise.all([
        loadDb(),
        supabase
          .from('users')
          .select('role, full_name, city, state, country, banner_theme')
          .eq('id', userId)
          .maybeSingle(),
      ])
      const { fetchProfessionals, fetchOwnProfessional, fetchReferrals, fetchConversations, fetchCandidates, fetchBookmarks, fetchNotifications, fetchJobs } = dbModule
      let ownRead = false

      // users.role is the single source of truth for routing. No metadata
      // fallback and no default: a missing row or an unrecognised value marks
      // the role unknown so guards stop instead of guessing job_seeker.
      const { data: userRow } = userRowResult
      const rawRole = userRow?.role as string | undefined
      const mappedRole: Role | null = rawRole === 'student' ? null : asRole(rawRole)
      setAccountOrigin(rawRole === 'job_seeker' || rawRole === 'professional' ? rawRole : null)

      if (mappedRole) {
        setRole(mappedRole)
        setIsAdmin(mappedRole === 'admin')
        setRoleUnknown(false)
        persistRole(mappedRole)
      } else {
        setRoleUnknown(true)
        setIsAdmin(false)
        clearWorkspaceCookie()
        try { localStorage.removeItem('dr_active_role') } catch { /* ignore */ }
      }
      setRoleLoaded(true)
      setAuthed(true)

      // Read name and location (inlined to avoid blocking data fetch)
      const rawName = userRow?.full_name || meta?.full_name || meta?.name || currentUser.email?.split('@')[0] || 'User'
      const displayName = rawName.trim() || currentUser.email?.split('@')[0] || 'User'
      const locationParts = formatLocation(userRow?.city, userRow?.state)
      setStudent((prev) => ({
        ...prev,
        name: displayName,
        email: currentUser.email || prev.email,
        location: locationParts || prev.location,
        bannerTheme: userRow?.banner_theme ?? prev.bannerTheme,
      }))

      // All critical data in parallel — profile included based on role
      const profilePromise = (mappedRole === 'individual' || mappedRole === 'admin')
        ? (async () => {
            const { candidateFieldsSupported, careerPrefsSupported } = await loadDb()
            const baseSelect = 'headline, is_open_to_work, certifications, achievements, projects, preferred_companies, preferred_role, skills, portfolio_url, github_url, website, experience, education, languages, resume_name, resume_size_bytes, resume_uploaded_at, avatar_color'
            const extraSelect = await candidateFieldsSupported()
              ? ', notice_period, work_preference, why_me'
              : ''
            const careerSelect = await careerPrefsSupported()
              ? ', career_interests, expected_salary'
              : ''
            const read = async () => ((await supabase
              .from('profiles_job_seeker')
              .select(baseSelect + extraSelect + careerSelect)
              .eq('user_id', userId)
              .maybeSingle()) as { data: Record<string, unknown> | null; error: unknown })
            const first = await read()
            if (first.error) return null
            if (first.data) {
              ownRead = true
              return { ...first.data, resume_url: (await fetchResumePaths([userId])).get(userId) }
            }
            await supabase
              .from('profiles_job_seeker')
              .upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true })
            const second = await read()
            ownRead = !second.error
            return second.data
          })()
        : mappedRole === 'recruiter'
            ? (async () => {
                await supabase
                  .from('profiles_recruiter')
                  .upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true })
                ownRead = true
                return null
              })()
            : Promise.resolve(null)

      const [profs, refs, convs, cands, profileData] = await Promise.allSettled([
        fetchProfessionals(userId),
        fetchReferrals(userId),
        fetchConversations(userId),
        mappedRole ? fetchCandidates(userId) : Promise.resolve([]),
        profilePromise,
      ])

      const list = profs.status === 'fulfilled' ? profs.value : []
      if (loadsOwnProfessional(mappedRole)) {
        const seekerRead = ownRead
        if (list.some((p) => p.id === userId)) {
          ownRead = mappedRole === 'individual' ? seekerRead : true
          setProfessionals(list)
        } else {
          const direct = await fetchOwnProfessional(userId).catch(() => ({ ok: false, professional: null }))
          ownRead = mappedRole === 'individual' ? seekerRead && direct.ok : direct.ok
          setProfessionals(mergeOwnProfessional(mappedRole, list, direct.professional, {
            id: userId,
            name: displayName,
            designation: '', company: '', industry: '', location: locationParts || '',
            yearsExp: 0, skills: [], responseRate: null, avgReplyHours: null,
            referralsCompleted: 0, rating: null, reviews: 0, verified: false,
            openForReferrals: false, isOpenToWork: false, maxPerMonth: 5,
            usedThisMonth: 0, successRate: null, followers: 0, joinedDaysAgo: 0,
            activityScore: 0, referralPolicy: '', openPositions: [], bio: '',
            badges: [], gradient: GRADIENTS[0], phone: '', whatsapp: '',
            email: currentUser.email ?? '', hiringTimeline: [],
            referralDuration: '', linkedinUrl: '', githubUrl: '',
          }))
        }
      } else if (list.length > 0) {
        setProfessionals(list)
      }
      setOwnProfileLoaded(ownRead)

      if (refs.status === 'fulfilled') {
        setRequests(refs.value)
        setRequestsLoaded(true)
        // Seed requestTimestamps from DB-loaded referrals so referralsSentToday
        // reflects real data across page refreshes (not just current session).
        const now = Date.now()
        setRequestTimestamps(
          refs.value
            .filter((r) => r.requesterId === currentUser.id && r.createdAt && now - new Date(r.createdAt).getTime() < RATE_WINDOW_MS)
            .map((r) => new Date(r.createdAt!).getTime())
        )
      }
      if (convs.status === 'fulfilled') setConversations(convs.value)
      if (cands.status === 'fulfilled' && cands.value.length > 0) setCandidates(cands.value)

      // Non-critical — load after first paint (deferred)
      Promise.allSettled([
        fetchBookmarks(userId),
        fetchNotifications(userId),
        fetchJobs(),
      ]).then(([bms, notifs, jbs]) => {
        if (bms.status === 'fulfilled') setBookmarks(bms.value)
        void syncNotifPrefs(userId)
        void fetchSavedCandidates(userId).then(setSavedCandidates)
        if (notifs.status === 'fulfilled' && notifs.value.length > 0) setNotifications(notifs.value)
        if (jbs.status === 'fulfilled' && jbs.value.length > 0) setJobs(jbs.value)
      })

      // Apply student profile data if available
      if (profileData.status === 'fulfilled' && profileData.value) {
        const pd = profileData.value as {
          headline?: string
          is_open_to_work?: boolean
          certifications?: unknown
          achievements?: unknown
          projects?: unknown
          preferred_companies?: string[]
          preferred_role?: string
          skills?: string[]
          portfolio_url?: string
          github_url?: string
          website?: string
          experience?: unknown
          education?: unknown
          languages?: unknown
          resume_url?: string
          resume_name?: string
          resume_size_bytes?: number
          resume_uploaded_at?: string
          notice_period?: string
          work_preference?: string
          why_me?: string
          career_interests?: string[]
          expected_salary?: string
          avatar_color?: string
        }
        setStudent((prev) => ({
          ...prev,
          headline: pd.headline ?? prev.headline,
          openToWork: pd.is_open_to_work ?? prev.openToWork,
          gradient: pd.avatar_color || prev.gradient,
          certifications: typeof pd.certifications === 'string' ? (() => { try { return JSON.parse(pd.certifications) } catch { return prev.certifications } })() : (pd.certifications ?? prev.certifications),
          achievements: typeof pd.achievements === 'string' ? (() => { try { return JSON.parse(pd.achievements) } catch { return prev.achievements } })() : (pd.achievements ?? prev.achievements),
          projects: typeof pd.projects === 'string' ? (() => { try { return JSON.parse(pd.projects) } catch { return prev.projects } })() : (pd.projects ?? prev.projects),
          preferredCompanies: pd.preferred_companies ?? prev.preferredCompanies,
          preferredRoles: pd.preferred_role ? pd.preferred_role.split(',').map((s: string) => s.trim()).filter(Boolean) : prev.preferredRoles,
          careerInterests: Array.isArray(pd.career_interests) ? pd.career_interests : prev.careerInterests,
          expectedSalary: pd.expected_salary ?? prev.expectedSalary,
          skills: pd.skills ? normalizeSkills(pd.skills) : prev.skills,
          noticePeriod: pd.notice_period ?? prev.noticePeriod,
          workPreference: pd.work_preference ?? prev.workPreference,
          whyFit: pd.why_me ?? prev.whyFit,
          links: {
            linkedin: pd.portfolio_url ?? prev.links.linkedin,
            github: pd.github_url ?? prev.links.github,
            website: pd.website ?? prev.links.website,
          },
          ...(pd.experience ? { experience: typeof pd.experience === 'string' ? (() => { try { return JSON.parse(pd.experience) } catch { return prev.experience } })() : pd.experience } : {}),
          ...(pd.education ? { education: typeof pd.education === 'string' ? (() => { try { return JSON.parse(pd.education) } catch { return prev.education } })() : pd.education } : {}),
          ...(pd.languages ? { languages: typeof pd.languages === 'string' ? (() => { try { return JSON.parse(pd.languages) } catch { return prev.languages } })() : pd.languages } : {}),
          ...(pd.resume_url ? {
            resumeFile: {
              name: pd.resume_name || 'Resume',
              size: pd.resume_size_bytes
                ? pd.resume_size_bytes > 1048576
                  ? `${(pd.resume_size_bytes / 1048576).toFixed(1)} MB`
                  : `${Math.round(pd.resume_size_bytes / 1024)} KB`
                : 'Unknown',
              date: pd.resume_uploaded_at
                ? new Date(pd.resume_uploaded_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                : '',
              url: pd.resume_url,
            },
          } : { resumeFile: undefined }),
        }))
      }
    }

    loadRealData()
      .catch((err) => { console.error('loadRealData failed:', err); logClientError(`loadRealData failed: ${err}`, 'app-context', 'error'); toast.error('Failed to load some data. Please refresh the page.') })
      .finally(() => setLoading(false))
    // Start retry scheduler for failed notifications
    import('@/lib/notificationRetry').then(({ startRetryScheduler }) => startRetryScheduler())

    // ── Real-time: notifications ──
    const notifChannel = supabase
      .channel('realtime-notifications')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${currentUser.id}` },
        async (payload) => {
          const { formatRelativeTime } = await loadDb()
          const row = payload.new as { id: string; type: string; title: string; description: string | null; read: boolean; created_at: string; entity_type?: string | null; entity_id?: string | null }
          setNotifications((prev) => [
            {
              id: row.id,
              type: mapNotificationType(row.type),
              title: row.title,
              description: row.description ?? '',
              time: formatRelativeTime(row.created_at),
              read: row.read,
              entity_type: row.entity_type ?? null,
              entity_id: row.entity_id ?? null,
            },
            ...prev,
          ])
        }
      )
      .subscribe()

    // ── Real-time: new conversations / messages ──
    const msgChannel = supabase
      .channel('realtime-messages')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `sender_id=neq.${currentUser.id}` },
        async (payload) => {
          const { formatRelativeTime, fetchConversations } = await loadDb()
          const msg = payload.new as { id: string; conversation_id?: string; sender_id?: string; content?: string; created_at: string; kind?: string }
          if (!msg.conversation_id || !msg.sender_id) return

          const newMessage: Message = {
            id: msg.id,
            from: 'them',
            text: msg.content ?? '',
            time: formatRelativeTime(msg.created_at),
            createdAt: msg.created_at,
            is_read: false,
            kind: (msg.kind === 'file' ? 'file' : 'text') as 'text' | 'file',
          }
          const isOwn = msg.sender_id === currentUser.id

          setConversations((prev) => {
            const existing = prev.find((c) => c.id === msg.conversation_id)
            if (existing) {
              // Conversation exists — append message (dedupe by id: the realtime
              // echo can race the optimistic send's mm- → UUID id swap)
              return prev.map((c) => {
                if (c.id !== msg.conversation_id) return c
                if (c.messages.some((m) => m.id === msg.id)) return c
                if (isOwn && c.messages.some((m) => m.id.startsWith('mm-') && m.text === (msg.content ?? ''))) return c
                return {
                  ...c,
                  lastMessage: msg.content ?? c.lastMessage,
                  time: formatRelativeTime(msg.created_at),
                  unread: isOwn ? c.unread : c.unread + 1,
                  messages: [...c.messages, { ...newMessage, from: isOwn ? ('me' as const) : ('them' as const) }],
                }
              })
            }
            // Conversation not in state yet — fetch it and prepend
            fetchConversations(currentUser.id).then((convs) => setConversations(convs)).catch(() => {})
            return prev
          })

          if (msg.content && !isOwn) {
            // Resolve sender name from conversations state
            const convName = currentConvsRef.current.find((c) => c.id === msg.conversation_id)?.name
            notifyNewMessage(convName || 'Someone', msg.content)
          }
        }
      )
      .subscribe()

    // ── Real-time: referral status changes ──
    const refChannel = supabase
      .channel('realtime-referrals')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'referrals', filter: `requester_id=eq.${currentUser.id}` },
        async (payload) => {
          const { fetchReferrals } = await loadDb()
          const ref = payload.new as { id?: string; status?: string; requester_id?: string; job_title?: string }
          const statusChanged = referralStatusTracker.changed(ref.id, ref.status)
          fetchReferrals(currentUser.id).then((refs) => setRequests(refs)).catch((err) => { console.error('Failed to refresh referrals:', err); logClientError(`Real-time referral refresh failed: ${err}`, 'realtime', 'warning'); toast.error('Failed to refresh referrals') })
          const notice = statusChanged && ref.job_title ? referralUpdateNotice(ref.status, ref.job_title) : null
          if (notice) notifyReferralUpdate(notice.title, notice.body)
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'referrals', filter: `professional_id=eq.${currentUser.id}` },
        async () => {
          const { fetchReferrals } = await loadDb()
          fetchReferrals(currentUser.id).then((refs) => setRequests(refs)).catch((err) => { logClientError(`Real-time referral refresh failed: ${err}`, 'realtime', 'warning') })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(notifChannel)
      supabase.removeChannel(msgChannel)
      supabase.removeChannel(refChannel)
    }
  }, [user?.id])

  const blocks = useBlocks(user?.id)
  const visibleProfessionals = useMemo(() => findable(professionals).filter((p) => !blocks.hidden.has(p.id)), [professionals, blocks])
  const shownConversations = useMemo(() => (blocks.hidden.size ? conversations.filter((c) => !c.otherUserId || !blocks.hidden.has(c.otherUserId)) : conversations), [conversations, blocks])
  const shownCandidates = useMemo(() => (blocks.hidden.size ? candidates.filter((c) => !blocks.hidden.has(c.id)) : candidates), [candidates, blocks])

  const referralsSentToday = useMemo(() => {
    const now = Date.now()
    return requestTimestamps.filter((t) => now - t < RATE_WINDOW_MS).length
  }, [requestTimestamps])

  const canSendReferral = referralsSentToday < RATE_LIMIT

  const nextReferralReset = useMemo(() => {
    if (requestTimestamps.length === 0) return 'Now'
    const recent = requestTimestamps.filter((t) => Date.now() - t < RATE_WINDOW_MS)
    if (recent.length === 0) return 'Now'
    const oldest = Math.min(...recent)
    const resetAt = new Date(oldest + RATE_WINDOW_MS)
    const diff = resetAt.getTime() - Date.now()
    if (diff <= 0) return 'Now'
    const hours = Math.floor(diff / (1000 * 60 * 60))
    const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`
  }, [requestTimestamps])

  const updateProfessional = useCallback(async (id: string, patch: Partial<Professional>) => {
    const { updateUserProfile, updateProfessionalProfile, companyDomainSupported } = await loadDb()
    // Snapshot previous state for rollback
    const prevProfessionals = professionals
    setProfessionals((prev) => {
      const idx = prev.findIndex((p) => p.id === id)
      if (idx >= 0) {
        return prev.map((p) => (p.id === id ? { ...p, ...patch } : p))
      }
      return [...prev, {
        id,
        name: patch.name ?? user?.user_metadata?.full_name ?? user?.email?.split('@')[0] ?? '',
        designation: patch.designation ?? '',
        company: patch.company ?? '',
        industry: patch.industry ?? '',
        location: patch.location ?? '',
        yearsExp: patch.yearsExp ?? 0,
        skills: patch.skills ?? [],
        responseRate: null,
        avgReplyHours: null,
        referralsCompleted: 0,
        rating: null,
        reviews: 0,
        verified: false,
        openForReferrals: patch.openForReferrals ?? false,
        isOpenToWork: patch.isOpenToWork ?? false,
        maxPerMonth: patch.maxPerMonth ?? 5,
        usedThisMonth: 0,
        successRate: null,
        followers: 0,
        joinedDaysAgo: 0,
        activityScore: 0,
        referralPolicy: patch.referralPolicy ?? '',
        openPositions: patch.openPositions ?? [],
        bio: patch.bio ?? '',
        badges: [],
        gradient: ' ',
        phone: '',
        whatsapp: '',
        email: user?.email ?? '',
        hiringTimeline: [],
        referralDuration: '',
        linkedinUrl: patch.linkedinUrl ?? '',
        githubUrl: patch.githubUrl ?? '',
        college: patch.college ?? undefined,
      }]
    })
    if (user) {
      const userPatch: Record<string, unknown> = {}
      if (patch.name !== undefined) userPatch.full_name = patch.name
      if (patch.location !== undefined) {
        const parts = patch.location.split(',').map((s: string) => s.trim())
        if (parts.length >= 2) { userPatch.city = parts[0]; userPatch.state = parts[1] }
        else if (parts[0]) userPatch.city = parts[0]
      }
      if (patch.linkedinUrl !== undefined) userPatch.linkedin = patch.linkedinUrl

      const profilePatch: Record<string, unknown> = {}
      if (patch.company !== undefined) profilePatch.company_name = patch.company
      if (patch.companyDomain !== undefined && await companyDomainSupported()) profilePatch.company_domain = patch.companyDomain
      if (patch.designation !== undefined) profilePatch.job_title = patch.designation
      if (patch.industry !== undefined) profilePatch.department = patch.industry
      if (patch.yearsExp !== undefined) profilePatch.years_experience = patch.yearsExp
      if (patch.openForReferrals !== undefined) profilePatch.open_for_referrals = patch.openForReferrals
      if (patch.isOpenToWork !== undefined) profilePatch.is_open_to_work = patch.isOpenToWork
      if (patch.maxPerMonth !== undefined) profilePatch.referral_capacity = patch.maxPerMonth
      if (patch.referralPolicy !== undefined) profilePatch.referral_policy = patch.referralPolicy
      if (patch.referralNeeds !== undefined) profilePatch.referral_needs = patch.referralNeeds
      if (patch.bio !== undefined) profilePatch.bio = patch.bio
      if (patch.skills) profilePatch.skills = patch.skills
      if (patch.openPositions) profilePatch.open_positions = patch.openPositions
      if (patch.githubUrl !== undefined) profilePatch.github_url = patch.githubUrl
      if (patch.college !== undefined) profilePatch.college = patch.college
      if (patch.experience !== undefined) profilePatch.experience = patch.experience
      if (patch.gradient !== undefined) profilePatch.avatar_color = patch.gradient
      try {
        if (Object.keys(userPatch).length > 0 && !(await updateUserProfile(id, userPatch))) {
          throw new Error('user profile write failed')
        }
        if (Object.keys(profilePatch).length > 0) await updateProfessionalProfile(id, profilePatch)
        return true
      } catch {
        setProfessionals(prevProfessionals)
        toast.error('Failed to save changes. Please try again.')
        return false
      }
    }
    return true
  }, [user, professionals])

  const updateRecruiter = useCallback(async (patch: Record<string, unknown>) => {
    const { updateRecruiterProfile } = await loadDb()
    if (user) {
      try {
        await updateRecruiterProfile(user.id, patch)
      } catch (err) {
        toast.error('Something went wrong. Please try again.')
        throw err
      }
    }
  }, [user])

  const updateStudent = useCallback(async (patch: Partial<StudentProfile>) => {
    const { updateUserProfile, updateJobSeekerProfile } = await loadDb()
    // Snapshot previous state for rollback
    const prev = studentSnapshotRef.current
    setStudent((s) => {
      const next = { ...s, ...patch }
      studentSnapshotRef.current = next
      return next
    })
    if (user) {
      const userPatch: Record<string, unknown> = {}
      if (patch.name !== undefined) userPatch.full_name = patch.name
      if (patch.bannerTheme !== undefined) userPatch.banner_theme = patch.bannerTheme
      if (patch.location !== undefined) {
        const parts = patch.location.split(',').map((s: string) => s.trim())
        if (parts.length >= 2) { userPatch.city = parts[0]; userPatch.state = parts[1] }
        else if (parts.length === 1) { userPatch.city = parts[0] }
      }
      const profilePatch: Record<string, unknown> = {}
      if (patch.skills !== undefined) profilePatch.skills = patch.skills
      if (patch.preferredRoles !== undefined) profilePatch.preferred_role = patch.preferredRoles.join(', ')
      if (patch.preferredCompanies !== undefined) profilePatch.preferred_companies = patch.preferredCompanies
      if (patch.experience !== undefined) {
        profilePatch.experience_years = patch.experience.length
        profilePatch.experience = patch.experience
      }
      if (patch.education !== undefined) {
        profilePatch.education = patch.education
        if (patch.education?.[0]?.school) profilePatch.college = patch.education[0].school
        if (patch.education?.[0]?.degree) profilePatch.qualification = patch.education[0].degree
        if (patch.education?.[0]?.period) {
          const year = parseInt(patch.education[0].period)
          if (!isNaN(year)) profilePatch.graduation_year = year
        }
      }
      if (patch.languages !== undefined) profilePatch.languages = patch.languages
      if (patch.links && patch.links.linkedin !== undefined) profilePatch.portfolio_url = patch.links.linkedin
      if (patch.links && patch.links.github !== undefined) profilePatch.github_url = patch.links.github
      if (patch.headline !== undefined) profilePatch.headline = patch.headline
      if (patch.openToWork !== undefined) profilePatch.is_open_to_work = patch.openToWork
      if (patch.certifications !== undefined) profilePatch.certifications = patch.certifications
      if (patch.achievements !== undefined) profilePatch.achievements = patch.achievements
      if (patch.projects !== undefined) profilePatch.projects = patch.projects
      if (patch.gradient !== undefined) profilePatch.avatar_color = patch.gradient
      if (patch.careerInterests !== undefined || patch.expectedSalary !== undefined) {
        const { careerPrefsSupported } = await loadDb()
        if (await careerPrefsSupported()) {
          if (patch.careerInterests !== undefined) profilePatch.career_interests = patch.careerInterests
          if (patch.expectedSalary !== undefined) profilePatch.expected_salary = patch.expectedSalary
        }
      }

      const profilePatchBase = { ...profilePatch } as Record<string, unknown>

      try {
        if (Object.keys(userPatch).length > 0 && !(await updateUserProfile(user.id, userPatch))) {
          throw new Error('user profile write failed')
        }
        if (Object.keys(profilePatchBase).length > 0) await updateJobSeekerProfile(user.id, profilePatchBase)

      // Phase 2 candidate fields — best-effort so older DBs (migration not applied yet)
      // don't break the rest of the profile save.
      if (patch.noticePeriod !== undefined || patch.workPreference !== undefined || patch.whyFit !== undefined) {
        const { candidateFieldsSupported } = await loadDb()
        const supported = await candidateFieldsSupported()
        if (supported) {
          const extra: Record<string, unknown> = {}
          if (patch.noticePeriod !== undefined) extra.notice_period = patch.noticePeriod
          if (patch.workPreference !== undefined) extra.work_preference = patch.workPreference
          if (patch.whyFit !== undefined) extra.why_me = patch.whyFit
            await updateJobSeekerProfile(user.id, extra)
          }
        }
        return true
      } catch {
        setStudent(prev)
        studentSnapshotRef.current = prev
        toast.error('Failed to save changes. Please try again.')
        return false
      }
    }
    return true
  }, [user, student])

  const addStudentCertification = useCallback(async (cert: string) => {
    const { updateJobSeekerProfile } = await loadDb()
    const prev = studentSnapshotRef.current
    setStudent((p) => {
      const next = { ...p, certifications: [...p.certifications, cert] }
      studentSnapshotRef.current = next
      return next
    })
    if (user) updateJobSeekerProfile(user.id, { certifications: [...student.certifications, cert] }).catch(() => { setStudent(prev); studentSnapshotRef.current = prev; toast.error('Failed to save. Please try again.') })
  }, [user, student.certifications])

  const addStudentAchievement = useCallback(async (ach: string) => {
    const { updateJobSeekerProfile } = await loadDb()
    const prev = studentSnapshotRef.current
    setStudent((p) => {
      const next = { ...p, achievements: [...p.achievements, ach] }
      studentSnapshotRef.current = next
      return next
    })
    if (user) updateJobSeekerProfile(user.id, { achievements: [...student.achievements, ach] }).catch(() => { setStudent(prev); studentSnapshotRef.current = prev; toast.error('Failed to save. Please try again.') })
  }, [user, student.achievements])

  const addStudentProject = useCallback(async (proj: { name: string; desc: string; tags: string[] }) => {
    const { updateJobSeekerProfile } = await loadDb()
    const prev = studentSnapshotRef.current
    setStudent((p) => {
      const next = { ...p, projects: [...p.projects, proj] }
      studentSnapshotRef.current = next
      return next
    })
    if (user) queueProjectWrite(() => updateJobSeekerProfile(user.id, { projects: [...student.projects, proj] })).catch(() => { setStudent(prev); studentSnapshotRef.current = prev; toast.error('Failed to save. Please try again.') })
  }, [user, student.projects])

  const addStudentSkill = useCallback(async (skill: string) => {
    const { updateJobSeekerProfile } = await loadDb()
    const prev = studentSnapshotRef.current
    setStudent((p) => {
      const next = { ...p, skills: mergeSkills(p.skills, skill) }
      studentSnapshotRef.current = next
      return next
    })
    if (user) updateJobSeekerProfile(user.id, { skills: mergeSkills(student.skills, skill) }).catch(() => { setStudent(prev); studentSnapshotRef.current = prev; toast.error('Failed to save. Please try again.') })
  }, [user, student.skills])

  const removeStudentSkill = useCallback(async (skill: string) => {
    const { updateJobSeekerProfile } = await loadDb()
    const prev = studentSnapshotRef.current
    setStudent((p) => {
      const next = { ...p, skills: p.skills.filter((s) => s !== skill) }
      studentSnapshotRef.current = next
      return next
    })
    if (user) updateJobSeekerProfile(user.id, { skills: student.skills.filter((s) => s !== skill) }).catch(() => { setStudent(prev); studentSnapshotRef.current = prev; toast.error('Failed to save. Please try again.') })
  }, [user, student.skills])

  const removeStudentCertification = useCallback(async (cert: string) => {
    const { updateJobSeekerProfile } = await loadDb()
    const prev = studentSnapshotRef.current
    setStudent((p) => {
      const next = { ...p, certifications: p.certifications.filter((c) => c !== cert) }
      studentSnapshotRef.current = next
      return next
    })
    if (user) updateJobSeekerProfile(user.id, { certifications: student.certifications.filter((c) => c !== cert) }).catch(() => { setStudent(prev); studentSnapshotRef.current = prev; toast.error('Failed to save. Please try again.') })
  }, [user, student.certifications])

  const removeStudentAchievement = useCallback(async (ach: string) => {
    const { updateJobSeekerProfile } = await loadDb()
    const prev = studentSnapshotRef.current
    setStudent((p) => {
      const next = { ...p, achievements: p.achievements.filter((a) => a !== ach) }
      studentSnapshotRef.current = next
      return next
    })
    if (user) updateJobSeekerProfile(user.id, { achievements: student.achievements.filter((a) => a !== ach) }).catch(() => { setStudent(prev); studentSnapshotRef.current = prev; toast.error('Failed to save. Please try again.') })
  }, [user, student.achievements])

  const removeStudentProject = useCallback(async (name: string) => {
    const { updateJobSeekerProfile } = await loadDb()
    const prev = studentSnapshotRef.current
    setStudent((p) => {
      const next = { ...p, projects: p.projects.filter((pr) => pr.name !== name) }
      studentSnapshotRef.current = next
      return next
    })
    if (user) queueProjectWrite(() => updateJobSeekerProfile(user.id, { projects: student.projects.filter((p) => p.name !== name) })).catch(() => { setStudent(prev); studentSnapshotRef.current = prev; toast.error('Failed to save. Please try again.') })
  }, [user, student.projects])

  const replaceStudentProject = useCallback(async (oldName: string, proj: { name: string; desc: string; tags: string[] }) => {
    const { updateJobSeekerProfile } = await loadDb()
    const prev = studentSnapshotRef.current
    const base = student.projects
    const exists = base.some((pr) => pr.name === oldName)
    const projects = exists ? base.map((pr) => (pr.name === oldName ? proj : pr)) : [...base, proj]
    const next = { ...student, projects }
    studentSnapshotRef.current = next
    setStudent(next)
    if (user) queueProjectWrite(() => updateJobSeekerProfile(user.id, { projects: projects })).catch(() => { setStudent(prev); studentSnapshotRef.current = prev; toast.error('Failed to save. Please try again.') })
  }, [user, student])

  const addStudentExperience = useCallback(async (exp: { title: string; org: string; period: string; desc: string }) => {
    const { updateJobSeekerProfile } = await loadDb()
    const prev = studentSnapshotRef.current
    setStudent((p) => {
      const next = { ...p, experience: [...p.experience, exp] }
      studentSnapshotRef.current = next
      return next
    })
    if (user) {
      const updatedExp = [...student.experience, exp]
      updateJobSeekerProfile(user.id, { experience_years: updatedExp.length, experience: updatedExp }).catch(() => { setStudent(prev); studentSnapshotRef.current = prev; toast.error('Failed to save. Please try again.') })
    }
  }, [user, student.experience])

  const removeStudentExperience = useCallback(async (index: number) => {
    const { updateJobSeekerProfile } = await loadDb()
    const prev = studentSnapshotRef.current
    setStudent((p) => {
      const next = { ...p, experience: p.experience.filter((_, i) => i !== index) }
      studentSnapshotRef.current = next
      return next
    })
    if (user) {
      const updatedExp = student.experience.filter((_, i) => i !== index)
      updateJobSeekerProfile(user.id, { experience_years: updatedExp.length, experience: updatedExp }).catch(() => { setStudent(prev); studentSnapshotRef.current = prev; toast.error('Failed to save. Please try again.') })
    }
  }, [user, student.experience])

  const addStudentEducation = useCallback(async (edu: { school: string; degree: string; period: string; detail: string }) => {
    const { updateJobSeekerProfile } = await loadDb()
    const prev = studentSnapshotRef.current
    setStudent((p) => {
      const next = { ...p, education: [...p.education, edu] }
      studentSnapshotRef.current = next
      return next
    })
    if (user) {
      const next = [...student.education, edu]
      updateJobSeekerProfile(user.id, { education: next, college: next[0]?.school || edu.school, qualification: next[0]?.degree || edu.degree }).catch(() => { setStudent(prev); studentSnapshotRef.current = prev; toast.error('Failed to save. Please try again.') })
    }
  }, [user, student.education])

  const removeStudentEducation = useCallback(async (index: number) => {
    const { updateJobSeekerProfile } = await loadDb()
    const prev = studentSnapshotRef.current
    setStudent((p) => {
      const next = { ...p, education: p.education.filter((_, i) => i !== index) }
      studentSnapshotRef.current = next
      return next
    })
    if (user) {
      const next = student.education.filter((_, i) => i !== index)
      updateJobSeekerProfile(user.id, { education: next, college: next[0]?.school || null, qualification: next[0]?.degree || null }).catch(() => { setStudent(prev); studentSnapshotRef.current = prev; toast.error('Failed to save. Please try again.') })
    }
  }, [user, student.education])

  const removeStudentResume = useCallback(async () => {
    const { updateJobSeekerProfile } = await loadDb()
    let removed: StudentProfile['resumeFile']
    setStudent((prev) => {
      const { resumeFile, ...rest } = prev
      removed = resumeFile
      return rest
    })
    if (user) {
      const resumePatch: Record<string, unknown> = { resume_url: null, resume_name: null, resume_size_bytes: null, resume_uploaded_at: null }
      const ok = await updateJobSeekerProfile(user.id, resumePatch).catch(() => false)
      if (!ok) {
        if (removed) setStudent((prev) => ({ ...prev, resumeFile: removed }))
        toast.error('Couldn’t remove your resume. Try again.')
      }
    }
  }, [user])

  const setStudentResume = useCallback((file: { name: string; size: string; date: string; url?: string }) => {
    setStudent((prev) => ({ ...prev, resumeFile: file }))
  }, [])

  const toggleBookmark = useCallback(async (id: string) => {
    const { toggleBookmark: toggleBookmarkDb } = await loadDb()
    const wasBookmarked = bookmarks.includes(id)
    setBookmarks((b) => (b.includes(id) ? b.filter((x) => x !== id) : [...b, id]))
    if (!user) return
    const undo = () => {
      toast.error('Something went wrong. Please try again.')
      setBookmarks((b) => (wasBookmarked ? (b.includes(id) ? b : [...b, id]) : b.filter((x) => x !== id)))
    }
    toggleBookmarkDb(user.id, id).then((ok) => { if (!ok) undo() }).catch(undo)
  }, [user, bookmarks])

  const toggleCandidate = useCallback((candidateId: string) => {
    const wasSaved = savedCandidates.includes(candidateId)
    setSavedCandidates((prev) => (wasSaved ? prev.filter((id) => id !== candidateId) : prev.includes(candidateId) ? prev : [...prev, candidateId]))
    if (!user) return
    void setCandidateSaved(user.id, candidateId, !wasSaved).then((ok) => {
      if (ok) return
      toast.error('Something went wrong. Please try again.')
      setSavedCandidates((prev) => (wasSaved ? (prev.includes(candidateId) ? prev : [...prev, candidateId]) : prev.filter((id) => id !== candidateId)))
    })
  }, [user, savedCandidates])

  const toggleStudentOpenToWork = useCallback(async (value: boolean): Promise<boolean> => {
    if (!user) return false
    let prevValue = false
    setStudent((s) => { prevValue = s.openToWork; return { ...s, openToWork: value } })
    try {
      // Try RPC first (bypasses RLS like professional toggle does)
      const { error: rpcErr } = await supabase.rpc('upsert_jobseeker_toggle', {
        p_user_id: user.id,
        p_field: 'is_open_to_work',
        p_value: value,
      })
      if (rpcErr) {
        // Fallback: use upsert directly
        const { error: upsertErr } = await supabase
          .from('profiles_job_seeker')
          .upsert({ user_id: user.id, is_open_to_work: value }, { onConflict: 'user_id' })
        if (upsertErr) {
          throw new Error(upsertErr.message)
        }
      }
      const { data: verify } = await supabase
        .from('profiles_job_seeker')
        .select('is_open_to_work')
        .eq('user_id', user.id)
        .single()
      if (verify?.is_open_to_work !== value) {
        throw new Error('Toggle value did not persist in database')
      }
      return true
    } catch (err) {
      setStudent((s) => ({ ...s, openToWork: prevValue }))
      toast.error('Failed to update toggle. Please try again.')
      return false
    }
  }, [user])

  const toggleProfessionalOpenForReferrals = useCallback(async (value: boolean): Promise<boolean> => {
    if (!user) return false
    let prevValue = false
    setProfessionals((prev) => {
      const idx = prev.findIndex((p) => p.id === user.id)
      if (idx >= 0) { prevValue = prev[idx].openForReferrals; return prev.map((p) => p.id === user.id ? { ...p, openForReferrals: value } : p) }
      // User not yet in array — create a minimal entry so the toggle reflects immediately
      return [...prev, {
        id: user.id,
        name: user.user_metadata?.full_name ?? user.email?.split('@')[0] ?? 'User',
        designation: '', company: '', industry: '', location: '',
        yearsExp: 0, skills: [], responseRate: null, avgReplyHours: null,
        referralsCompleted: 0, rating: null, reviews: 0, verified: false,
        openForReferrals: value, isOpenToWork: false, maxPerMonth: 5,
        usedThisMonth: 0, successRate: null, followers: 0, joinedDaysAgo: 0,
        activityScore: 0, referralPolicy: '', openPositions: [], bio: '',
        badges: [], gradient: ' ',
        phone: '', whatsapp: '', email: user.email ?? '',
        hiringTimeline: [], referralDuration: '', linkedinUrl: '', githubUrl: '',
      }]
    })
    try {
      const { upsertProfessionalField } = await loadDb()
      await upsertProfessionalField(user.id, 'open_for_referrals', value)
      const { data: verify } = await supabase
        .from('profiles_professional')
        .select('open_for_referrals')
        .eq('user_id', user.id)
        .single()
      if (verify?.open_for_referrals !== value) {
        throw new Error('Toggle value did not persist in database')
      }
      return true
    } catch (err) {
      setProfessionals((prev) => prev.map((p) => p.id === user.id ? { ...p, openForReferrals: prevValue } : p))
      toast.error('Failed to update toggle. Please try again.')
      return false
    }
  }, [user])

  const toggleProfessionalOpenToWork = useCallback(async (value: boolean): Promise<boolean> => {
    if (!user) return false
    let prevValue = false
    setProfessionals((prev) => {
      const idx = prev.findIndex((p) => p.id === user.id)
      if (idx >= 0) {
        prevValue = prev[idx].isOpenToWork
        return prev.map((p) => p.id === user.id ? { ...p, isOpenToWork: value } : p)
      }
      return [...prev, {
        id: user.id,
        name: user.user_metadata?.full_name ?? user.email?.split('@')[0] ?? 'User',
        designation: '', company: '', industry: '', location: '',
        yearsExp: 0, skills: [], responseRate: null, avgReplyHours: null,
        referralsCompleted: 0, rating: null, reviews: 0, verified: false,
        openForReferrals: true, isOpenToWork: value, maxPerMonth: 5,
        usedThisMonth: 0, successRate: null, followers: 0, joinedDaysAgo: 0,
        activityScore: 0, referralPolicy: '', openPositions: [], bio: '',
        badges: [], gradient: ' ',
        phone: '', whatsapp: '', email: user.email ?? '',
        hiringTimeline: [], referralDuration: '', linkedinUrl: '', githubUrl: '',
      }]
    })
    try {
      const { upsertProfessionalField } = await loadDb()
      await upsertProfessionalField(user.id, 'is_open_to_work', value)
      const { data: verify } = await supabase
        .from('profiles_professional')
        .select('is_open_to_work')
        .eq('user_id', user.id)
        .single()
      if (verify?.is_open_to_work !== value) {
        throw new Error('Toggle value did not persist in database')
      }
      return true
    } catch (err) {
      setProfessionals((prev) => prev.map((p) => p.id === user.id ? { ...p, isOpenToWork: prevValue } : p))
      toast.error('Failed to update toggle. Please try again.')
      return false
    }
  }, [user])

  const addRequest = useCallback(async (r: ReferralRequest): Promise<{ ok: boolean; message?: string }> => {
    if (!user || !r.professionalId) return { ok: false }
    let refusal: string | undefined
    const { createReferral, formatRelativeTime } = await loadDb()
    setRequests((prev) => [r, ...prev])
    setRequestTimestamps((prev) => [...prev, Date.now()])
    const newRequest = await createReferral({
      requester_id: user.id,
      professional_id: r.professionalId,
      job_title: r.role,
      job_url: r.jobUrl ?? null,
      job_ref: r.jobRef ?? null,
      job_description: r.jobDescription ?? null,
      note: r.note,
      relationship_type: r.relationshipType,
      relationship_note: r.relationshipNote,
      policy_acknowledged: r.policyAcknowledged,
    }).catch((err) => {
      if (err instanceof FriendlyDbError) refusal = err.message
      else logClientError(`Referral creation failed: ${err}`, 'referral', 'error')
      return null
    })
    if (!newRequest) {
      setRequests((prev) => prev.filter((req) => req.id !== r.id))
      setRequestTimestamps((prev) => prev.slice(0, -1))
      return { ok: false, message: refusal }
    }
    setRequests((prev) => prev.map((req) => req.id === r.id ? { ...req, id: newRequest.id, status: newRequest.status, pipelineStage: newRequest.pipelineStage } : req))
    import('@/lib/v2/api')
      .then(({ recordReferralTransition }) => recordReferralTransition(newRequest.id, null, 'requested', user.id, { job_title: r.role }))
      .catch(() => {})
    import('@/lib/email')
      .then(({ sendReferralEmail }) => sendReferralEmail('referral_request', newRequest.id))
      .then((result) => { if (result === 'failed') logClientError(`referral_request email failed for referral ${newRequest.id}`, 'email', 'warning') })
      .catch(() => {})
    const reqTitle = 'New referral request'
    const reqDesc = `${student.name || 'A job seeker'} asked you for a referral${r.role ? ` for ${r.role}` : ''}.`
    notifyUser({
      userId: r.professionalId,
      type: 'referral_request',
      title: reqTitle,
      description: reqDesc,
      entityType: 'referral',
      entityId: newRequest.id,
    }).then(({ id: notifId, error }) => {
      if (error) {
        logClientError(`notify_user referral_request (referral ${newRequest.id}) failed: ${error}`, 'notifications', 'error')
        return
      }
      if (notifId && r.professionalId === user.id) {
        setNotifications((prev) => [{ id: notifId, type: mapNotificationType('referral_request'), title: reqTitle, description: reqDesc, time: formatRelativeTime(new Date().toISOString()), read: false }, ...prev])
      }
    })
    return { ok: true }
  }, [user, student.name])

  const referralInflightRef = useRef(new Set<string>())

  const referralAction = useCallback(async (id: string, action: ReferralAction, reason?: string): Promise<boolean> => {
    const req = requests.find((r) => r.id === id)
    if (!req || !user) return false
    const { transitionReferral, formatRelativeTime } = await loadDb()
    const actor: ReferralActor = req.requesterId === user.id ? 'requester' : 'professional'
    return runReferralAction(req, action, actor, {
      inflight: referralInflightRef.current,
      transition: transitionReferral,
      apply: (rid, state) => setRequests((prev) => prev.map((r) => (r.id === rid ? { ...r, ...state } : r))),
      onError: (error, message) => {
        if (message) {
          toast.error(message)
        } else if (error === 'conflict' || error === 'not_allowed') {
          toast.error('This request changed in the meantime. We refreshed it for you.')
          loadDb().then(({ fetchReferrals }) => fetchReferrals(user.id)).then(setRequests).catch(() => {})
        } else {
          toast.error('Couldn’t save that. Check your connection and try again.')
        }
      },
      afterCommit: (r, act, state) => {
        recordStateTransition({
          entity_type: 'referral',
          entity_id: r.id,
          from_state: r.status,
          to_state: state.status,
          triggered_by: user.id,
          metadata: reason ? { reason } : null,
        }).catch((e) => {
          logClientError(`state_history referral ${r.status} → ${state.status} failed: ${e instanceof Error ? e.message : String(e)}`, 'state-history', 'error')
        })
        const pro = professionals.find((p) => p.id === req.professionalId)
        const proName = pro?.name || 'The professional'
        const toRequester = actor === 'professional'
        const recipient = toRequester ? req.requesterId : req.professionalId
        const message = referralNotice(act, { role: req.role, student: req.student, proName, reason: act === 'decline' ? declineFeedback(reason) : undefined })
        if (recipient && message) {
          notifyUser({ userId: recipient, type: message.type, title: message.title, description: message.description, entityType: 'referral', entityId: r.id })
            .then(({ id: notifId, error }) => {
              if (error) {
                logClientError(`notify_user ${message.type} (referral ${r.id}) failed: ${error}`, 'notifications', 'error')
                return
              }
              if (notifId && recipient === user.id) {
                setNotifications((prev) => [{ id: notifId, type: mapNotificationType(message.type), title: message.title, description: message.description, time: formatRelativeTime(new Date().toISOString()), read: false }, ...prev])
              }
            })
        }
        if (act === 'accept') {
          if (shouldAskNps()) setNpsOpen(true)
          if (req.professionalId) {
            autoAwardOnAcceptance(r.id, req.professionalId).then((award) => {
              if (!award) logClientError(`incentive award failed for referral ${r.id}`, 'incentives', 'warning')
            })
          }
        }
        if (actor === 'professional' && (act === 'accept' || act === 'decline' || act === 'submit')) {
          import('@/lib/email')
            .then(({ sendReferralEmail }) => sendReferralEmail('referral_status', r.id))
            .then((result) => { if (result === 'failed') logClientError(`referral_status email failed for referral ${r.id}`, 'email', 'warning') })
            .catch(() => {})
        }
      },
    }, reason)
  }, [requests, professionals, user, setNpsOpen])

  const setRequestStatus = useCallback((id: string, status: ReferralRequest['status'], passReason?: string) => {
    const action: ReferralAction | null = status === 'accepted' ? 'accept' : status === 'declined' ? 'decline' : status === 'under_review' ? 'review' : null
    return action ? referralAction(id, action, passReason) : Promise.resolve(false)
  }, [referralAction])

  const reminderSentRef = useRef(false)
  const currentConvsRef = useRef<Conversation[]>([])
  currentConvsRef.current = conversations
  useEffect(() => {
    if (!user || requests.length === 0 || reminderSentRef.current) return
    reminderSentRef.current = true
    const cutoff = Date.now() - 3 * 86_400_000
    const due = requests.filter((r) => r.requesterId === user.id
      && (r.status === 'requested' || r.status === 'under_review')
      && new Date(r.date).getTime() <= cutoff)
    if (due.length === 0) return
    import('@/lib/email')
      .then(async ({ sendReferralEmail }) => {
        for (const r of due.slice(0, 5)) {
          const result = await sendReferralEmail('referral_reminder', r.id)
          if (result === 'failed') logClientError(`referral_reminder email failed for referral ${r.id}`, 'email', 'warning')
        }
      })
      .catch(() => {})
  }, [requests, user])

  const advancePipelineStage = useCallback((id: string) => {
    const req = requests.find((r) => r.id === id)
    if (!req) return Promise.resolve(false)
    const next = (['review', 'accept', 'submit'] as ReferralAction[]).find((a) => nextState(req.status, a, 'professional'))
    return next ? referralAction(id, next) : Promise.resolve(false)
  }, [requests, referralAction])

  const submitReferral = useCallback((id: string) => referralAction(id, 'submit'), [referralAction])

  const cancelReferral = useCallback((id: string) => referralAction(id, 'cancel'), [referralAction])

  const updateApplicationStatus = useCallback(
    (id: string, newStatus: 'application_submitted' | 'closed') => referralAction(id, newStatus === 'application_submitted' ? 'mark_applied' : 'close'),
    [referralAction],
  )

  const loadThread = useCallback(async (conversationId: string, older = false): Promise<boolean> => {
    if (!user) return false
    const { fetchThread } = await loadDb()
    const conv = currentConvsRef.current.find((c) => c.id === conversationId)
    const before = older ? conv?.messages.find((m) => m.createdAt)?.createdAt : undefined
    try {
      const { messages, hasMore } = await fetchThread(conversationId, user.id, before)
      setConversations((prev) => prev.map((c) => {
        if (c.id !== conversationId) return c
        if (older) return { ...c, messages: [...messages, ...c.messages], hasMore }
        const known = new Set(messages.map((m) => m.id))
        const newer = c.messages.filter((m) => !known.has(m.id) && (!m.createdAt || !messages.length || m.createdAt > (messages[messages.length - 1].createdAt ?? '')))
        return { ...c, messages: [...messages, ...newer], hasMore }
      }))
      return true
    } catch {
      toast.error('Couldn’t load this conversation. Try again.')
      return false
    }
  }, [user])

  const sendMessage = useCallback(async (conversationId: string, text: string, kind: 'text' | 'file' = 'text', fileUrl?: string, fileName?: string) => {
    const { sendMessage: sendMessageDb } = await loadDb()
    const displayText = kind === 'file' && fileName ? `📎 ${fileName}` : text
    const storedContent = kind === 'file' && fileUrl
      ? JSON.stringify({ type: 'file', name: fileName || 'File', url: fileUrl })
      : text

    const newMsg: Message = {
      id: `mm-${Date.now()}`,
      from: 'me',
      text: storedContent,
      time: 'Just now',
      is_read: false,
      kind,
    }
    // Capture previous lastMessage for rollback
    let prevLastMessage = ''
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id === conversationId) {
          prevLastMessage = c.lastMessage
          return { ...c, messages: [...c.messages, newMsg], lastMessage: displayText, time: 'Just now' }
        }
        return c
      })
    )
    // Persist to Supabase
    if (user) {
      let realMsg: Awaited<ReturnType<typeof sendMessageDb>> = null
      try {
        realMsg = await sendMessageDb(conversationId, user.id, text, kind, fileUrl, fileName)
      } catch {
        realMsg = null
      }
      setConversations((prev) => settleSentMessage(prev, conversationId, newMsg.id, realMsg, prevLastMessage).conversations)
      if (!realMsg?.id) {
        toast.error('Message failed to send')
        return false
      }
      import('@/lib/email')
        .then(({ sendMessageEmail }) => sendMessageEmail(conversationId))
        .catch(() => {})
      return true
    }
    return false
  }, [user])

  const markConversationRead = useCallback((id: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, unread: 0, messages: c.messages.map((m) => m.from === 'them' ? { ...m, is_read: true, read_at: new Date().toISOString() } : m) } : c))
    )
    // Persist to DB - update messages read status
    if (user) {
      const userId = user.id
      void (async () => {
        try {
          const { error } = await supabase.rpc('mark_conversation_read', { p_conversation_id: id })
          if (!error) return
          await supabase.from('messages')
            .update({ is_read: true, read_at: new Date().toISOString() })
            .eq('conversation_id', id)
            .neq('sender_id', userId)
            .eq('is_read', false)
        } catch {
          return
        }
      })()
    }
  }, [user])

  const startConversation = useCallback(async (targetUserId: string): Promise<string | null> => {
    const { findOrCreateConversation, fetchConversations } = await loadDb()
    if (!user) return null
    const activeRole = roleRef.current
    let convId: string | null = null
    try {
      convId = await findOrCreateConversation(user.id, targetUserId, activeRole)
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : 'Failed to start conversation')
      return null
    }
    if (!convId) {
      toast.error('Failed to start conversation')
      return null
    }
    // Refresh conversations list so the new conversation appears
    const updatedConvs = await fetchConversations(user.id).catch(() => null)
    if (updatedConvs) setConversations(updatedConvs)
    return convId
  }, [user])

  const markNotificationRead = useCallback(async (id: string) => {
    const { markNotificationRead: markNotificationReadDb } = await loadDb()
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    )
    const ok = await markNotificationReadDb(id).catch(() => false)
    if (!ok) {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: false } : n)))
      toast.error('Couldn’t mark that as read. Try again.')
    }
  }, [])

  const markAllNotificationsRead = useCallback(async () => {
    const { markAllNotificationsRead: markAllNotificationsReadDb } = await loadDb()
    if (!user) return
    let before: AppNotification[] = []
    setNotifications((prev) => { before = prev; return prev.map((n) => ({ ...n, read: true })) })
    const ok = await markAllNotificationsReadDb(user.id).catch(() => false)
    if (!ok) {
      setNotifications(before)
      toast.error('Couldn’t mark everything as read. Try again.')
    }
  }, [user])

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  )

  const jobsRef = useRef<Job[]>([])
  jobsRef.current = jobs
  const updateJob = useCallback(async (id: string, patch: Partial<Job>, opts?: { silent?: boolean }): Promise<boolean> => {
    const { updateJob: updateJobDb } = await loadDb()
    const before = jobsRef.current.find((j) => j.id === id)
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)))
    const dbPatch: Record<string, unknown> = {}
    if (patch.title) dbPatch.title = patch.title
    if (patch.department !== undefined) dbPatch.department = patch.department
    if (patch.location !== undefined) dbPatch.location = patch.location
    if (patch.stage) {
      const stageMap: Record<string, string> = { Active: 'active', Paused: 'paused', Draft: 'draft', Closed: 'closed' }
      dbPatch.status = stageMap[patch.stage] ?? patch.stage
    }
    if (patch.salary !== undefined) dbPatch.salary_range = patch.salary
    if (patch.expires_at !== undefined) dbPatch.expires_at = patch.expires_at
    if (patch.type !== undefined) dbPatch.type = patch.type
    if (patch.description !== undefined) dbPatch.description = patch.description
    if (patch.application_url !== undefined) dbPatch.application_url = patch.application_url || null
    if (Object.keys(dbPatch).length === 0) return true
    const ok = await updateJobDb(id, dbPatch).catch(() => false)
    if (!ok) {
      if (before) setJobs((prev) => prev.map((j) => (j.id === id ? before : j)))
      if (!opts?.silent) toast.error('Couldn’t save the job. Try again.')
    }
    return ok
  }, [])

  const myRequests = useMemo(() => {
    return requests.filter((r) => r.requesterId === user?.id)
  }, [requests, user])
  const myReferralCount = myRequests.length
  const myAcceptedCount = useMemo(() => myRequests.filter((r) => r.status === 'accepted').length, [myRequests])
  const myPendingCount = useMemo(() => myRequests.filter((r) => r.status === 'requested' || r.status === 'under_review').length, [myRequests])
  const myRejectedCount = useMemo(() => myRequests.filter((r) => r.status === 'declined').length, [myRequests])

  const profileCompletion = useMemo(() => {
    const checks = [
      !!student.resumeFile?.name,
      !!student.gradient && !student.gradient.includes('linear-gradient'),
      !!student.links?.linkedin,
      (student.skills?.length ?? 0) > 0,
      !!student.headline,
      !!student.location,
      !!student.noticePeriod,
      !!student.whyFit,
    ]
    return Math.round((checks.filter(Boolean).length / checks.length) * 100)
  }, [student])

  const activity = useMemo(() => {
    const items: { id: string; kind: string; text: string; time: string; sortTime: number }[] = []
    requests.forEach((r) => {
      const sortTime = r.date ? new Date(r.date).getTime() || 0 : 0
      items.push({
        id: `ref-${r.id}`,
        kind: 'referral',
          text: r.status === 'accepted'
            ? `Your referral for ${r.role} was accepted`
            : r.status === 'declined'
            ? `Your referral for ${r.role} was declined`
            : `Referral request sent for ${r.role}`,
        time: r.date,
        sortTime,
      })
    })
    conversations.forEach((c) => {
      if (c.lastMessage) {
        items.push({
          id: `conv-${c.id}`,
          kind: 'message',
          text: `Message with ${c.name}: ${c.lastMessage}`,
          time: c.time,
          sortTime: 0,
        })
      }
    })
    items.sort((a, b) => b.sortTime - a.sortTime)
    return items.slice(0, 20).map(({ sortTime: _, ...rest }) => rest)
  }, [requests, conversations])

  const getUserOnlineStatus = useCallback((_userId: string) => {
    const userConvs = conversations.filter((c) =>
      c.messages.length > 0 && c.messages[c.messages.length - 1].from === 'them'
    )
    const lastMsg = userConvs.length > 0 ? userConvs[userConvs.length - 1].messages[userConvs[userConvs.length - 1].messages.length - 1].time : null
    if (!lastMsg) return false
    if (lastMsg === 'Just now') return true
    const minMatch = lastMsg.match(/^(\d+)m/)
    if (minMatch) return parseInt(minMatch[1]) <= 5
    return false
  }, [conversations])

  const logout = useCallback(() => {
    setAuthed(false)
    setIsAdmin(false)
    setRoleLoaded(false)
    setOwnProfileLoaded(false)
    setRole('individual')
    setAccountOrigin(null)
    persistViewingAs('admin')
    setViewingAsState('admin')
    reminderSentRef.current = false
    // Clear persisted workspace to prevent stale role leaking to next account
    clearWorkspaceCookie()
    try { localStorage.removeItem('dr_active_role') } catch { /* ignore */ }
    setProfessionals([])
    setRequests([])
    setRequestTimestamps([])
    setConversations([])
    setBookmarks([])
    setNotifications([])
    setJobs([])
    setCandidates([])
    setSavedCandidates([])
    setStudent((prev) => ({
      ...prev,
      name: '',
      email: '',
      headline: '',
      skills: [],
      preferredRoles: [],
      preferredCompanies: [],
      expectedSalary: '',
      careerInterests: [],
      languages: [],
      experience: [],
      education: [],
      certifications: [],
      achievements: [],
      projects: [],
      links: { linkedin: '', github: '', website: '' },
      openToWork: false,
      location: '',
      noticePeriod: undefined,
      workPreference: undefined,
      whyFit: undefined,
    }))
  }, [])

  const value = useMemo<AppState>(() => ({
    role,
    setRole,
    roleLoaded,
    ownProfileLoaded,
    requestsLoaded,
    roleUnknown,
    isAdmin,
    viewingAs,
    setViewingAs,
    authed,
    loading,
    logout,
    accountOrigin,

    professionals,
    updateProfessional,
    updateRecruiter,

    student: { ...student, profileCompletion },
    updateStudent,
    addStudentCertification,
    removeStudentCertification,
    addStudentAchievement,
    removeStudentAchievement,
    addStudentProject,
    removeStudentProject,
    replaceStudentProject,
    addStudentSkill,
    removeStudentSkill,
    addStudentExperience,
    removeStudentExperience,
    addStudentEducation,
    removeStudentEducation,
    setStudentResume,
    removeStudentResume,

    bookmarks,
    toggleBookmark,
    savedCandidates,
    toggleCandidate,

    requests,
    addRequest,
    loadThread,
    referralAction,
    setRequestStatus,
    advancePipelineStage,
    submitReferral,
    cancelReferral,
    updateApplicationStatus,
    referralsSentToday,
    canSendReferral,
    nextReferralReset,

    conversations: shownConversations,
    setConversations,
    sendMessage,
    markConversationRead,
    startConversation,
    toggleStudentOpenToWork,
    toggleProfessionalOpenForReferrals,
    toggleProfessionalOpenToWork,

    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    unreadNotificationCount,

    activity,

    jobs,
    setJobs,
    updateJob,

    candidates: shownCandidates,
    refreshCandidates,

    myReferralCount,
    myAcceptedCount,
    myPendingCount,
    myRejectedCount,

    visibleProfessionals,
    getUserOnlineStatus,
    npsOpen,
    setNpsOpen,
  }), [
    role, roleLoaded, ownProfileLoaded, requestsLoaded, roleUnknown, authed, loading, logout, isAdmin, viewingAs, setViewingAs, accountOrigin, professionals, updateProfessional, updateRecruiter,
    student, updateStudent, addStudentCertification, removeStudentCertification, addStudentAchievement, removeStudentAchievement, addStudentProject, removeStudentProject, replaceStudentProject, addStudentSkill, removeStudentSkill, addStudentExperience, removeStudentExperience, addStudentEducation, removeStudentEducation, setStudentResume, removeStudentResume,
    bookmarks, toggleBookmark, savedCandidates, toggleCandidate,
    requests, addRequest, loadThread, referralAction, setRequestStatus, advancePipelineStage, submitReferral, cancelReferral, updateApplicationStatus, referralsSentToday, canSendReferral, nextReferralReset,
    shownConversations, setConversations, sendMessage, markConversationRead, startConversation,
    notifications, markNotificationRead, markAllNotificationsRead, unreadNotificationCount,
    jobs, setJobs, updateJob, shownCandidates, refreshCandidates,
    myReferralCount, myAcceptedCount, myPendingCount, myRejectedCount,
    activity, getUserOnlineStatus,
    npsOpen, setNpsOpen, toggleStudentOpenToWork, toggleProfessionalOpenForReferrals, toggleProfessionalOpenToWork,
  ])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}

/** Selector hook — components using this only re-render when the selected slice changes. */
export function useAppSelector<T>(selector: (state: AppState) => T): T {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAppSelector must be used within AppProvider')
  const selected = selector(ctx)
  const ref = useRef(selected)
  if (!Object.is(ref.current, selected)) {
    ref.current = selected
  }
  return ref.current
}
