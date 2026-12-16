import { useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { assist, type AssistAction } from '@/lib/writingAssist'

const OPTIONS: { action: AssistAction; label: string }[] = [
  { action: 'improve', label: 'Improve wording' },
  { action: 'grammar', label: 'Fix grammar' },
  { action: 'professional', label: 'Make professional' },
  { action: 'concise', label: 'Make concise' },
]

interface WritingAssistProps {
  value: string
  onApply: (next: string) => void
  maxLength?: number
}

export function WritingAssist({ value, onApply, maxLength }: WritingAssistProps) {
  const [open, setOpen] = useState(false)
  const [suggestion, setSuggestion] = useState<string | null>(null)
  const useButtonRef = useRef<HTMLButtonElement>(null)
  const disabled = value.trim().length < 3

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (!next) setSuggestion(null)
  }

  function choose(action: AssistAction) {
    setSuggestion(assist(value, action, { maxLength }))
    requestAnimationFrame(() => useButtonRef.current?.focus())
  }

  function use() {
    if (suggestion !== null) onApply(suggestion)
    handleOpenChange(false)
  }

  return (
    <Popover open={open && !disabled} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="sm" disabled={disabled} className="h-11 gap-1.5 px-3 text-primary md:h-8" aria-label="Improve writing">
          <Sparkles className="h-3.5 w-3.5" />
          Improve
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-2">
        {suggestion === null ? (
          <div role="group" aria-label="Writing suggestions" className="flex flex-col">
            {OPTIONS.map((o) => (
              <button
                key={o.action}
                type="button"
                onClick={() => choose(o.action)}
                className="flex h-11 w-full items-center rounded-md px-3 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none md:h-9"
              >
                {o.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-3 p-1">
            <p className="text-xs font-medium text-muted-foreground">Suggested text</p>
            <p className="max-h-40 overflow-y-auto whitespace-pre-wrap break-words rounded-md bg-muted/50 p-2 text-sm">{suggestion || value}</p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" className="h-11 md:h-8" onClick={() => handleOpenChange(false)}>Cancel</Button>
              <Button ref={useButtonRef} type="button" size="sm" className="h-11 md:h-8" onClick={use}>Use</Button>
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
