import { useState } from 'react'
import { Check, Loader2, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Professional } from '@/data/constants'

export const POLICY_PLACEHOLDER = 'e.g. I refer people with 2+ years in backend roles'

interface ProfessionalStepProps {
  existingPositions: string[]
  existingPolicy: string
  importedTitle: string
  busy: boolean
  onSave: (patch: Partial<Professional>) => void
  onSkip: () => void
}

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((v, i) => v === b[i])

export function ProfessionalStep({ existingPositions, existingPolicy, importedTitle, busy, onSave, onSkip }: ProfessionalStepProps) {
  const [positions, setPositions] = useState<string[]>(() =>
    existingPositions.length ? existingPositions : importedTitle.trim() ? [importedTitle.trim()] : [],
  )
  const [draft, setDraft] = useState('')
  const [policy, setPolicy] = useState(existingPolicy)

  const add = () => {
    const v = draft.trim()
    if (!v) return
    setPositions((prev) => (prev.some((p) => p.toLowerCase() === v.toLowerCase()) ? prev : [...prev, v]))
    setDraft('')
  }

  const save = () => {
    const patch: Partial<Professional> = {}
    if (!sameList(positions, existingPositions)) patch.openPositions = positions
    if (policy.trim() !== existingPolicy.trim()) patch.referralPolicy = policy.trim()
    onSave(patch)
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Tell candidates which roles you can refer for. You can change this later on your profile.
      </p>

      <div className="space-y-2">
        <label htmlFor="sf-position" className="text-xs font-semibold">Open positions</label>
        {positions.length > 0 && (
          <ul aria-label="Open positions" className="flex flex-wrap gap-2">
            {positions.map((p) => (
              <li key={p} className="inline-flex max-w-full items-center rounded-full bg-muted pl-3 text-sm">
                <span className="truncate">{p}</span>
                <button
                  type="button"
                  aria-label={`Remove ${p}`}
                  className="focus-ring tap-target relative inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
                  onClick={() => setPositions((prev) => prev.filter((x) => x !== p))}
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex gap-2">
          <Input
            id="sf-position"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                add()
              }
            }}
            placeholder="Add a role, e.g. Backend engineer"
            className="h-11 min-w-0 flex-1 text-sm"
          />
          <Button type="button" variant="outline" className="shrink-0" disabled={!draft.trim()} onClick={add}>
            <Plus className="mr-1 h-4 w-4" /> Add
          </Button>
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="sf-policy" className="text-xs font-semibold">Referral policy</label>
        <Input
          id="sf-policy"
          value={policy}
          onChange={(e) => setPolicy(e.target.value)}
          placeholder={POLICY_PLACEHOLDER}
          maxLength={200}
          className="h-11 text-sm"
        />
      </div>

      <div className="flex gap-2 pt-1">
        <Button type="button" variant="outline" className="flex-1" disabled={busy} onClick={onSkip}>
          Skip for now
        </Button>
        <Button type="button" className="flex-1" disabled={busy} onClick={save}>
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
          Save
        </Button>
      </div>
    </div>
  )
}
