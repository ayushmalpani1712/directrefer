import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { type DeckAction, type DeckMove, type FindView, addMove, currentCard, dragAction, keyAction, seenCount, tiltFor, undoMove } from '@/lib/deck'
import { cn } from '@/lib/utils'

export function ViewToggle({ view, onChange, className }: { view: FindView; onChange: (view: FindView) => void; className?: string }) {
  return (
    <div className={cn('seg shrink-0', className)} role="group" aria-label="How to show people" data-view-toggle>
      <button type="button" aria-pressed={view === 'list'} onClick={() => onChange('list')}>List</button>
      <button type="button" aria-pressed={view === 'cards'} onClick={() => onChange('cards')}>Cards</button>
    </div>
  )
}

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function Deck<T extends { id: string }>({ items, nameOf, render, rightLabel, canShortlist, onShortlist, onUndo, onInspect, onList, paused = false }: {
  items: T[]
  nameOf: (item: T) => string
  render: (item: T) => ReactNode
  rightLabel: (item: T) => string
  canShortlist?: (item: T) => boolean
  onShortlist: (item: T) => void
  onUndo?: (item: T, action: DeckAction) => void
  onInspect: (item: T) => void
  onList: () => void
  paused?: boolean
}) {
  const [moves, setMoves] = useState<DeckMove[]>([])
  const [dx, setDx] = useState(0)
  const [said, setSaid] = useState('')
  const drag = useRef<{ x: number; width: number; id: number } | null>(null)
  const card = currentCard(items, moves)
  const done = seenCount(items, moves)

  const act = useCallback((action: DeckAction) => {
    if (!card) return
    if (action === 'shortlist') {
      if (canShortlist && !canShortlist(card)) return
      onShortlist(card)
    }
    setMoves((prev) => addMove(prev, card.id, action))
    setSaid(`${action === 'pass' ? 'Passed' : 'Shortlisted'} ${nameOf(card)}`)
    setDx(0)
  }, [card, canShortlist, onShortlist, nameOf])

  const undo = useCallback(() => {
    const back = undoMove(moves)
    if (!back.undone) return
    const item = items.find((i) => i.id === back.undone!.id)
    setMoves(back.moves)
    setDx(0)
    if (item) {
      onUndo?.(item, back.undone.action)
      setSaid(`Brought back ${nameOf(item)}`)
    }
  }, [moves, items, onUndo, nameOf])

  useEffect(() => {
    if (paused) return
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return
      const target = e.target as HTMLElement | null
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return
      if (document.querySelector('[role="dialog"], [role="menu"]')) return
      const key = keyAction(e.key)
      if (!key) return
      if (key === 'inspect' && target && /^(BUTTON|A)$/.test(target.tagName)) return
      if (key === 'undo') { undo(); return }
      if (!card) return
      e.preventDefault()
      if (key === 'inspect') onInspect(card)
      else act(key)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [paused, card, act, undo, onInspect])

  const release = () => {
    const action = dragAction(dx)
    drag.current = null
    if (action) act(action)
    else setDx(0)
  }

  if (!card) {
    return (
      <div className="empty mt-5" data-deck="done">
        <p className="t-head">{items.length === 0 ? 'Nobody matches that' : 'You have seen everyone here'}</p>
        <p className="t-sub mx-auto mt-1 max-w-sm">{items.length === 0 ? 'Try a different search or filter.' : 'People you shortlisted are saved under Shortlisted in your requests.'}</p>
        <div className="mt-6 flex flex-col items-center justify-center gap-2 sm:flex-row">
          {moves.length > 0 && <button type="button" className="btn-secondary" onClick={() => setMoves([])}>Start again</button>}
          <button type="button" className="btn-secondary" onClick={onList}>Show the list</button>
        </div>
      </div>
    )
  }

  const still = reducedMotion()
  const tilt = still ? 0 : tiltFor(dx, drag.current?.width ?? 0)
  const allowRight = !canShortlist || canShortlist(card)
  const leaning = dragAction(dx)

  return (
    <section className="mx-auto mt-6 w-full max-w-md" aria-label="People, one at a time" data-deck="open">
      <p className="t-meta mb-2 flex items-center justify-between">
        <span className="num" data-deck-count>{done + 1} of {items.length}</span>
        <button type="button" className="link link-tap disabled:opacity-40" onClick={undo} disabled={moves.length === 0} data-deck-undo>Undo</button>
      </p>
      <article
        key={card.id}
        data-deck-card={card.id}
        data-leaning={leaning ?? undefined}
        className={cn('v3-card-in touch-pan-y select-none rounded-2xl border bg-v3-canvas shadow-md', leaning === 'pass' ? 'border-v3-bad' : leaning === 'shortlist' ? 'border-v3-accent' : 'border-v3-line', !drag.current && 'transition-transform duration-150 ease-out')}
        style={{ transform: dx ? `translate3d(${still ? 0 : dx}px, 0, 0) rotate(${tilt}deg)` : undefined }}
        onPointerDown={(e) => {
          if (e.button !== 0 || (e.target as HTMLElement).closest('a, button, input, textarea, select')) return
          drag.current = { x: e.clientX, width: e.currentTarget.offsetWidth, id: e.pointerId }
          e.currentTarget.setPointerCapture?.(e.pointerId)
        }}
        onPointerMove={(e) => { if (drag.current && drag.current.id === e.pointerId) setDx(e.clientX - drag.current.x) }}
        onPointerUp={() => { if (drag.current) release() }}
        onPointerCancel={() => { drag.current = null; setDx(0) }}
      >
        {render(card)}
      </article>
      <div className="mt-3 grid grid-cols-[1fr_1fr_1.4fr] gap-2">
        <button type="button" className="btn-secondary border-v3-edge text-v3-bad" onClick={() => act('pass')} data-deck-pass>Pass</button>
        <button type="button" className="btn-secondary" onClick={() => onInspect(card)} data-deck-inspect>Inspect</button>
        <button type="button" className="btn-primary min-w-0" disabled={!allowRight} onClick={() => act('shortlist')} data-deck-shortlist><span className="truncate">{rightLabel(card)}</span></button>
      </div>
      <p className="t-meta mt-3 hidden text-center lg:block" aria-hidden="true">Left arrow to pass, Enter to inspect, right arrow to shortlist, Z to undo</p>
      <p className="sr-only" role="status" aria-live="polite">{said}</p>
    </section>
  )
}
