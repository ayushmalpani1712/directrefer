import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type { Professional } from '@/data/constants'

type Call = { method: string; args: unknown[] }
type Result = { data: unknown; error: unknown }

const mocks = vi.hoisted(() => ({
  user: { id: 'me-1', email: 'grace@acme.com', user_metadata: {} },
  role: 'professional',
  seekerError: false,
  list: [] as unknown[],
  own: { ok: true, professional: null } as { ok: boolean; professional: unknown },
  ownCalls: 0,
  detectAndParse: vi.fn(),
}))

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: mocks.user, loading: false }) }))

vi.mock('@/lib/supabase', () => {
  const channel = { on: () => channel, subscribe: () => channel }
  return {
    supabase: {
      channel: () => channel,
      removeChannel: () => undefined,
      rpc: async () => ({ data: null, error: null }),
      from: (table: string) => {
        const calls: Call[] = []
        const builder: Record<string, unknown> = {}
        for (const m of ['select', 'eq', 'neq', 'in', 'is', 'order', 'range', 'limit', 'gte', 'lte', 'maybeSingle', 'single', 'upsert', 'insert', 'update', 'delete']) {
          builder[m] = (...args: unknown[]) => {
            calls.push({ method: m, args })
            return builder
          }
        }
        builder.then = (ok: (r: Result) => unknown, fail?: (e: unknown) => unknown) => {
          const single = calls.some((c) => c.method === 'maybeSingle' || c.method === 'single')
          let result: Result = { data: single ? null : [], error: null }
          if (table === 'users' && single) {
            result = { data: { role: mocks.role, full_name: 'Grace Hopper', city: 'Pune', state: null, country: 'IN', banner_theme: null }, error: null }
          }
          if (table === 'profiles_job_seeker' && calls.some((c) => c.method === 'select')) {
            result = mocks.seekerError
              ? { data: null, error: { message: 'timeout' } }
              : { data: { headline: 'Backend engineer', skills: ['Go', 'SQL', 'Rust'], experience: [{ title: 'Dev', org: 'Acme', period: '', desc: '' }] }, error: null }
          }
          return Promise.resolve(result).then(ok, fail)
        }
        return builder
      },
    },
  }
})

vi.mock('@/lib/db', async (orig) => {
  const actual = await orig<typeof import('@/lib/db')>()
  return {
    ...actual,
    fetchProfessionals: async () => mocks.list,
    fetchOwnProfessional: async () => {
      mocks.ownCalls += 1
      return mocks.own
    },
    fetchReferrals: async () => [],
    fetchConversations: async () => [],
    fetchCandidates: async () => [],
    fetchBookmarks: async () => [],
    fetchNotifications: async () => [],
    fetchJobs: async () => [],
    candidateFieldsSupported: async () => false,
    careerPrefsSupported: async () => false,
  }
})

vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => false }))
vi.mock('@/lib/notificationRetry', () => ({ startRetryScheduler: () => undefined }))
vi.mock('@/hooks/useQueryHooks', () => ({ useCompanies: () => ({ data: [] }) }))
vi.mock('@/hooks/useOtherRoleLanguages', () => ({ useOtherRoleLanguages: () => ({ checked: true, available: false, items: [], save: vi.fn() }) }))
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn() }) }))
vi.mock('@/lib/profileParser', async (orig) => {
  const actual = await orig<typeof import('@/lib/profileParser')>()
  return { ...actual, detectAndParse: mocks.detectAndParse }
})

import { AppProvider, useApp } from '@/context/AppContext'
import { useOnboardingData } from '@/hooks/useOnboardingData'
import { essentialsMissing } from '@/lib/welcomePanel'
import { SmartFill } from '@/components/SmartFill'
import { WelcomePanel } from '@/components/WelcomePanel'
import { OnboardingChecklist } from '@/components/OnboardingChecklist'

const REAL: Partial<Professional> = {
  id: 'me-1', name: 'Grace Hopper', designation: 'Staff engineer', company: 'Acme', industry: 'Engineering',
  location: 'Pune', yearsExp: 9, skills: ['Go', 'Rust', 'SQL'], bio: 'I build compilers and help engineers find the right team at Acme.',
  openPositions: ['SRE'], referralPolicy: 'Ask me first', openForReferrals: true,
}

function Probe() {
  const { loaded, role, data } = useOnboardingData()
  const { ownProfileLoaded } = useApp()
  const missing = role === 'professional' || role === 'student' ? essentialsMissing(role, data).map((i) => i.id).join(',') : ''
  return (
    <div>
      <span data-testid="loaded">{String(loaded)}</span>
      <span data-testid="own">{String(ownProfileLoaded)}</span>
      <span data-testid="missing">{missing || 'none'}</span>
    </div>
  )
}

