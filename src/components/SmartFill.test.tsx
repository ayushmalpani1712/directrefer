import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ParsedProfile } from '@/lib/profileParser'
import type { StudentProfile } from '@/context/AppContext'
import type { Professional } from '@/data/constants'

const mocks = vi.hoisted(() => ({
  detectAndParse: vi.fn(),
  extractResumeText: vi.fn(),
  uploadResume: vi.fn(),
  ocrPdf: vi.fn(),
  updateUserProfile: vi.fn(),
  langs: { checked: true, available: false, items: [] as string[], save: vi.fn() },
  app: {} as Record<string, unknown>,
}))

vi.mock('@/lib/pdfOcr', async (orig) => {
  const actual = await orig<typeof import('@/lib/pdfOcr')>()
  return { ...actual, ocrPdf: mocks.ocrPdf }
})

vi.mock('@/lib/profileParser', async (orig) => {
  const actual = await orig<typeof import('@/lib/profileParser')>()
  return { ...actual, detectAndParse: mocks.detectAndParse }
})

vi.mock('@/lib/resumeFile', async (orig) => {
  const actual = await orig<typeof import('@/lib/resumeFile')>()
  return { ...actual, extractResumeText: mocks.extractResumeText }
})

vi.mock('@/lib/db', () => ({ uploadResume: mocks.uploadResume, updateUserProfile: mocks.updateUserProfile }))
vi.mock('@/context/AppContext', () => ({ useApp: () => mocks.app }))
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', email: 'ada@example.com' } }) }))
vi.mock('@/hooks/useQueryHooks', () => ({ useCompanies: () => ({ data: [] }) }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/hooks/useOtherRoleLanguages', () => ({ useOtherRoleLanguages: () => mocks.langs }))

import { SmartFill } from '@/components/SmartFill'
import { saveDraft, loadDraft } from '@/lib/importDraft'
import { toast } from 'sonner'

const ACCURACY = "I've checked these details and they're accurate"
const NO_RESULT = "We couldn't spot profile details like skills, work history or education in that. Paste your resume text instead, or fill it in yourself."
const SCANNED = 'This PDF has no text we can select. It looks like a scanned image or a design export (for example from Canva). Paste your resume text instead, or upload the original Word file.'
const LINKEDIN_HELP =
  'Open your LinkedIn profile, select the whole page, copy it, and paste it below. We pick out your name, jobs, education and skills.'

function makeStudent(over: Partial<StudentProfile> = {}): StudentProfile {
  return {
    name: 'Ada',
    headline: 'Backend engineer',
    location: '',
    email: 'ada@example.com',
    openToWork: true,
    profileCompletion: 40,
    verified: false,
    gradient: '',
    skills: [],
    preferredRoles: [],
    preferredCompanies: [],
    expectedSalary: '',
    careerInterests: [],
    languages: [],
    experience: [{ title: 'Engineer', org: 'Acme', period: '2020 - 2022', desc: '' }],
    education: [],
    projects: [{ name: 'Ledger', desc: 'old', tags: [] }],
    certifications: ['AWS SAA'],
    achievements: [],
    links: { linkedin: '', github: '', website: '' },
    ...over,
  }
}

function makePro(over: Partial<Professional> = {}): Professional {
  return {
    id: 'u1', name: 'Grace', designation: '', company: '', industry: '', location: '', yearsExp: 0,
    skills: [], responseRate: 0, avgReplyHours: 0, referralsCompleted: 0, rating: 0, reviews: 0,
    verified: false, openForReferrals: false, isOpenToWork: false, maxPerMonth: 5, usedThisMonth: 0,
    successRate: 0, followers: 0, joinedDaysAgo: 0, activityScore: 0, referralPolicy: '',
    openPositions: [], bio: '', badges: [], gradient: '', phone: '', whatsapp: '', email: '',
    hiringTimeline: [], referralDuration: '', linkedinUrl: '', githubUrl: '',
    ...over,
  }
}

function setApp(role: 'student' | 'professional' | 'recruiter', over: Record<string, unknown> = {}) {
  mocks.app = {
    role: role === 'recruiter' ? 'recruiter' : 'individual',
    accountOrigin: role === 'professional' ? 'professional' : role === 'student' ? 'job_seeker' : null,
    professionals: role === 'professional' ? [makePro()] : [],
    student: makeStudent(),
    updateStudent: vi.fn(async () => true),
    updateProfessional: vi.fn(async () => true),
    updateRecruiter: vi.fn(),
    setStudentResume: vi.fn(),
    ...over,
  }
}

async function parsePasted(parsed: ParsedProfile, ui = userEvent.setup()) {
  mocks.detectAndParse.mockReturnValue(parsed)
  await ui.click(screen.getByRole('button', { name: /paste/i }))
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'some resume text' } })
  await ui.click(screen.getByRole('button', { name: 'Read this text' }))
  return ui
}

