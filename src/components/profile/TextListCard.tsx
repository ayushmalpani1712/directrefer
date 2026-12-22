import { displayCase } from '@/lib/displayCase'
import { Button, IconButton } from '@/components/ds'
import { useState, type ReactNode } from 'react'
import { Pencil, Plus, X } from 'lucide-react'
import { ProfileSection, editInputClass } from '@/components/profile/ProfileShell'
import { cn } from '@/lib/utils'

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function TextListCard({
  title,
  noun,
  icon,
  items,
  onSave,
  placeholder,
  renderItems,
  emptyText,
  className,
}: {
  title: string
  noun: string
  icon?: ReactNode
  items: string[]
  onSave?: (next: string[]) => Promise<boolean> | boolean
  placeholder?: string
  renderItems?: (items: string[]) => ReactNode
  emptyText?: string
  className?: string
}) {
  const [editing, setEditing] = useState(false)
  const [rows, setRows] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  const start = () => {
    setRows(items.length ? [...items] : [''])
    setEditing(true)
  }

  const save = async () => {
    if (!onSave) return
    const next = rows.map((r) => r.replace(/\s+/g, ' ').trim()).filter(Boolean)
    setSaving(true)
    const ok = await onSave(next)
    setSaving(false)
    if (ok) setEditing(false)
  }

  const action =
    onSave && !editing ? (
      <Button variant="ghost" size="sm" className="h-8 text-primary" onClick={start} aria-label={`Edit ${title.toLowerCase()}`}>
        <Pencil className="h-3.5 w-3.5" />
      </Button>
    ) : null

  return (
    <ProfileSection title={title} icon={icon} action={action} empty={!onSave && items.length === 0} className={className}>
      {editing ? (
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                className={cn(editInputClass, 'min-w-0 flex-1')}
                aria-label={`${cap(noun)} ${i + 1}`}
                placeholder={placeholder}
                value={r}
                maxLength={160}
                onChange={(e) => setRows((prev) => prev.map((v, j) => (j === i ? e.target.value : v)))}
              />
              <IconButton label={`Remove ${r.trim() || `${noun} ${i + 1}`}`}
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
          <Button type="button" variant="secondary" size="sm" onClick={() => setRows((prev) => [...prev, ''])}>
            <Plus className="mr-1 h-3.5 w-3.5" /> Add {noun}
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
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{emptyText ?? `Add your ${title.toLowerCase()}.`}</p>
      ) : renderItems ? (
        renderItems(items)
      ) : (
        <ul className="space-y-3 text-sm">
          {items.map((a, i) => (
            <li key={`${a}-${i}`} className="break-words">{displayCase(a)}</li>
          ))}
        </ul>
      )}
    </ProfileSection>
  )
}
