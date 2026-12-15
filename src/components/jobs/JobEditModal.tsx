import { useState } from 'react'
import { Button, Field, Modal, NativeSelect, TextArea, TextInput } from '@/components/ds'
import type { Job } from '@/data/constants'
import { JOB_TYPES } from '@/lib/jobSearch'

export interface JobEditValues {
  title: string
  location: string
  type: string
  salary: string
  deadline: string
  description: string
  application_url: string
}

export function validateJobEdit(v: JobEditValues): Partial<Record<keyof JobEditValues, string>> {
  const errors: Partial<Record<keyof JobEditValues, string>> = {}
  if (!v.title.trim()) errors.title = 'Add a job title.'
  if (v.application_url.trim() && !/^https?:\/\/\S+\.\S+/.test(v.application_url.trim())) errors.application_url = 'Use a full link starting with https://'
  if (v.deadline && Number.isNaN(new Date(v.deadline).getTime())) errors.deadline = 'Pick a valid date.'
  return errors
}

export function JobEditModal({
  job, onClose, onSave,
}: { job: Job | null; onClose: () => void; onSave: (patch: Partial<Job>) => Promise<boolean> }) {
  return (
    <Modal variant="drawer" open={!!job} onOpenChange={(o) => { if (!o) onClose() }} title="Edit job" size="lg">
      {job && <JobEditForm key={job.id} job={job} onClose={onClose} onSave={onSave} />}
    </Modal>
  )
}

function JobEditForm({ job, onClose, onSave }: { job: Job; onClose: () => void; onSave: (patch: Partial<Job>) => Promise<boolean> }) {
  const [v, setV] = useState<JobEditValues>({
    title: job.title,
    location: job.location,
    type: job.type || 'Full-time',
    salary: job.salary,
    deadline: job.expires_at ? job.expires_at.slice(0, 10) : '',
    description: job.description ?? '',
    application_url: job.application_url ?? '',
  })
  const [errors, setErrors] = useState<ReturnType<typeof validateJobEdit>>({})
  const [saving, setSaving] = useState(false)
  const set = (k: keyof JobEditValues) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const errs = validateJobEdit(v)
    setErrors(errs)
    if (Object.keys(errs).length) return
    setSaving(true)
    try {
      const ok = await onSave({
        title: v.title.trim(),
        location: v.location.trim(),
        type: v.type,
        salary: v.salary.trim(),
        expires_at: v.deadline ? new Date(`${v.deadline}T23:59:59`).toISOString() : undefined,
        description: v.description,
        application_url: v.application_url.trim(),
      })
      if (ok) onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Job title" required error={errors.title}>
        {(p) => <TextInput {...p} value={v.title} onChange={set('title')} autoFocus />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Location">
          {(p) => <TextInput {...p} value={v.location} onChange={set('location')} placeholder="e.g. Bengaluru or Remote" />}
        </Field>
        <Field label="Type">
          {(p) => (
            <NativeSelect {...p} value={v.type} onChange={set('type')}>
              {[...new Set([...JOB_TYPES, v.type])].map((t) => <option key={t} value={t}>{t}</option>)}
            </NativeSelect>
          )}
        </Field>
        <Field label="Salary range" hint="Optional">
          {(p) => <TextInput {...p} value={v.salary} onChange={set('salary')} placeholder="e.g. ₹18–24 LPA" />}
        </Field>
        <Field label="Apply by" hint="Optional. The job closes after this date." error={errors.deadline}>
          {(p) => <TextInput {...p} type="date" value={v.deadline} onChange={set('deadline')} />}
        </Field>
      </div>
      <Field label="Application link" hint="Optional. Where candidates apply on your site." error={errors.application_url}>
        {(p) => <TextInput {...p} type="url" inputMode="url" value={v.application_url} onChange={set('application_url')} placeholder="https://" />}
      </Field>
      <Field label="Description">
        {(p) => <TextArea {...p} rows={6} value={v.description} onChange={set('description')} />}
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={saving}>Save</Button>
      </div>
    </form>
  )
}
