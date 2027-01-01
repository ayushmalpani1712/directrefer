import type { ReactNode } from 'react'

export function SystemMessage({ title, children, actions, note }: { title: string; children: ReactNode; actions?: ReactNode; note?: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-xl flex-col justify-center py-16">
      <h1 className="text-balance text-[clamp(1.75rem,1.4rem+1.4vw,2.5rem)] font-semibold leading-[1.1] tracking-[-0.032em] text-v3-ink">{title}</h1>
      <p className="mt-3 max-w-[52ch] text-base leading-relaxed text-v3-mute">{children}</p>
      {actions && <div className="mt-7 flex flex-col gap-3 sm:flex-row">{actions}</div>}
      {note && <p className="mt-6 text-[15px] text-v3-mute">{note}</p>}
    </div>
  )
}
