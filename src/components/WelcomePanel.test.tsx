import { StrictMode } from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type { OnboardingData } from '@/lib/onboarding'
import type { ProfileKind, Role } from '@/data/constants'

const mocks = vi.hoisted(() => ({
  onboarding: { role: 'individual', realRole: 'individual', kind: 'student', loaded: true, data: {} } as {
    role: Role
    realRole: Role
    kind: ProfileKind
    loaded: boolean
    data: OnboardingData
  },
  user: { id: 'u0', email: 'ada@example.com' } as { id: string; email: string } | null,
  confirm: { pending: false, name: 'Ada Lovelace', companyGuess: null as string | null, confirm: vi.fn(), dismiss: vi.fn() },
  smartFill: vi.fn(),
  mobile: false,
  findMe: { needsAnswer: false, turnOn: vi.fn(async () => true), decline: vi.fn() },
}))

vi.mock('@/hooks/useOnboardingData', () => ({ useOnboardingData: () => mocks.onboarding }))
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }))
vi.mock('@/hooks/useConfirmCard', () => ({ useConfirmCard: () => mocks.confirm }))
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => mocks.mobile }))
vi.mock('@/hooks/useFindMe', () => ({ FIND_ME_LABEL: 'Let professionals find me', FIND_ME_DETAIL: '', useFindMe: () => mocks.findMe }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/components/SmartFill', () => ({
  SmartFill: (props: { open: boolean; initialMode?: string }) => {
    mocks.smartFill(props)
    return props.open ? <div data-testid="smartfill" data-mode={props.initialMode} /> : null
  },
}))

import { WelcomePanel } from '@/components/WelcomePanel'
import { readWelcomeState, writeWelcomeState, SNOOZE_MS } from '@/lib/welcomePanel'
import { toast } from 'sonner'

const TITLE = "Let's finish your profile"
const TOAST = "You're all set. Your profile is ready for referrals."
const COMPLETE_STUDENT: OnboardingData = {
  name: 'Ada',
  headline: 'Backend engineer',
  skills: ['a', 'b', 'c'],
  experienceCount: 1,
  hasResume: true,
  requestCount: 0,
}

let n = 0
function freshUser() {
  n += 1
  mocks.user = { id: `user-${n}`, email: 'ada@example.com' }
  return mocks.user.id
}

