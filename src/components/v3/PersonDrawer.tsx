import { type ReactNode, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Avatar } from './parts'
import { ResumeInline } from './ResumeInline'

export function PersonDrawer({ name, sub, summary, resume, menu, footer, onClose }: {
  name: string
  sub: string
  summary: ReactNode
  resume?: { url: string; name: string } | null
  menu?: ReactNode
  footer?: ReactNode
  onClose: () => void
}) {
  const [tab, setTab] = useState<'summary' | 'resume'>('summary')
  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <Dialog.Content aria-describedby={undefined} data-person-drawer className="v3 v3-sheet-in fixed inset-x-0 bottom-0 top-12 z-50 flex flex-col rounded-t-lg border-t border-v3-edge bg-v3-surface outline-none sm:left-auto sm:top-0 sm:w-[30rem] sm:rounded-none sm:border-l sm:border-t-0">
          <header className="flex items-center gap-3 border-b border-v3-line px-4 py-4 sm:px-6">
            <Avatar name={name} />
            <div className="min-w-0 flex-1">
              <Dialog.Title className="t-head truncate">{name}</Dialog.Title>
              <p className="t-meta truncate">{sub}</p>
            </div>
            {menu}
            <Dialog.Close className="btn-ghost btn-edge" aria-label="Close">Close</Dialog.Close>
          </header>
          {resume && (
            <div className="tabs px-4 sm:px-6" role="tablist" aria-label="Person">
              <button type="button" role="tab" className="tab" aria-selected={tab === 'summary'} onClick={() => setTab('summary')}>Summary</button>
              <button type="button" role="tab" className="tab" aria-selected={tab === 'resume'} onClick={() => setTab('resume')}>Resume</button>
            </div>
          )}
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 sm:px-6" role="tabpanel" aria-label={tab === 'resume' ? 'Resume' : 'Summary'}>
            {tab === 'resume' && resume ? <ResumeInline url={resume.url} fileName={resume.name} /> : summary}
          </div>
          {footer && <footer className="flex flex-wrap items-center gap-2 border-t border-v3-line px-4 py-3 sm:px-6">{footer}</footer>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function DrawerFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="t-meta">{label}</dt>
      <dd className="t-body mt-1 whitespace-pre-line break-words">{children}</dd>
    </div>
  )
}
