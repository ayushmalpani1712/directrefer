import type { ReactNode } from 'react'
import { Link } from 'react-router'

const STEPS = [
  { title: 'Find a person at the company', text: 'See who is active and what they need from you.' },
  { title: 'Send one clear request', text: 'Job, resume and a short note.' },
  { title: 'Follow it to the end', text: 'You always know where your request stands.' },
]

function Brand({ className }: { className: string }) {
  return <Link to="/" className={`${className} items-center gap-2.5 text-lg font-semibold tracking-[-0.015em] text-v3-ink`}><img src="/logo-emblem.webp" alt="" width={512} height={385} className="h-[26px] w-auto" />DirectRefer</Link>
}

export function AuthFrame({ children, preview }: { children: ReactNode; preview?: ReactNode }) {
  return (
    <div className="v3 min-h-dvh">
      <main className="grid min-h-dvh lg:grid-cols-2">
        <section className="hidden flex-col justify-between border-r border-v3-line bg-v3-grey p-12 lg:flex xl:p-16">
          <Brand className="inline-flex self-start" />
          <div className="max-w-md">
            <p className="text-[40px] font-semibold leading-[1.06] tracking-[-0.036em] text-v3-ink">Ask someone who already works there.</p>
            <ol className="mt-10">
              {STEPS.map((s, i) => (
                <li key={s.title} className="grid grid-cols-[28px_minmax(0,1fr)] border-t border-v3-edge py-4">
                  <span className="num text-[15px] font-semibold text-v3-mute">{i + 1}</span>
                  <div><p className="t-strong">{s.title}</p><p className="t-sub mt-0.5">{s.text}</p></div>
                </li>
              ))}
            </ol>
          </div>
          <p className="t-sub">Free for everyone.</p>
        </section>
        <div className="flex items-center px-4 py-10 sm:px-8">
          <section className="mx-auto w-full max-w-[400px]">
            <Brand className="mb-8 inline-flex min-h-11 lg:hidden" />
            {children}
          </section>
        </div>
      </main>
      {preview}
    </div>
  )
}

export function BackToSignIn() {
  return <p className="mt-4"><Link to="/login" className="link link-tap">Back to sign in</Link></p>
}