function Checklist() {
  const { role, data } = useOnboardingData()
  return role === 'student' ? <OnboardingChecklist role="student" data={data} /> : null
}

beforeEach(() => {
  localStorage.clear()
  mocks.ownCalls = 0
  mocks.seekerError = false
  mocks.list = []
  mocks.own = { ok: true, professional: null }
  mocks.detectAndParse.mockReset()
})

describe('own profile loading', () => {
  it('reads a professional hidden from Find directly, so essentials and import use real data', async () => {
    mocks.role = 'professional'
    mocks.user = { id: 'me-1', email: 'grace@acme.com', user_metadata: {} }
    mocks.list = [{ ...REAL, id: 'someone-else' }]
    mocks.own = { ok: true, professional: { ...REAL } }
    mocks.detectAndParse.mockReturnValue({
      source: 'text',
      company: { value: 'Globex', confidence: 'high' },
      summary: { value: 'I write parsers.', confidence: 'high' },
    })
    render(
      <MemoryRouter>
        <AppProvider>
          <Probe />
          <SmartFill open onOpenChange={() => undefined} initialMode="text" />
        </AppProvider>
      </MemoryRouter>,
    )
    await waitFor(() => expect(screen.getByTestId('loaded')).toHaveTextContent('true'))
    expect(mocks.ownCalls).toBe(1)
    expect(screen.getByTestId('own')).toHaveTextContent('true')
    expect(screen.getByTestId('missing')).toHaveTextContent('none')
    fireEvent.change(screen.getByPlaceholderText(/Paste your LinkedIn profile page/), { target: { value: 'Company: Globex' } })
    fireEvent.click(screen.getByRole('button', { name: 'Read this text' }))
    expect(await screen.findByText('Current: Acme')).toBeInTheDocument()
    expect(screen.getByText('Current: I build compilers and help engineers find the right team at Acme.')).toBeInTheDocument()
  })

  it('does not count the professional as loaded when the direct read fails', async () => {
    mocks.role = 'professional'
    mocks.user = { id: 'me-2', email: 'grace@acme.com', user_metadata: {} }
    mocks.own = { ok: false, professional: null }
    render(
      <MemoryRouter>
        <AppProvider>
          <Probe />
        </AppProvider>
      </MemoryRouter>,
    )
    await waitFor(() => expect(mocks.ownCalls).toBe(1))
    await act(async () => { await new Promise((r) => setTimeout(r, 50)) })
    expect(screen.getByTestId('own')).toHaveTextContent('false')
    expect(screen.getByTestId('loaded')).toHaveTextContent('false')
  })

  it('a new professional with no row yet is loaded with an empty profile', async () => {
    mocks.role = 'professional'
    mocks.user = { id: 'me-3', email: 'grace@acme.com', user_metadata: {} }
    mocks.own = { ok: true, professional: null }
    render(
      <MemoryRouter>
        <AppProvider>
          <Probe />
        </AppProvider>
      </MemoryRouter>,
    )
    await waitFor(() => expect(screen.getByTestId('loaded')).toHaveTextContent('true'))
    expect(screen.getByTestId('missing')).not.toHaveTextContent('none')
  })

  it('a student whose profile read fails never sees the panel or an enabled import button', async () => {
    mocks.role = 'job_seeker'
    mocks.user = { id: 'stu-1', email: 'ada@example.com', user_metadata: {} }
    mocks.seekerError = true
    render(
      <MemoryRouter>
        <AppProvider>
          <Probe />
          <Checklist />
          <WelcomePanel />
        </AppProvider>
      </MemoryRouter>,
    )
    await waitFor(() => expect(screen.getByRole('button', { name: /Fill from resume or LinkedIn/ })).toBeInTheDocument())
    await act(async () => { await new Promise((r) => setTimeout(r, 1700)) })
    expect(screen.getByTestId('loaded')).toHaveTextContent('false')
    expect(screen.getByRole('button', { name: /Fill from resume or LinkedIn/ })).toBeDisabled()
    expect(screen.queryByText("Let's finish your profile")).not.toBeInTheDocument()
  })

  it('a student whose profile reads fine is loaded', async () => {
    mocks.role = 'job_seeker'
    mocks.user = { id: 'stu-2', email: 'ada@example.com', user_metadata: {} }
    render(
      <MemoryRouter>
        <AppProvider>
          <Probe />
        </AppProvider>
      </MemoryRouter>,
    )
    await waitFor(() => expect(screen.getByTestId('loaded')).toHaveTextContent('true'))
    expect(screen.getByTestId('own')).toHaveTextContent('true')
  })
})
