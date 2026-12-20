import { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Plus, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/context/AuthContext'
import { useApp } from '@/context/AppContext'
import { supabase } from '@/lib/supabase'
import { ROLE_ROUTE, type Role } from '@/data/constants'

const SESSION_KEY = 'dr_add_prompt_dismissed'

interface MissingField {
  key: string
  label: string
  prompt: string
}

function missingFor(
  role: string,
  prof: { company?: string; designation?: string; bio?: string; skills?: string[]; location?: string; linkedinUrl?: string } | undefined,
  student: { headline?: string; skills?: string[]; location?: string; education?: { school: string }[]; links?: { linkedin: string } } | undefined,
  recruiter: { company_name?: string | null; job_title?: string | null } | undefined,
): MissingField[] {
  const out: MissingField[] = []
  if (role === 'professional') {
    if (!prof?.company) out.push({ key: 'company', label: 'Add company', prompt: 'Add your company so candidates know where you work.' })
    if (!prof?.designation) out.push({ key: 'title', label: 'Add title', prompt: 'Add your job title to show in search results.' })
    if (!prof?.skills?.length) out.push({ key: 'skills', label: 'Add skills', prompt: 'Add a few skills — they power matching.' })
    if (!prof?.bio) out.push({ key: 'about', label: 'Add about', prompt: 'A short intro helps candidates decide to reach out.' })
    if (!prof?.location) out.push({ key: 'location', label: 'Add location', prompt: 'Add your city so local referrals find you.' })
    if (!prof?.linkedinUrl) out.push({ key: 'linkedin', label: 'Add LinkedIn', prompt: 'Add your LinkedIn URL — display only, never fetched.' })
  } else if (role === 'student') {
    if (!student?.headline) out.push({ key: 'headline', label: 'Add headline', prompt: 'Add a headline — one line about what you’re looking for.' })
    if (!student?.skills?.length) out.push({ key: 'skills', label: 'Add skills', prompt: 'Add your skills to match with better roles.' })
    if (!student?.education?.length) out.push({ key: 'education', label: 'Add education', prompt: 'Add your education so recruiters can verify fit.' })
    if (!student?.location) out.push({ key: 'location', label: 'Add location', prompt: 'Add your city for location-based matches.' })
    if (!student?.links?.linkedin) out.push({ key: 'linkedin', label: 'Add LinkedIn', prompt: 'Add your LinkedIn URL — display only, never fetched.' })
  } else if (role === 'recruiter') {
    if (!recruiter?.company_name) out.push({ key: 'company', label: 'Add company', prompt: 'Add your company so candidates know who’s hiring.' })
    if (!recruiter?.job_title) out.push({ key: 'title', label: 'Add title', prompt: 'Add your job title to build trust with candidates.' })
  }
  return out
}

export function ProgressiveChips() {
  const { user } = useAuth()
  const { role, professionals, student } = useApp()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [promptDismissed, setPromptDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(SESSION_KEY) === '1'
    } catch {
      return false
    }
  })

  const roleKey = role === 'admin' ? 'student' : role

  const { data: recruiter } = useQuery({
    queryKey: ['own-recruiter-profile', user?.id],
    enabled: !!user && roleKey === 'recruiter',
    queryFn: async () => {
      const { data } = await supabase
        .from('profiles_recruiter')
        .select('company_name, job_title')
        .eq('user_id', user!.id)
        .maybeSingle()
      return data
    },
    staleTime: 60 * 60 * 1000,
  })

  const prof = useMemo(
    () => professionals.find((p) => p.id === user?.id),
    [professionals, user?.id],
  )

  const missing = useMemo(
    () => (user ? missingFor(roleKey, prof, student, recruiter ?? undefined) : []),
    [user, roleKey, prof, student, recruiter],
  )

  if (!user || !missing.length) return null

  const profilePath = (ROLE_ROUTE[roleKey as Role] ?? ROLE_ROUTE.student).replace(/\/dashboard$/, '/profile')
  const goTo = (key: string) => {
    const anchor: Record<string, string> = {
      company: 'header',
      title: 'header',
      headline: 'header',
      skills: 'skills',
      about: 'about',
      location: 'header',
      education: 'education',
      linkedin: 'links',
    }
    const target = anchor[key]
    navigate(`${profilePath}${target ? `#${target}` : ''}`)
  }

  const dismissPrompt = () => {
    setPromptDismissed(true)
    try {
      sessionStorage.setItem(SESSION_KEY, '1')
    } catch {
      /* ignore */
    }
  }

  const first = missing[0]
  const onProfilePage = pathname.endsWith('/profile')

  return (
    <div className="mb-4 space-y-2" data-testid="progressive-chips">
      {!promptDismissed && onProfilePage && (
        <div className="flex items-start gap-3 rounded-2xl border border-border/60 bg-muted/30 p-3.5">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{first.prompt}</p>
            <button
              type="button"
              className="tap-target relative mt-2 inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-[13px] font-medium text-primary-foreground"
              onClick={() => goTo(first.key)}
            >
              <Plus className="h-4 w-4" /> {first.label}
            </button>
          </div>
          <button
            type="button"
            aria-label="Dismiss prompt"
            className="tap-target relative flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
            onClick={dismissPrompt}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {(promptDismissed || !onProfilePage) && (
        <div className="flex flex-wrap gap-2">
          {missing.map((f) => (
            <button
              key={f.key}
              type="button"
              className={cn(
                'inline-flex h-11 items-center gap-1 rounded-full border border-dashed border-muted-foreground/40',
                'bg-background px-3.5 text-xs font-medium text-muted-foreground',
                'hover:border-primary/50 hover:text-foreground transition-colors',
              )}
              onClick={() => goTo(f.key)}
            >
              <Plus className="h-3.5 w-3.5" /> {f.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
