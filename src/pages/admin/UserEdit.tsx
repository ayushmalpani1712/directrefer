import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ExternalLink, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { BackButton, BrandLoader, Button, IconButton } from '@/components/ds'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { GAvatar } from '@/components/ui-kit'
import { Switch } from '@/components/ui/switch'
import { ProfileSection, ProfileSheet, editInputClass } from '@/components/profile/ProfileShell'
import { RECRUITER_VISIBLE } from '@/data/constants'
import { cn } from '@/lib/utils'
import {
  ACCOUNT_FIELDS, SEEKER_FIELDS, WORK_FIELDS, changedLabels, emptyRow, fetchProfileForEdit, findProblem,
  saveProfileEdit, toForm, toPatch,
  type EditPart, type FieldDef, type FormState, type FormValue, type ProfileForEdit, type RowValue,
} from '@/lib/admin/profileEdit'

const areaClass = cn(editInputClass, 'h-auto min-h-[84px] resize-y py-2 leading-relaxed')

const PART_NAME: Record<EditPart, string> = {
  account: 'Account',
  seeker: 'What they are looking for',
  work: 'Their work',
}

function RowsEditor({ def, value, onChange }: { def: FieldDef; value: RowValue[]; onChange: (next: RowValue[]) => void }) {
  const name = def.rowName ?? 'entry'
  const setCell = (index: number, key: string, text: string) => {
    onChange(value.map((row, i) => (i === index ? { ...row, values: { ...row.values, [key]: text } } : row)))
  }
  return (
    <div className="space-y-3">
      {value.length === 0 && <p className="text-[13px] text-muted-foreground">Nothing added yet.</p>}
      {value.map((row, index) => (
        <fieldset key={index} className="rounded-2xl border border-[hsl(var(--surface-border))] p-3.5">
          <legend className="sr-only">{`${def.label} ${index + 1}`}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {(def.rows ?? []).map((field) => (
              <label key={field.key} className={cn('block min-w-0', field.kind === 'long' && 'sm:col-span-2')}>
                <span className="mb-1 block text-xs font-medium text-muted-foreground">{field.label}</span>
                {field.kind === 'long'
                  ? <textarea rows={3} value={row.values[field.key] ?? ''} onChange={(e) => setCell(index, field.key, e.target.value)} className={areaClass} />
                  : <input value={row.values[field.key] ?? ''} onChange={(e) => setCell(index, field.key, e.target.value)} className={editInputClass} />}
              </label>
            ))}
          </div>
          <div className="mt-2 flex justify-end">
            <IconButton label={`Remove ${name} ${index + 1}`} variant="ghost" size="icon" className="text-destructive" onClick={() => onChange(value.filter((_, i) => i !== index))}>
              <Trash2 className="h-3.5 w-3.5" />
            </IconButton>
          </div>
        </fieldset>
      ))}
      <Button type="button" variant="secondary" size="sm" disabled={value.length >= 30} onClick={() => onChange([...value, emptyRow(def)])}>
        <Plus className="mr-1 h-3.5 w-3.5" />Add {name}
      </Button>
    </div>
  )
}

function FieldControl({ def, value, onChange }: { def: FieldDef; value: FormValue | undefined; onChange: (next: FormValue) => void }) {
  if (def.kind === 'switch') {
    return (
      <div className="flex items-start justify-between gap-4 rounded-2xl border border-[hsl(var(--surface-border))] px-3.5 py-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">{def.label}</p>
          {def.hint && <p className="mt-0.5 text-xs text-muted-foreground">{def.hint}</p>}
        </div>
        <Switch checked={value === true} onCheckedChange={(next) => onChange(next)} aria-label={def.label} />
      </div>
    )
  }
  if (def.kind === 'rows') {
    return (
      <div>
        <p className="mb-2 text-xs font-medium text-muted-foreground">{def.label}</p>
        <RowsEditor def={def} value={Array.isArray(value) ? value : []} onChange={onChange} />
      </div>
    )
  }
  const text = typeof value === 'string' ? value : ''
  const options = (def.options ?? []).filter((o) => RECRUITER_VISIBLE || o.value !== 'recruiter' || text === 'recruiter')
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs font-medium text-muted-foreground">{def.label}</span>
      {def.kind === 'select' ? (
        <select value={text} onChange={(e) => onChange(e.target.value)} className={editInputClass}>
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : def.kind === 'long' || def.kind === 'lines' ? (
        <textarea rows={def.kind === 'lines' ? 4 : 3} value={text} onChange={(e) => onChange(e.target.value)} className={areaClass} />
      ) : (
        <input value={text} inputMode={def.kind === 'number' ? 'numeric' : undefined} onChange={(e) => onChange(e.target.value)} className={editInputClass} />
      )}
      {def.hint && <span className="mt-1 block text-xs text-muted-foreground">{def.hint}</span>}
    </label>
  )
}

