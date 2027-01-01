import type { ReactNode } from 'react'
import { PublicFooter } from '@/components/public/PublicFooter'
import { PublicHeader } from '@/components/public/PublicHeader'
import { SkipToContent } from '@/components/SkipToContent'

export function PublicFrame({ children }: { children: ReactNode }) {
  return (
    <div className="ld">
      <SkipToContent />
      <PublicHeader />
      <main id="main-content">{children}</main>
      <PublicFooter />
    </div>
  )
}
