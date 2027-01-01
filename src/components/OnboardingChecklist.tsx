import { useState } from 'react'
import { Link } from 'react-router'
import { ChevronRight, Circle, FileUp } from 'lucide-react'
import { Button } from '@/components/ds'
import { DashPanel, ROW, RowText } from '@/components/dashboard/parts'
import { SmartFill } from '@/components/SmartFill'
import { useOnboardingData } from '@/hooks/useOnboardingData'
import { onboardingFor, type OnboardingData } from '@/lib/onboarding'
import type { ProfileKind } from '@/data/constants'
import { ownsKind } from '@/lib/capabilities'

function hiddenKey(role: ProfileKind) {
  return `dr_onboarding_hidden_${role}`
}

export function OnboardingChecklist({ role, data, className }: { role: ProfileKind; data: OnboardingData; className?: string }) {
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(hiddenKey(role)) === '1'
    } catch {
      return false
    }
  })
  const [smartOpen, setSmartOpen] = useState(false)
  const real = useOnboardingData()
  const canImport = role !== 'recruiter' && ownsKind(real.realRole, real.role, role)
  const { items, pct, complete } = onboardingFor(role, data)
  if (hidden || complete || items.length === 0) return null
  const done = items.filter((i) => i.done).length

  const hide = () => {
    setHidden(true)
    try {
      localStorage.setItem(hiddenKey(role), '1')
    } catch {
      return
    }
  }

  return (
    <DashPanel
      title="Finish setting up"
      className={className}
      action={
        <span className="flex items-center gap-3 text-sm text-muted-foreground">
          {done} of {items.length} done
          <button type="button" onClick={hide} className="tap-target focus-ring rounded-sm font-medium text-v3-ink-2 hover:text-foreground">Hide</button>
        </span>
      }
    >
      <div
        className="mx-4 mb-4 h-1 overflow-hidden rounded-full bg-v3-raised sm:mx-5"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label="Setup progress"
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
      <ul>
        {items.filter((item) => !item.done).map((item) => (
          <li key={item.id}>
            <Link to={item.href} viewTransition className={ROW}>
              <Circle className="size-[18px] shrink-0 text-v3-field" strokeWidth={1.75} aria-hidden />
              <RowText title={item.label} text={item.hint} />
              <ChevronRight className="size-[18px] shrink-0 text-v3-field transition-transform duration-base group-hover:translate-x-0.5" strokeWidth={1.75} aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      {canImport && (
        <div className="border-t border-v3-line p-4 sm:px-5">
          <Button
            type="button"
            variant="secondary"
            block
            disabled={!real.loaded}
            onClick={() => {
              if (real.loaded) setSmartOpen(true)
            }}
          >
            <FileUp aria-hidden />
            Fill from resume or LinkedIn
          </Button>
          {real.loaded && <SmartFill open={smartOpen} onOpenChange={setSmartOpen} />}
        </div>
      )}
    </DashPanel>
  )
}
