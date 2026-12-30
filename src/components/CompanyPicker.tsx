import { useEffect, useId, useRef, useState } from 'react'
import { CompanyLogo } from '@/components/CompanyLogo'
import { fieldControlClass } from '@/components/ds/Field'
import { domainFromInput, logoUrlForDomain, suggestCompanies, type CompanySuggestion } from '@/lib/companyLookup'
import { cn } from '@/lib/utils'

export interface CompanyValue {
  name: string
  domain: string | null
}

interface Props {
  value: CompanyValue
  onChange: (next: CompanyValue) => void
  id?: string
  placeholder?: string
  emailDomain?: string | null
  inputClassName?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean
}

const inputBase = cn(fieldControlClass, 'h-11 sm:h-10')

export function CompanyPicker({ value, onChange, id, placeholder = 'Start typing your company', emailDomain, inputClassName, ...aria }: Props) {
  const listId = useId()
  const siteId = useId()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<CompanySuggestion[]>([])
  const [searching, setSearching] = useState(false)
  const [active, setActive] = useState(-1)
  const [manual, setManual] = useState(false)
  const [site, setSite] = useState('')
  const typed = useRef(false)
  const box = useRef<HTMLDivElement>(null)
  const name = value.name
  const term = name.trim()

  useEffect(() => {
    if (!typed.current || term.length < 2) { setItems([]); setSearching(false); return }
    const controller = new AbortController()
    setSearching(true)
    const timer = window.setTimeout(async () => {
      const found = await suggestCompanies(term, controller.signal)
      if (controller.signal.aborted) return
      setItems(found)
      setSearching(false)
      setActive(-1)
    }, 250)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [term])

  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  const pick = (c: CompanySuggestion) => {
    typed.current = false
    setManual(false)
    setSite('')
    setOpen(false)
    onChange({ name: c.name, domain: c.domain })
  }
  const notListed = () => {
    typed.current = false
    setOpen(false)
    setManual(true)
    const guess = emailDomain ?? ''
    setSite(guess)
    onChange({ name: term, domain: guess || null })
  }
  const rows = items.length + (term.length >= 2 ? 1 : 0)
  const choose = (i: number) => (i < items.length ? pick(items[i]) : notListed())
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') { setOpen(false); return }
    if (!open || rows === 0) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (a + 1) % rows) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a <= 0 ? rows - 1 : a - 1)) }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); choose(active) }
  }
  const showList = open && term.length >= 2
  const siteDomain = domainFromInput(site)
  const siteBad = manual && site.trim() !== '' && !siteDomain

  return (
    <div ref={box} className="relative" data-company-picker>
      <input
        id={id}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        maxLength={120}
        placeholder={placeholder}
        className={inputClassName ?? inputBase}
        value={name}
        onChange={(e) => { typed.current = true; setOpen(true); setManual(false); onChange({ name: e.target.value, domain: null }) }}
        onFocus={() => { if (typed.current) setOpen(true) }}
        onKeyDown={onKey}
        {...aria}
      />
      {showList && (
        <ul id={listId} role="listbox" aria-label="Companies" className="absolute inset-x-0 top-full z-50 mt-1 max-h-72 overflow-y-auto rounded-md border border-v3-edge bg-v3-surface py-1">
          {items.map((c, i) => (
            <li key={c.domain} id={`${listId}-${i}`} role="option" aria-selected={active === i} onPointerDown={(e) => e.preventDefault()} onClick={() => pick(c)} onMouseEnter={() => setActive(i)} className={cn('flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 text-sm', active === i && 'bg-v3-raised')}>
              <CompanyLogo name={c.name} logoUrl={logoUrlForDomain(c.domain)} className="size-5" />
              <span className="min-w-0 flex-1 truncate text-foreground">{c.name}</span>
              <span className="shrink-0 truncate text-xs text-v3-mute">{c.domain}</span>
            </li>
          ))}
          {searching && items.length === 0 && <li className="px-3 py-2 text-xs text-v3-mute" aria-live="polite">Searching…</li>}
          <li id={`${listId}-${items.length}`} role="option" aria-selected={active === items.length} onPointerDown={(e) => e.preventDefault()} onClick={notListed} onMouseEnter={() => setActive(items.length)} className={cn('flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 text-sm', items.length > 0 && 'border-t border-v3-line', active === items.length && 'bg-v3-raised')}>
            <span className="min-w-0 flex-1 truncate text-foreground">Use “{term}”</span>
            <span className="shrink-0 text-xs text-v3-mute">Not in the list</span>
          </li>
        </ul>
      )}
      {manual && (
        <div className="mt-3">
          <label htmlFor={siteId} className="block text-xs text-muted-foreground">Company website (optional)</label>
          <input
            id={siteId}
            type="text"
            inputMode="url"
            autoComplete="off"
            maxLength={200}
            placeholder="yourcompany.com"
            className={cn(inputClassName ?? inputBase, 'mt-1.5')}
            value={site}
            aria-invalid={siteBad || undefined}
            onChange={(e) => { setSite(e.target.value); onChange({ name, domain: domainFromInput(e.target.value) }) }}
          />
          <p className={cn('mt-1 text-xs', siteBad ? 'font-medium text-error' : 'text-muted-foreground')}>
            {siteBad ? 'Type the website like yourcompany.com' : emailDomain && siteDomain === emailDomain ? 'Taken from your work email. We use it only to show your company logo.' : 'We use it only to show your company logo.'}
          </p>
        </div>
      )}
      {term && (value.domain || manual) && (
        <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground" data-company-preview>
          <CompanyLogo key={value.domain ?? 'none'} name={term} logoUrl={logoUrlForDomain(value.domain)} className="size-5" />
          <span className="min-w-0 truncate"><span className="text-foreground">{term}</span>{value.domain ? ` · ${value.domain}` : ''}</span>
        </p>
      )}
    </div>
  )
}