function ui() {
  return (
    <MemoryRouter>
      <WelcomePanel />
    </MemoryRouter>
  )
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms)
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-16T10:00:00Z'))
  localStorage.clear()
  mocks.onboarding = { role: 'individual', realRole: 'individual', kind: 'student', loaded: true, data: { name: 'Ada' } }
  mocks.confirm.pending = false
  mocks.confirm.companyGuess = null
  mocks.mobile = false
  vi.mocked(toast.success).mockClear()
  mocks.smartFill.mockClear()
  mocks.findMe.needsAnswer = false
  mocks.findMe.turnOn.mockClear()
  mocks.findMe.decline.mockClear()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('WelcomePanel', () => {
  it('shows nothing at 1000 ms and the title at 1500 ms for an incomplete student', () => {
    freshUser()
    render(ui())
    advance(1000)
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument()
    advance(500)
    expect(screen.getByText(TITLE)).toBeInTheDocument()
    expect(screen.getByText('Professionals read this before they refer you. Takes about 2 minutes.')).toBeInTheDocument()
    expect(screen.getByText(/of \d+ fields complete/)).toBeInTheDocument()
  })

  it('uses a bottom sheet on phones', () => {
    freshUser()
    mocks.mobile = true
    render(ui())
    advance(1500)
    expect(screen.getByRole('dialog').className).toContain('slide-in-from-bottom')
  })

  it('shows the professional subtitle', () => {
    freshUser()
    mocks.onboarding = { role: 'individual', realRole: 'individual', kind: 'professional', loaded: true, data: {} }
    render(ui())
    advance(1500)
    expect(screen.getByText('Candidates read this before they ask you. Takes about 2 minutes.')).toBeInTheDocument()
  })

  it('Maybe later closes the panel and snoozes for about 3 days', () => {
    const id = freshUser()
    render(ui())
    advance(1500)
    fireEvent.click(screen.getByRole('button', { name: 'Maybe later' }))
    advance(1000)
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument()
    const s = readWelcomeState(id)
    expect(Math.abs(s.snoozedUntil - (Date.now() + SNOOZE_MS))).toBeLessThan(5000)
  })

  it('Fill it in myself also snoozes, so the panel does not come straight back', () => {
    const id = freshUser()
    render(ui())
    advance(1500)
    fireEvent.click(screen.getByRole('button', { name: /Fill it in myself/ }))
    advance(1000)
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument()
    const s = readWelcomeState(id)
    expect(Math.abs(s.snoozedUntil - (Date.now() + SNOOZE_MS))).toBeLessThan(5000)
  })

  it('increments shownCount once per slide-in, even under StrictMode and rerenders', () => {
    const id = freshUser()
    const { rerender } = render(<StrictMode>{ui()}</StrictMode>)
    advance(1500)
    rerender(<StrictMode>{ui()}</StrictMode>)
    advance(3000)
    rerender(<StrictMode>{ui()}</StrictMode>)
    expect(screen.getByText(TITLE)).toBeInTheDocument()
    expect(readWelcomeState(id).shownCount).toBe(1)
  })

  it('renders the Is this you section above the options when pending', () => {
    freshUser()
    mocks.confirm.pending = true
    render(ui())
    advance(1500)
    const section = screen.getByText('Is this you?')
    const firstOption = screen.getByRole('button', { name: /Upload resume \(PDF or Word\)/ })
    expect(section.compareDocumentPosition(firstOption) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
  })

  it('fires the completion toast once when essentials go from missing to complete', () => {
    freshUser()
    const { rerender } = render(ui())
    expect(toast.success).not.toHaveBeenCalled()
    mocks.onboarding = { ...mocks.onboarding, data: COMPLETE_STUDENT }
    rerender(ui())
    rerender(ui())
    expect(toast.success).toHaveBeenCalledTimes(1)
    expect(toast.success).toHaveBeenCalledWith(TOAST, { id: 'profile-save' })
    mocks.onboarding = { ...mocks.onboarding, data: { name: 'Ada' } }
    rerender(ui())
    mocks.onboarding = { ...mocks.onboarding, data: COMPLETE_STUDENT }
    rerender(ui())
    expect(toast.success).toHaveBeenCalledTimes(1)
  })

  it('does not toast on first render of an already complete profile', () => {
    freshUser()
    mocks.onboarding = { ...mocks.onboarding, data: COMPLETE_STUDENT }
    render(ui())
    advance(2000)
    expect(toast.success).not.toHaveBeenCalled()
  })

  it('renders nothing for a complete profile', () => {
    freshUser()
    mocks.onboarding = { ...mocks.onboarding, data: COMPLETE_STUDENT }
    render(ui())
    advance(2000)
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('never shows for an admin viewing as a job seeker', () => {
    freshUser()
    mocks.onboarding = { role: 'individual', realRole: 'admin', kind: 'student', loaded: true, data: {} }
    render(ui())
    advance(2000)
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument()
  })

  it('does not show before data has loaded', () => {
    freshUser()
    mocks.onboarding = { ...mocks.onboarding, loaded: false }
    render(ui())
    advance(2000)
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument()
  })

  it('respects MAX_SHOWS and an active snooze', () => {
    const a = freshUser()
    writeWelcomeState(a, { snoozedUntil: 0, shownCount: 2 })
    const first = render(ui())
    advance(2000)
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument()
    first.unmount()
    const b = freshUser()
    writeWelcomeState(b, { snoozedUntil: Date.now() + 1000 * 60, shownCount: 0 })
    render(ui())
    advance(2000)
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument()
  })

  it('does not open or count a show while another dialog is open', () => {
    const id = freshUser()
    const other = document.createElement('div')
    other.setAttribute('role', 'dialog')
    document.body.appendChild(other)
    render(ui())
    advance(2000)
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument()
    expect(readWelcomeState(id).shownCount).toBe(0)
    other.remove()
  })

  it('opens SmartFill with the chosen mode and closes the panel', () => {
    freshUser()
    render(ui())
    advance(1500)
    fireEvent.click(screen.getByRole('button', { name: /Copy from my LinkedIn profile/ }))
    advance(500)
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument()
    expect(screen.getByTestId('smartfill')).toHaveAttribute('data-mode', 'linkedin')
  })

  it('shows at most once per page load when localStorage throws', () => {
    freshUser()
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied')
    })
    const first = render(ui())
    advance(1500)
    expect(screen.getByText(TITLE)).toBeInTheDocument()
    first.unmount()
    render(ui())
    advance(2000)
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument()
  })

  it('shows the guessed company that Confirm will save, marked self-declared', () => {
    freshUser()
    mocks.confirm.pending = true
    mocks.confirm.companyGuess = 'Acme Corp'
    render(ui())
    advance(1500)
    const section = screen.getByRole('region', { name: 'Is this you?' })
    expect(section).toHaveTextContent('Acme Corp')
    expect(section).toHaveTextContent('Self-declared')
    expect(section).toHaveTextContent('suggested from your work email')
  })

  it('does not show a company line when there is no guess', () => {
    freshUser()
    mocks.confirm.pending = true
    render(ui())
    advance(1500)
    expect(screen.queryByText('Self-declared')).not.toBeInTheDocument()
  })

  it.each([
    ['input', () => document.createElement('input')],
    ['textarea', () => document.createElement('textarea')],
    ['select', () => document.createElement('select')],
    ['contenteditable', () => {
      const el = document.createElement('div')
      el.setAttribute('contenteditable', 'true')
      el.tabIndex = 0
      return el
    }],
  ])('does not open or count a show while the user is typing in a %s', (_name, make) => {
    const id = freshUser()
    const field = make()
    document.body.appendChild(field)
    field.focus()
    expect(document.activeElement).toBe(field)
    render(ui())
    advance(2000)
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument()
    expect(readWelcomeState(id).shownCount).toBe(0)
    field.remove()
  })

  it('does not put initial focus on Confirm', () => {
    freshUser()
    mocks.confirm.pending = true
    render(ui())
    advance(1500)
    const confirm = screen.getByRole('button', { name: 'Confirm' })
    expect(document.activeElement).not.toBe(confirm)
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true)
  })
it('offers a hidden person the find-me switch, off by default, and changes nothing when it is left alone', () => {
    freshUser()
    mocks.findMe.needsAnswer = true
    render(ui())
    advance(1500)
    expect(screen.getByRole('switch', { name: 'Let professionals find me' })).not.toBeChecked()
    fireEvent.click(screen.getByRole('button', { name: 'Maybe later' }))
    expect(mocks.findMe.turnOn).not.toHaveBeenCalled()
    expect(mocks.findMe.decline).not.toHaveBeenCalled()
  })

  it('turns find-me on only when the person switches it on', () => {
    freshUser()
    mocks.findMe.needsAnswer = true
    render(ui())
    advance(1500)
    fireEvent.click(screen.getByRole('switch', { name: 'Let professionals find me' }))
    fireEvent.click(screen.getByRole('button', { name: /Upload resume/ }))
    expect(mocks.findMe.turnOn).toHaveBeenCalledTimes(1)
    expect(mocks.findMe.decline).not.toHaveBeenCalled()
  })

  it('records a no when the person switches find-me on and back off before leaving', () => {
    freshUser()
    mocks.findMe.needsAnswer = true
    render(ui())
    advance(1500)
    fireEvent.click(screen.getByRole('switch', { name: 'Let professionals find me' }))
    fireEvent.click(screen.getByRole('switch', { name: 'Let professionals find me' }))
    fireEvent.click(screen.getByRole('button', { name: 'Maybe later' }))
    expect(mocks.findMe.decline).toHaveBeenCalledTimes(1)
    expect(mocks.findMe.turnOn).not.toHaveBeenCalled()
  })

  it('shows no find-me switch to a job seeker who is already visible or to a professional', () => {
    freshUser()
    render(ui())
    advance(1500)
    expect(screen.queryByRole('switch', { name: 'Let professionals find me' })).not.toBeInTheDocument()
  })
})
