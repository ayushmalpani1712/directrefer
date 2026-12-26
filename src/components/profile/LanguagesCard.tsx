import { Button, IconButton, Skeleton } from '@/components/ds'
import { useState } from 'react'
import { Languages, Pencil, Plus, X } from 'lucide-react'
import { ProfileSection, editInputClass } from '@/components/profile/ProfileShell'
import { LanguageTags } from '@/components/profile/ProfileLists'
import { formatLanguage, parseStoredLanguage, type Language } from '@/lib/resumeLists'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { useOtherRoleLanguages } from '@/hooks/useOtherRoleLanguages'

const LEVELS = ['Native', 'Fluent', 'Professional', 'Conversational', 'Basic']

const toRows = (items: string[]): Language[] => items.map(parseStoredLanguage)

function cleanName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().replace(/\b\p{L}/gu, (c) => c.toUpperCase())
}

export function LanguagesCard({
  items,
  onSave,
  className,
}: {
  items: string[]
  onSave?: (next: string[]) => Promise<boolean> | boolean
  className?: string
}) {
  const [editing, setEditing] = useState(false)
  const [rows, setRows] = useState<Language[]>([])
  const [saving, setSaving] = useState(false)

  const start = () => {
    setRows(items.length ? toRows(items) : [{ name: '' }])
    setEditing(true)
  }

  const update = (i: number, patch: Partial<Language>) =>
    setRows((prev) => prev.map((r, j) => (j === i ? { ...r, ...patch } : r)))

  const save = async () => {
    if (!onSave) return
    const seen = new Set<string>()
    const next: string[] = []
    for (const r of rows) {
      const name = cleanName(r.name)
      if (!name || seen.has(name.toLowerCase())) continue
      seen.add(name.toLowerCase())
      next.push(formatLanguage(r.proficiency ? { name, proficiency: r.proficiency } : { name }))
    }
    setSaving(true)
    const ok = await onSave(next)
    setSaving(false)
    if (ok) setEditing(false)
  }

  const action =
    onSave && !editing ? (
      <Button variant="ghost" size="sm" className="h-8 text-primary" onClick={start} aria-label="Edit languages">
        <Pencil className="h-3.5 w-3.5" />
      </Button>
    ) : null

  return (
    <ProfileSection
      title="Languages"
      icon={<Languages className="h-4 w-4 text-primary" />}
      action={action}
      empty={!onSave && items.length === 0}
      className={className}
    >
      {editing ? (
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                className={cn(editInputClass, 'min-w-0 flex-1')}
                aria-label={`Language ${i + 1}`}
                placeholder="e.g. English"
                value={r.name}
                onChange={(e) => update(i, { name: e.target.value })}
              />
              <select
                className={cn(editInputClass, 'w-36 shrink-0 sm:w-40')}
                aria-label={`Proficiency ${i + 1}`}
                value={r.proficiency && LEVELS.includes(r.proficiency) ? r.proficiency : ''}
                onChange={(e) => update(i, { proficiency: e.target.value || undefined })}
              >
                <option value="">Proficiency</option>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
              <IconButton label={`Remove ${r.name.trim() || `language ${i + 1}`}`}
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9 shrink-0"
               
                onClick={() => setRows((prev) => prev.filter((_, j) => j !== i))}
              >
                <X className="h-4 w-4" />
              </IconButton>
            </div>
          ))}
          <Button type="button" variant="secondary" size="sm" onClick={() => setRows((prev) => [...prev, { name: '' }])}>
            <Plus className="mr-1 h-3.5 w-3.5" /> Add language
          </Button>
          <div className="flex justify-end gap-2 pt-1">
            <Button size="sm" variant="secondary" onClick={() => setEditing(false)} disabled={saving}>
              Cancel
            </Button>
            <Button size="sm" onClick={save} disabled={saving}>
              Save
            </Button>
          </div>
        </div>
      ) : (
        <LanguageTags items={items} empty={<p className="text-sm text-muted-foreground">Add the languages you speak.</p>} />
      )}
    </ProfileSection>
  )
}

export function OtherRoleLanguagesCard({ role, userId }: { role: 'professional' | 'recruiter'; userId: string | undefined }) {
  const { available, checked, items, save } = useOtherRoleLanguages(role, userId)
  if (!checked) {
    return (
      <ProfileSection title="Languages">
        <div className="h-[44px]" role="status" aria-label="Loading languages"><Skeleton className="h-4 w-40" /></div>
      </ProfileSection>
    )
  }
  if (!available) return null
  return (
    <LanguagesCard
      items={items}
      onSave={async (next) => {
        const ok = await save(next)
        if (ok) toast.success('Languages updated')
        else toast.error("Couldn't save your languages. Try again.")
        return ok
      }}
    />
  )
}
