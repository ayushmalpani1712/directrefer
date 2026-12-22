import { Button, ChipCapToggle, useChipCap } from '@/components/ds'
import { useState } from 'react'
import { ProfilePanel } from '@/components/profile/ProfileShell'
import { cn } from '@/lib/utils'
import { X, Zap, CheckCircle2, Wrench } from 'lucide-react'

interface SkillsTabProps {
  skills: string[]
  onAdd: (skill: string) => void
  onRemove: (skill: string) => void
}

export function SkillsTab({ skills, onAdd, onRemove }: SkillsTabProps) {
  const [showInput, setShowInput] = useState(false)
  const skillCap = useChipCap(skills)
  const [skillName, setSkillName] = useState('')

  function handleAdd() {
    if (!skillName.trim()) return
    onAdd(skillName.trim())
    setSkillName('')
    setShowInput(false)
  }

  return (
    <ProfilePanel>
        <div className="flex items-center justify-between mb-3">
          <h3 className="flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground"><Wrench className="h-4 w-4 shrink-0 text-primary" aria-hidden />Skills</h3>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-primary"
            aria-label="Add skill"
            onClick={() => setShowInput(!showInput)}
          >
            <Zap className="h-3.5 w-3.5" />
          </Button>
        </div>

        {showInput && (
          <div className="mb-4 flex gap-2">
            <input
              className="flex-1 min-w-0 rounded-lg border border-border bg-background px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-primary"
              placeholder="Skill, or paste a list (React, SQL)"
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            />
            <Button size="sm" onClick={handleAdd}>Add</Button>
            <Button size="sm" variant="ghost" aria-label="Cancel adding a skill" onClick={() => { setShowInput(false); setSkillName('') }}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}

        {skills.length === 0 && !showInput && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
              <Zap className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="mt-3 text-sm text-muted-foreground">No skills added yet.</p>
            <Button variant="link" size="sm" className="mt-1 h-auto p-0 text-xs text-primary" onClick={() => setShowInput(true)}>
              Add skill
            </Button>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {skillCap.shown.map((sk) => (
            <div key={sk} className="group relative inline-flex">
              <span className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border transition-colors',
                sk.includes('verified') || sk.includes('Verified')
                  ? 'bg-success/10 text-success border-success/30'
                  : 'bg-muted text-muted-foreground border-border'
              )}>
                {sk.includes('verified') || sk.includes('Verified') ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : null}
                {sk}
                <button
                  type="button"
                  aria-label={`Remove ${sk}`}
                  className="tap-target relative ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full text-current/60 opacity-0 transition-opacity hover:bg-current/20 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
                  onClick={() => { onRemove(sk) }}
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </span>
            </div>
          ))}
          <ChipCapToggle hidden={skillCap.hidden} open={skillCap.open} onToggle={skillCap.toggle} />
        </div>
      </ProfilePanel>
  )
}