describe('SmartFill', () => {
  beforeEach(() => {
    localStorage.clear()
    mocks.detectAndParse.mockReset()
    mocks.extractResumeText.mockReset()
    mocks.uploadResume.mockReset()
    mocks.ocrPdf.mockReset()
    vi.mocked(toast.success).mockClear()
    vi.mocked(toast.error).mockClear()
    setApp('student')
    mocks.langs = { checked: true, available: false, items: [], save: vi.fn() }
  })
  afterEach(() => vi.useRealTimers())

  it('keeps Save disabled until the accuracy checkbox is ticked', async () => {
    render(<SmartFill open onOpenChange={vi.fn()} />)
    const ui = await parsePasted({ source: 'text', fullName: { value: 'Ada Lovelace', confidence: 'high' } })
    const save = screen.getByRole('button', { name: 'Save' })
    expect(save).toBeDisabled()
    await ui.click(screen.getByRole('checkbox', { name: ACCURACY }))
    expect(save).toBeEnabled()
  })

  it('defaults to keep when a headline exists and the import is a low-confidence guess', async () => {
    render(<SmartFill open onOpenChange={vi.fn()} />)
    await parsePasted({ source: 'text', jobTitle: { value: 'Staff engineer', confidence: 'low' } })
    expect(screen.getByRole('button', { name: 'Keep current' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Replace' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('shows LinkedIn export instructions in linkedin mode', () => {
    render(<SmartFill open onOpenChange={vi.fn()} initialMode="linkedin" />)
    expect(screen.getByText(LINKEDIN_HELP)).toBeInTheDocument()
    expect(screen.getByRole('textbox')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /choose a resume/i })).toBeInTheDocument()
  })

  it('offers to continue a saved draft and restores its fields', async () => {
    saveDraft('u1', {
      savedAt: Date.now(),
      mode: 'text',
      parsed: { source: 'text', fullName: { value: 'Ada Lovelace', confidence: 'high' } },
      fields: [{ key: 'name', value: 'Ada King Lovelace', choice: 'replace' }],
    })
    const ui = userEvent.setup()
    render(<SmartFill open onOpenChange={vi.fn()} />)
    await ui.click(screen.getByRole('button', { name: 'Continue where you left off' }))
    expect(screen.getByDisplayValue('Ada King Lovelace')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Replace' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('a draft with broken sections is dropped instead of crashing', async () => {
    saveDraft('u1', {
      savedAt: Date.now(),
      mode: 'text',
      parsed: { source: 'text', experiences: { value: 'oops', confidence: 'high' } } as unknown as ParsedProfile,
      fields: [],
    })
    const ui = userEvent.setup()
    render(<SmartFill open onOpenChange={vi.fn()} />)
    await ui.click(screen.getByRole('button', { name: 'Continue where you left off' }))
    expect(screen.getByText(NO_RESULT)).toBeInTheDocument()
    expect(loadDraft('u1', Date.now())).toBeNull()
  })

  it('discarding a draft removes it', async () => {
    saveDraft('u1', {
      savedAt: Date.now(),
      mode: 'text',
      parsed: { source: 'text', fullName: { value: 'Ada Lovelace', confidence: 'high' } },
      fields: [],
    })
    const ui = userEvent.setup()
    render(<SmartFill open onOpenChange={vi.fn()} />)
    await ui.click(screen.getByRole('button', { name: 'Discard' }))
    expect(screen.queryByRole('button', { name: 'Continue where you left off' })).toBeNull()
    expect(loadDraft('u1', Date.now())).toBeNull()
  })

  it('shows the no-result message when nothing is found', async () => {
    render(<SmartFill open onOpenChange={vi.fn()} />)
    await parsePasted({ source: 'text' })
    expect(screen.getByText(NO_RESULT)).toBeInTheDocument()
  })

  it('explains a PDF with no text and offers a one-click paste, without saving anything', async () => {
    mocks.extractResumeText.mockResolvedValue({ ok: false, reason: 'no-text', message: SCANNED })
    const ui = userEvent.setup()
    render(<SmartFill open onOpenChange={vi.fn()} />)
    const input = document.body.querySelector('input[type="file"]') as HTMLInputElement
    expect(input.accept).toContain('.docx')
    await ui.upload(input, new File(['x'], 'scan.pdf', { type: 'application/pdf' }))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(SCANNED)
    expect(alert).toHaveTextContent('Your file stays on this device. Nothing is saved until you press Save.')
    await ui.click(within(alert).getByRole('button', { name: 'Paste resume text' }))
    expect(screen.getByRole('button', { name: 'Read this text' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByPlaceholderText(/Paste your LinkedIn profile page/)).toHaveFocus())
  })

  it('offers to read a scanned PDF on this device and fills the review from it', async () => {
    mocks.extractResumeText.mockResolvedValue({ ok: false, reason: 'no-text', message: SCANNED })
    let report: ((p: { page: number; pages: number }) => void) | undefined
    let finish: ((r: unknown) => void) | undefined
    mocks.ocrPdf.mockImplementation((_f: File, onProgress: typeof report) => {
      report = onProgress
      return new Promise((res) => { finish = res })
    })
    mocks.detectAndParse.mockReturnValue({ source: 'text', fullName: { value: 'Kavya Menon', confidence: 'low' } })
    const ui = userEvent.setup()
    render(<SmartFill open onOpenChange={vi.fn()} />)
    const scan = new File(['x'], 'scan.pdf', { type: 'application/pdf' })
    await ui.upload(document.body.querySelector('input[type="file"]') as HTMLInputElement, scan)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Downloads about 7 MB the first time')
    await ui.click(within(alert).getByRole('button', { name: 'Read scanned PDF on this device' }))
    expect(mocks.ocrPdf).toHaveBeenCalledWith(scan, expect.any(Function))
    report?.({ page: 1, pages: 2 })
    expect(await screen.findByText('Reading page 1 of 2 on this device…')).toBeInTheDocument()
    finish?.({ ok: true, text: 'Kavya Menon\nFrontend Developer', pages: 2 })
    expect(await screen.findByText(/Nothing saves until you press Save/)).toBeInTheDocument()
    expect(mocks.detectAndParse).toHaveBeenCalledWith('Kavya Menon\nFrontend Developer')
    expect(mocks.uploadResume).not.toHaveBeenCalled()
  })

  it('explains when the scanned PDF still cannot be read and keeps the paste action', async () => {
    mocks.extractResumeText.mockResolvedValue({ ok: false, reason: 'no-text', message: SCANNED })
    mocks.ocrPdf.mockResolvedValue({ ok: false, reason: 'unreadable', message: 'OCR failed message' })
    const ui = userEvent.setup()
    render(<SmartFill open onOpenChange={vi.fn()} />)
    await ui.upload(document.body.querySelector('input[type="file"]') as HTMLInputElement, new File(['x'], 'scan.pdf', { type: 'application/pdf' }))
    await ui.click(await screen.findByRole('button', { name: 'Read scanned PDF on this device' }))
    const alert = await screen.findByText('OCR failed message')
    const box = alert.closest('[role="alert"]') as HTMLElement
    expect(within(box).queryByRole('button', { name: 'Read scanned PDF on this device' })).toBeNull()
    expect(within(box).getByRole('button', { name: 'Paste resume text' })).toBeInTheDocument()
  })

  it('does not offer the scanned reader for a damaged file', async () => {
    mocks.extractResumeText.mockResolvedValue({ ok: false, reason: 'unreadable', message: 'Damaged' })
    const ui = userEvent.setup()
    render(<SmartFill open onOpenChange={vi.fn()} />)
    await ui.upload(document.body.querySelector('input[type="file"]') as HTMLInputElement, new File(['x'], 'cv.pdf', { type: 'application/pdf' }))
    await screen.findByText('Damaged')
    expect(screen.queryByRole('button', { name: 'Read scanned PDF on this device' })).toBeNull()
  })

  it('shows the paste action next to the no-result message after a file reads but nothing is found', async () => {
    mocks.extractResumeText.mockResolvedValue({ ok: true, text: 'x', pages: 1 })
    mocks.detectAndParse.mockReturnValue({ source: 'text' })
    const ui = userEvent.setup()
    render(<SmartFill open onOpenChange={vi.fn()} />)
    const input = document.body.querySelector('input[type="file"]') as HTMLInputElement
    await ui.upload(input, new File(['x'], 'cv.pdf', { type: 'application/pdf' }))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(NO_RESULT)
    expect(within(alert).getByRole('button', { name: 'Paste resume text' })).toBeInTheDocument()
  })

  it('job seeker: merges list items without duplicates and never shows phone or summary', async () => {
    const onSaved = vi.fn()
    render(<SmartFill open onOpenChange={vi.fn()} onSaved={onSaved} />)
    const ui = await parsePasted({
      source: 'text',
      summary: { value: 'I build things', confidence: 'high' },
      phone: { value: '+91 98765 43210', confidence: 'low' },
      experiences: {
        value: [
          { title: 'Engineer', org: 'Acme', period: '2020 - 2022', desc: '' },
          { title: 'Intern', org: 'Beta', period: '2019', desc: 'Built tools' },
        ],
        confidence: 'high',
      },
      certifications: { value: ['AWS SAA', 'CKA'], confidence: 'high' },
      projects: { value: [{ name: 'Ledger', desc: 'new', tags: [] }, { name: 'Router', desc: 'fast', tags: ['go'] }], confidence: 'high' },
      achievements: { value: ['Hackathon winner'], confidence: 'low' },
    })
    expect(screen.queryByText('Phone')).toBeNull()
    expect(screen.queryByText('About / summary')).toBeNull()

    expect(screen.getByRole('checkbox', { name: /Engineer · Acme/ })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Intern · Beta/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /^AWS SAA/ })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: /^CKA/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /^Ledger/ })).not.toBeChecked()
    await ui.click(screen.getByRole('checkbox', { name: /^Hackathon winner/ }))
    expect(screen.getByRole('checkbox', { name: /^Hackathon winner/ })).not.toBeChecked()

    await ui.click(screen.getByRole('checkbox', { name: ACCURACY }))
    await ui.click(screen.getByRole('button', { name: 'Save' }))

    const updateStudent = mocks.app.updateStudent as ReturnType<typeof vi.fn>
    await waitFor(() => expect(updateStudent).toHaveBeenCalledTimes(1))
    const patch = updateStudent.mock.calls[0][0]
    expect(patch.experience).toEqual([
      { title: 'Engineer', org: 'Acme', period: '2020 - 2022', desc: '' },
      { title: 'Intern', org: 'Beta', period: '2019', desc: 'Built tools' },
    ])
    expect(patch.certifications).toEqual(['AWS SAA', 'CKA'])
    expect(patch.projects).toEqual([
      { name: 'Ledger', desc: 'old', tags: [] },
      { name: 'Router', desc: 'fast', tags: ['go'] },
    ])
    expect(patch).not.toHaveProperty('achievements')
    expect(patch).not.toHaveProperty('phone')
    expect(patch).not.toHaveProperty('bio')
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect(loadDraft('u1', Date.now())).toBeNull()
  })

  it('job seeker: keeping the headline leaves headline and preferred roles alone', async () => {
    render(<SmartFill open onOpenChange={vi.fn()} />)
    const ui = await parsePasted({
      source: 'text',
      jobTitle: { value: 'Staff engineer', confidence: 'low' },
      location: { value: 'Pune', confidence: 'high' },
    })
    await ui.click(screen.getByRole('checkbox', { name: ACCURACY }))
    await ui.click(screen.getByRole('button', { name: 'Save' }))
    const updateStudent = mocks.app.updateStudent as ReturnType<typeof vi.fn>
    await waitFor(() => expect(updateStudent).toHaveBeenCalledTimes(1))
    expect(updateStudent.mock.calls[0][0]).toEqual({ location: 'Pune' })
  })

  it('job seeker: uploads the file as resume in the same shape as the profile page', async () => {
    mocks.extractResumeText.mockResolvedValue({ ok: true, text: 'resume', pages: 1 })
    mocks.uploadResume.mockResolvedValue({ url: 'https://x/resumes/u1/resume.pdf', name: 'cv.pdf', size: 2048 })
    mocks.detectAndParse.mockReturnValue({ source: 'text', location: { value: 'Pune', confidence: 'high' } })
    const ui = userEvent.setup()
    render(<SmartFill open onOpenChange={vi.fn()} />)
    const file = new File(['%PDF'], 'cv.pdf', { type: 'application/pdf' })
    await ui.upload(document.body.querySelector('input[type="file"]') as HTMLInputElement, file)
    const resumeBox = await screen.findByRole('checkbox', { name: 'Also use this file as my resume' })
    expect(resumeBox).toBeChecked()
    await ui.click(screen.getByRole('checkbox', { name: ACCURACY }))
    await ui.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(mocks.uploadResume).toHaveBeenCalledWith('u1', file))
    const setStudentResume = mocks.app.setStudentResume as ReturnType<typeof vi.fn>
    await waitFor(() => expect(setStudentResume).toHaveBeenCalledTimes(1))
    expect(setStudentResume.mock.calls[0][0]).toEqual({
      name: 'cv.pdf',
      size: '2 KB',
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      url: 'https://x/resumes/u1/resume.pdf',
    })
  })

  it('job seeker: a failed resume upload with nothing else to save is not reported as saved', async () => {
    mocks.extractResumeText.mockResolvedValue({ ok: true, text: 'resume', pages: 1 })
    mocks.uploadResume.mockResolvedValue(null)
    mocks.detectAndParse.mockReturnValue({ source: 'text', jobTitle: { value: 'Staff engineer', confidence: 'low' } })
    const onSaved = vi.fn()
    const onOpenChange = vi.fn()
    const ui = userEvent.setup()
    render(<SmartFill open onOpenChange={onOpenChange} onSaved={onSaved} />)
    await ui.upload(document.body.querySelector('input[type="file"]') as HTMLInputElement, new File(['%PDF'], 'cv.pdf', { type: 'application/pdf' }))
    expect(await screen.findByRole('checkbox', { name: 'Also use this file as my resume' })).toBeChecked()
    await waitFor(() => expect(loadDraft('u1', Date.now())).not.toBeNull(), { timeout: 1500 })
    await ui.click(screen.getByRole('checkbox', { name: ACCURACY }))
    await ui.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(mocks.uploadResume).toHaveBeenCalledTimes(1))
    expect(await screen.findByText(/resume upload failed/i)).toBeInTheDocument()
    expect(mocks.app.updateStudent).not.toHaveBeenCalled()
    expect(toast.success).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
    expect(loadDraft('u1', Date.now())).not.toBeNull()
  })

  it('job seeker: fields saved but resume upload failed shows only the partial message', async () => {
    mocks.extractResumeText.mockResolvedValue({ ok: true, text: 'resume', pages: 1 })
    mocks.uploadResume.mockResolvedValue(null)
    mocks.detectAndParse.mockReturnValue({ source: 'text', location: { value: 'Pune', confidence: 'high' } })
    const onSaved = vi.fn()
    const ui = userEvent.setup()
    render(<SmartFill open onOpenChange={vi.fn()} onSaved={onSaved} />)
    await ui.upload(document.body.querySelector('input[type="file"]') as HTMLInputElement, new File(['%PDF'], 'cv.pdf', { type: 'application/pdf' }))
    await screen.findByRole('checkbox', { name: 'Also use this file as my resume' })
    await ui.click(screen.getByRole('checkbox', { name: ACCURACY }))
    await ui.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    expect(mocks.app.updateStudent).toHaveBeenCalledWith({ location: 'Pune' })
    expect(toast.error).toHaveBeenCalledWith('Your details were saved, but the resume upload failed.')
    expect(toast.success).not.toHaveBeenCalled()
    expect(mocks.app.setStudentResume).not.toHaveBeenCalled()
  })

  it('professional: years of experience are kept unless Replace is chosen', async () => {
    setApp('professional', { professionals: [makePro({ yearsExp: 5 })] })
    render(<SmartFill open onOpenChange={vi.fn()} />)
    const ui = await parsePasted({
      source: 'text',
      startDate: { value: '2015-01', confidence: 'high' },
      location: { value: 'Pune', confidence: 'high' },
    })
    expect(screen.getByText('Current: 5 yrs')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Keep current' })).toHaveAttribute('aria-pressed', 'true')
    await ui.click(screen.getByRole('checkbox', { name: ACCURACY }))
    await ui.click(screen.getByRole('button', { name: 'Save' }))
    const updateProfessional = mocks.app.updateProfessional as ReturnType<typeof vi.fn>
    await waitFor(() => expect(updateProfessional).toHaveBeenCalledTimes(1))
    expect(updateProfessional.mock.calls[0]).toEqual(['u1', { location: 'Pune' }])
  })

  it('job seeker with a resume already: the resume box starts unticked', async () => {
    setApp('student', { student: makeStudent({ resumeFile: { name: 'old.pdf', size: '1 KB', date: 'Jan 1, 2026' } }) })
    mocks.extractResumeText.mockResolvedValue({ ok: true, text: 'resume', pages: 1 })
    mocks.detectAndParse.mockReturnValue({ source: 'text', location: { value: 'Pune', confidence: 'high' } })
    const ui = userEvent.setup()
    render(<SmartFill open onOpenChange={vi.fn()} />)
    await ui.upload(document.body.querySelector('input[type="file"]') as HTMLInputElement, new File(['%PDF'], 'cv.pdf', { type: 'application/pdf' }))
    expect(await screen.findByRole('checkbox', { name: 'Also use this file as my resume' })).not.toBeChecked()
  })

  it('autosaves the draft after a field change', async () => {
    render(<SmartFill open onOpenChange={vi.fn()} />)
    await parsePasted({ source: 'text', location: { value: 'Pune', confidence: 'high' } })
    fireEvent.change(screen.getByDisplayValue('Pune'), { target: { value: 'Pune, MH' } })
    await waitFor(() => {
      const d = loadDraft('u1', Date.now())
      expect(d?.fields.find((f) => f.key === 'location')?.value).toBe('Pune, MH')
    }, { timeout: 1500 })
  })

  it('professional: never offers or saves an imported phone, then the referral step pre-fills open positions', async () => {
    setApp('professional')
    const onSaved = vi.fn()
    render(<SmartFill open onOpenChange={vi.fn()} onSaved={onSaved} />)
    const ui = await parsePasted({
      source: 'text',
      jobTitle: { value: 'Staff engineer', confidence: 'high' },
      phone: { value: '+91 98765 43210', confidence: 'low' },
      summary: { value: 'I build payments systems', confidence: 'high' },
      experiences: { value: [{ title: 'Intern', org: 'Beta', period: '2019', desc: '' }], confidence: 'high' },
    })
    expect(screen.queryByText('Phone')).toBeNull()
    expect(screen.queryByDisplayValue('+91 98765 43210')).toBeNull()
    expect(screen.getByRole('checkbox', { name: /Intern · Beta/ })).toBeChecked()
    await ui.click(screen.getByRole('checkbox', { name: ACCURACY }))
    await ui.click(screen.getByRole('button', { name: 'Save' }))

    const updateProfessional = mocks.app.updateProfessional as ReturnType<typeof vi.fn>
    await waitFor(() => expect(updateProfessional).toHaveBeenCalledTimes(1))
    expect(updateProfessional.mock.calls[0]).toEqual(['u1', {
      designation: 'Staff engineer',
      bio: 'I build payments systems',
      experience: [{ title: 'Intern', org: 'Beta', period: '2019', desc: '' }],
    }])
    expect(onSaved).not.toHaveBeenCalled()

    const positions = await screen.findByRole('list', { name: 'Open positions' })
    expect(within(positions).getByText('Staff engineer')).toBeInTheDocument()
    const policy = screen.getByPlaceholderText('e.g. I refer people with 2+ years in backend roles')
    await ui.type(policy, 'Backend folks with Go')
    await ui.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(updateProfessional).toHaveBeenCalledTimes(2))
    expect(updateProfessional.mock.calls[1]).toEqual(['u1', {
      openPositions: ['Staff engineer'],
      referralPolicy: 'Backend folks with Go',
    }])
    expect(onSaved).toHaveBeenCalledTimes(1)
  })

  it('professional: skip leaves open positions and policy untouched', async () => {
    setApp('professional')
    const onSaved = vi.fn()
    render(<SmartFill open onOpenChange={vi.fn()} onSaved={onSaved} />)
    const ui = await parsePasted({ source: 'text', jobTitle: { value: 'Staff engineer', confidence: 'high' } })
    await ui.click(screen.getByRole('checkbox', { name: ACCURACY }))
    await ui.click(screen.getByRole('button', { name: 'Save' }))
    await ui.click(await screen.findByRole('button', { name: 'Skip for now' }))
    expect((mocks.app.updateProfessional as ReturnType<typeof vi.fn>)).toHaveBeenCalledTimes(1)
    expect(onSaved).toHaveBeenCalledTimes(1)
  })

  it('professional: existing open positions are not replaced unless edited', async () => {
    setApp('professional', { professionals: [makePro({ openPositions: ['SRE'], referralPolicy: 'Ask first' })] })
    render(<SmartFill open onOpenChange={vi.fn()} />)
    const ui = await parsePasted({ source: 'text', jobTitle: { value: 'Staff engineer', confidence: 'high' } })
    await ui.click(screen.getByRole('checkbox', { name: ACCURACY }))
    await ui.click(screen.getByRole('button', { name: 'Save' }))
    const positions = await screen.findByRole('list', { name: 'Open positions' })
    expect(within(positions).getByText('SRE')).toBeInTheDocument()
    expect(within(positions).queryByText('Staff engineer')).toBeNull()
    await ui.click(screen.getByRole('button', { name: 'Save' }))
    const updateProfessional = mocks.app.updateProfessional as ReturnType<typeof vi.fn>
    expect(updateProfessional).toHaveBeenCalledTimes(1)
  })

  it('recruiter: keeps the current company and job title unless Replace is chosen', async () => {
    setApp('recruiter')
    const onSaved = vi.fn()
    const onOpenChange = vi.fn()
    render(<SmartFill open onOpenChange={onOpenChange} onSaved={onSaved} recruiterExisting={{ company: 'Acme', jobTitle: 'Talent Lead' }} />)
    const ui = await parsePasted({
      source: 'text',
      company: { value: 'Globex', confidence: 'high' },
      jobTitle: { value: 'Head of Hiring', confidence: 'high' },
    })
    expect(screen.getByText('Current: Acme')).toBeInTheDocument()
    expect(screen.getByText('Current: Talent Lead')).toBeInTheDocument()
    for (const b of screen.getAllByRole('button', { name: 'Keep current' })) expect(b).toHaveAttribute('aria-pressed', 'true')
    await ui.click(screen.getByRole('checkbox', { name: ACCURACY }))
    await ui.click(screen.getByRole('button', { name: 'Save' }))
    const updateRecruiter = mocks.app.updateRecruiter as ReturnType<typeof vi.fn>
    expect(updateRecruiter).not.toHaveBeenCalled()
  })

  it('recruiter: Replace writes the new company and calls onSaved', async () => {
    setApp('recruiter')
    const onSaved = vi.fn()
    render(<SmartFill open onOpenChange={vi.fn()} onSaved={onSaved} recruiterExisting={{ company: 'Acme', jobTitle: '' }} />)
    const ui = await parsePasted({
      source: 'text',
      company: { value: 'Globex', confidence: 'high' },
      jobTitle: { value: 'Head of Hiring', confidence: 'high' },
    })
    await ui.click(screen.getByRole('button', { name: 'Replace' }))
    await ui.click(screen.getByRole('checkbox', { name: ACCURACY }))
    await ui.click(screen.getByRole('button', { name: 'Save' }))
    const updateRecruiter = mocks.app.updateRecruiter as ReturnType<typeof vi.fn>
    await waitFor(() => expect(updateRecruiter).toHaveBeenCalledWith({ company_name: 'Globex', job_title: 'Head of Hiring' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
  })

  describe('a pasted LinkedIn profile link', () => {
    const LINK = 'https://www.linkedin.com/in/ada-lovelace/?utm_source=share'
    const SAVED = 'https://www.linkedin.com/in/ada-lovelace'

    async function pasteLink(mode: 'linkedin' | 'text' = 'linkedin') {
      const ui = userEvent.setup()
      render(<SmartFill open onOpenChange={vi.fn()} initialMode={mode} />)
      fireEvent.change(screen.getByRole('textbox', { name: 'Resume or profile text' }), { target: { value: LINK } })
      return ui
    }

    it('explains that the link cannot be opened and offers three ways on', async () => {
      await pasteLink()
      const note = screen.getByRole('status')
      expect(note).toHaveTextContent("LinkedIn doesn't let other sites open your profile")
      expect(note).toHaveTextContent(SAVED)
      expect(within(note).getByRole('button', { name: 'Save LinkedIn URL & Continue' })).toBeEnabled()
      expect(within(note).getByRole('button', { name: 'Upload LinkedIn PDF' })).toBeEnabled()
      expect(within(note).getByRole('button', { name: 'Paste my copied profile' })).toBeEnabled()
      expect(screen.queryByRole('button', { name: 'Read this text' })).toBeNull()
      expect(mocks.detectAndParse).not.toHaveBeenCalled()
    })

    it('saves nothing until the save button is pressed', async () => {
      const ui = await pasteLink()
      expect(mocks.app.updateStudent).not.toHaveBeenCalled()
      await ui.click(screen.getByRole('button', { name: 'Save LinkedIn URL & Continue' }))
      expect(mocks.app.updateStudent).toHaveBeenCalledWith({ links: { linkedin: SAVED, github: '', website: '' } })
      expect(await screen.findByText('LinkedIn link saved. Now copy your whole LinkedIn profile page and paste it here.')).toBeInTheDocument()
      expect(screen.getByRole('textbox', { name: 'Resume or profile text' })).toHaveValue('')
    })

    it('saves to the professional profile', async () => {
      setApp('professional')
      const ui = await pasteLink('text')
      await ui.click(screen.getByRole('button', { name: 'Save LinkedIn URL & Continue' }))
      expect(mocks.app.updateProfessional).toHaveBeenCalledWith('u1', { linkedinUrl: SAVED })
    })

    it('saves to the recruiter account', async () => {
      setApp('recruiter')
      mocks.updateUserProfile.mockResolvedValue(true)
      const ui = await pasteLink()
      await ui.click(screen.getByRole('button', { name: 'Save LinkedIn URL & Continue' }))
      expect(mocks.updateUserProfile).toHaveBeenCalledWith('u1', { linkedin: SAVED })
    })

    it('keeps the link and says so when saving fails', async () => {
      setApp('student', { updateStudent: vi.fn(async () => false) })
      const ui = await pasteLink()
      await ui.click(screen.getByRole('button', { name: 'Save LinkedIn URL & Continue' }))
      expect(await screen.findByText("Couldn't save your LinkedIn link. Try again.")).toBeInTheDocument()
      expect(screen.getByRole('textbox', { name: 'Resume or profile text' })).toHaveValue(LINK)
    })

    it('Paste my copied profile clears the link and focuses the text box', async () => {
      const ui = await pasteLink('text')
      await ui.click(screen.getByRole('button', { name: 'Paste my copied profile' }))
      const box = screen.getByRole('textbox', { name: 'Resume or profile text' })
      expect(box).toHaveValue('')
      expect(box).toHaveFocus()
      expect(screen.getByRole('button', { name: 'LinkedIn' })).toHaveAttribute('aria-pressed', 'true')
    })

    it('Upload LinkedIn PDF opens the file picker', async () => {
      const ui = await pasteLink()
      const input = document.querySelector('input[type="file"]') as HTMLInputElement
      const click = vi.spyOn(input, 'click')
      await ui.click(screen.getByRole('button', { name: 'Upload LinkedIn PDF' }))
      expect(click).toHaveBeenCalled()
    })
  })

  describe('languages for professionals and recruiters', () => {
    const withLangs: ParsedProfile = {
      source: 'text',
      fullName: { value: 'Grace Hopper', confidence: 'high' },
      languages: { value: [{ name: 'English', proficiency: 'Professional' }, { name: 'Hindi', proficiency: 'Native' }], confidence: 'high' },
    }

    it('offers and saves languages once the profile can store them', async () => {
      setApp('professional')
      const save = vi.fn().mockResolvedValue(true)
      mocks.langs = { checked: true, available: true, items: ['Hindi'], save }
      render(<SmartFill open onOpenChange={vi.fn()} />)
      const ui = await parsePasted(withLangs)
      expect(screen.getByText('English — Professional')).toBeInTheDocument()
      await ui.click(screen.getByRole('checkbox', { name: ACCURACY }))
      await ui.click(screen.getByRole('button', { name: 'Save' }))
      await waitFor(() => expect(save).toHaveBeenCalledWith(['Hindi', 'English — Professional']))
      const calls = vi.mocked(mocks.app.updateProfessional as (id: string, p: object) => Promise<boolean>).mock.calls
      expect(calls.every(([, patch]) => !('languages' in patch))).toBe(true)
      expect(toast.success).toHaveBeenCalledWith('Profile updated', { id: 'profile-save' })
    })

    it('leaves languages out while the profile cannot store them', async () => {
      setApp('recruiter')
      render(<SmartFill open onOpenChange={vi.fn()} />)
      await parsePasted(withLangs)
      expect(screen.queryByText('English — Professional')).toBeNull()
      expect(mocks.langs.save).not.toHaveBeenCalled()
    })

    it('keeps the other details when only the languages fail to save', async () => {
      setApp('recruiter')
      const save = vi.fn().mockResolvedValue(false)
      mocks.langs = { checked: true, available: true, items: [], save }
      render(<SmartFill open onOpenChange={vi.fn()} />)
      const ui = await parsePasted({ ...withLangs, company: { value: 'Initech', confidence: 'high' } })
      await ui.click(screen.getByRole('checkbox', { name: ACCURACY }))
      await ui.click(screen.getByRole('button', { name: 'Save' }))
      await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Your details were saved, but your languages could not be saved. Add them on your profile.'))
      expect(mocks.app.updateRecruiter).toHaveBeenCalled()
    })
  })
})