function FieldGrid({ defs, form, onChange }: { defs: FieldDef[]; form: FormState; onChange: (key: string, next: FormValue) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {defs.map((def) => (
        <div key={def.key} className={cn('min-w-0', (def.wide || def.kind === 'rows') && 'sm:col-span-2')}>
          <FieldControl def={def} value={form[def.key]} onChange={(next) => onChange(def.key, next)} />
        </div>
      ))}
    </div>
  )
}

interface Forms {
  account: FormState
  seeker: FormState
  work: FormState
}

function formsFrom(profile: ProfileForEdit): Forms {
  return {
    account: toForm(ACCOUNT_FIELDS, profile.account),
    seeker: toForm(SEEKER_FIELDS, profile.seeker),
    work: toForm(WORK_FIELDS, profile.work ?? { referral_capacity: 5 }),
  }
}

export default function AdminUserEdit() {
  const { id = '' } = useParams()
  const [profile, setProfile] = useState<ProfileForEdit | null>(null)
  const [missing, setMissing] = useState(false)
  const [start, setStart] = useState<Forms | null>(null)
  const [forms, setForms] = useState<Forms | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    const next = await fetchProfileForEdit(id).catch(() => null)
    if (!next) { setMissing(true); return }
    const fresh = formsFrom(next)
    setProfile(next)
    setStart(fresh)
    setForms(fresh)
  }, [id])

  useEffect(() => { void load() }, [load])

  const role = typeof profile?.account.role === 'string' ? profile.account.role : ''
  const personal = role === 'job_seeker' || role === 'professional'
  const seekerLocked = Boolean(profile?.seeker?.deleted_at)
  const workLocked = Boolean(profile?.work?.deleted_at)

  const patches = useMemo(() => {
    if (!start || !forms) return { account: {}, seeker: {}, work: {} }
    return {
      account: toPatch(ACCOUNT_FIELDS, start.account, forms.account),
      seeker: personal && !seekerLocked ? toPatch(SEEKER_FIELDS, start.seeker, forms.seeker) : {},
      work: personal && !workLocked ? toPatch(WORK_FIELDS, start.work, forms.work) : {},
    }
  }, [start, forms, personal, seekerLocked, workLocked])

  const labels = useMemo(() => [
    ...changedLabels(ACCOUNT_FIELDS, patches.account),
    ...changedLabels(SEEKER_FIELDS, patches.seeker),
    ...changedLabels(WORK_FIELDS, patches.work),
  ], [patches])
  const dirty = labels.length > 0

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const setField = (part: keyof Forms) => (key: string, next: FormValue) => {
    setForms((prev) => (prev ? { ...prev, [part]: { ...prev[part], [key]: next } } : prev))
  }

  const askToSave = () => {
    if (!forms) return
    const problem = findProblem(ACCOUNT_FIELDS, forms.account)
      ?? (Object.keys(patches.seeker).length > 0 ? findProblem(SEEKER_FIELDS, forms.seeker) : null)
      ?? (Object.keys(patches.work).length > 0 ? findProblem(WORK_FIELDS, forms.work) : null)
    if (problem) { toast.error(problem); return }
    setConfirming(true)
  }

  const save = async () => {
    if (!profile) return
    setSaving(true)
    try {
      const result = await saveProfileEdit(id, {
        ...patches,
        seekerExists: Boolean(profile.seeker),
        workExists: Boolean(profile.work),
      })
      if (result.failed.length === 0) toast.success('Profile saved')
      else if (result.saved.length === 0) toast.error('Nothing was saved. Try again.')
      else toast.error(`Saved, except: ${result.failed.map((p) => PART_NAME[p]).join(', ')}. Try that part again.`)
      if (result.saved.length > 0) await load()
    } catch {
      toast.error('Nothing was saved. Try again.')
    } finally {
      setSaving(false)
      setConfirming(false)
    }
  }

  if (missing) {
    return (
      <div className="space-y-4">
        <BackButton to="/admin/users" label="All people" />
        <p className="rounded-[24px] border border-[hsl(var(--surface-border))] bg-card p-8 text-center text-sm text-muted-foreground" role="status">This person could not be found.</p>
      </div>
    )
  }

  if (!profile || !forms) {
    return <div className="flex min-h-[40vh] items-center justify-center"><BrandLoader /></div>
  }

  const name = typeof forms.account.full_name === 'string' && forms.account.full_name.trim() ? forms.account.full_name.trim() : 'This person'
  const email = typeof profile.account.email === 'string' ? profile.account.email : ''
  const publicHref = role === 'professional' ? `/professionals/${id}` : role === 'job_seeker' ? `/job-seekers/${id}` : role === 'recruiter' ? `/company/${id}` : null

  return (
    <div className="space-y-6 pb-24">
      <BackButton to="/admin/users" label="All people" />

      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <GAvatar name={name} userId={id} className="h-14 w-14 shrink-0 text-lg" />
          <div className="min-w-0">
            <h1 className="truncate text-[22px] font-semibold leading-tight tracking-tight">Edit {name}</h1>
            <p className="mt-1 truncate text-sm text-muted-foreground">{email}</p>
          </div>
        </div>
        {publicHref && (
          <Link to={publicHref} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
            See their profile<ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </Link>
        )}
      </header>

      <p className="rounded-2xl border border-[hsl(var(--surface-border))] px-4 py-3 text-[13px] text-muted-foreground">
        You are changing another person’s profile. They will see the new details the next time they open the site, and every save is written to Admin history. The email, password, photo and resume file can only be changed by the person.
      </p>

      <ProfileSheet>
        <ProfileSection title="Account">
          <FieldGrid defs={ACCOUNT_FIELDS} form={forms.account} onChange={setField('account')} />
        </ProfileSection>
      </ProfileSheet>

      {personal ? (
        <>
          <ProfileSheet>
            <ProfileSection title="What they are looking for">
              {seekerLocked ? (
                <p className="text-[13px] text-muted-foreground">This section is switched off for this account, so it cannot be edited here.</p>
              ) : (
                <>
                  {!profile.seeker && <p className="mb-4 text-[13px] text-muted-foreground">They have not started this section. If you fill it in and save, it is started for them, with being found switched off.</p>}
                  {profile.resumeName && <p className="mb-4 text-[13px] text-muted-foreground">Resume on file: {profile.resumeName}</p>}
                  <FieldGrid defs={SEEKER_FIELDS} form={forms.seeker} onChange={setField('seeker')} />
                </>
              )}
            </ProfileSection>
          </ProfileSheet>

          <ProfileSheet>
            <ProfileSection title="Their work">
              {workLocked ? (
                <p className="text-[13px] text-muted-foreground">This section is switched off for this account, so it cannot be edited here.</p>
              ) : (
                <>
                  {!profile.work && <p className="mb-4 text-[13px] text-muted-foreground">They have not started this section. If you fill it in and save, it is started for them, with referrals and search switched off.</p>}
                  <FieldGrid defs={WORK_FIELDS} form={forms.work} onChange={setField('work')} />
                </>
              )}
            </ProfileSection>
          </ProfileSheet>
        </>
      ) : (
        <p className="rounded-2xl border border-[hsl(var(--surface-border))] px-4 py-3 text-[13px] text-muted-foreground">
          {role === 'recruiter' ? 'Recruiter company details are edited by the recruiter. Only the account details above can be changed here.' : 'Admin accounts have no public profile. Only the account details above can be changed here.'}
        </p>
      )}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[hsl(var(--surface-border))] bg-background/95 backdrop-blur max-md:bottom-[calc(78px+env(safe-area-inset-bottom,0px))]">
        <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-3 px-5 py-3 lg:px-7">
          <p className="min-w-0 truncate text-[13px] text-muted-foreground" role="status">
            {dirty ? `${labels.length} ${labels.length === 1 ? 'change' : 'changes'} not saved` : 'No changes yet'}
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <Button variant="ghost" size="sm" disabled={!dirty || saving} onClick={() => setForms(start)}>Undo changes</Button>
            <Button size="sm" disabled={!dirty} loading={saving} onClick={askToSave}>Save changes</Button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Save changes to ${name}?`}
        description="These parts of their profile will change:"
        confirmLabel={saving ? 'Saving…' : 'Save changes'}
        pending={saving}
        variant="default"
        onConfirm={save}
      >
        <ul className="max-h-[40vh] list-disc space-y-1 overflow-y-auto pl-5 text-sm">
          {labels.map((label, i) => <li key={`${label}-${i}`}>{label}</li>)}
        </ul>
      </ConfirmDialog>
    </div>
  )
}
