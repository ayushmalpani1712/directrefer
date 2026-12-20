import { useState } from 'react'
import { Globe } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Modal } from '@/components/ds'
import { importChoices, requestCompanyImport, type CompanyFound, type ImportChoice, type ImportKey } from '@/lib/companyImport'

interface Props {
  current: Record<ImportKey, string>
  onApply: (values: Partial<Record<ImportKey, string>>) => void
}

export function CompanyImport({ current, onApply }: Props) {
  const [busy, setBusy] = useState(false)
  const [found, setFound] = useState<CompanyFound | null>(null)
  const [choices, setChoices] = useState<ImportChoice[]>([])

  const run = async () => {
    if (busy) return
    if (!current.website.trim()) {
      toast.error('Type the company website first.')
      return
    }
    setBusy(true)
    const result = await requestCompanyImport(current.website, current.name)
    setBusy(false)
    if (!result.ok) {
      toast.error(result.message)
      return
    }
    const next = importChoices(result.data, current)
    if (next.length === 0) {
      toast('Nothing new found. Your details already match.')
      return
    }
    setChoices(next)
    setFound(result.data)
  }

  const toggle = (key: ImportKey) => setChoices((list) => list.map((c) => (c.key === key ? { ...c, checked: !c.checked } : c)))
  const picked = choices.filter((c) => c.checked)

  const apply = () => {
    onApply(Object.fromEntries(picked.map((c) => [c.key, c.value])))
    setFound(null)
    toast.success('Added to the form. Check it, then press Save.')
  }

  return (
    <>
      <Button type="button" variant="secondary" size="sm" loading={busy} onClick={() => void run()}>
        <Globe className="mr-1.5 h-3.5 w-3.5" aria-hidden /> Fill from website
      </Button>
      <Modal
        open={found !== null}
        onOpenChange={(open) => { if (!open) setFound(null) }}
        title="Check what we found"
        description={found ? `From ${found.read_website ? found.website : 'our saved company list'}${found.read_website && found.from_saved ? ' and our saved company list' : ''}. Nothing is saved until you press Save on the form.` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFound(null)}>Cancel</Button>
            <Button disabled={picked.length === 0} onClick={apply}>Use {picked.length} {picked.length === 1 ? 'detail' : 'details'}</Button>
          </>
        }
      >
        <ul className="divide-y divide-[hsl(var(--surface-border))]">
          {choices.map((c) => (
            <li key={c.key} className="py-3 first:pt-0 last:pb-0">
              <label className="flex cursor-pointer items-start gap-3">
                <input type="checkbox" checked={c.checked} onChange={() => toggle(c.key)} className="mt-1 size-4 shrink-0 accent-[hsl(var(--primary-fill))]" />
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium text-muted-foreground">{c.label}</span>
                  <span className="mt-0.5 block break-words text-sm leading-relaxed">{c.value}</span>
                  {c.current && <span className="mt-1 block break-words text-[13px] text-muted-foreground">Replaces: {c.current}</span>}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  )
}
