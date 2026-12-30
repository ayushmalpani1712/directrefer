import { useState } from 'react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ds'
import { useBlocks } from '@/hooks/useBlocks'
import { unblockUser } from '@/lib/blocks'

export function BlockedPeople({ userId }: { userId?: string }) {
  const blocks = useBlocks(userId)
  const [busy, setBusy] = useState('')
  const unblock = async (id: string, name: string) => {
    if (!userId || busy) return
    setBusy(id)
    const ok = await unblockUser(userId, id)
    setBusy('')
    if (ok) toast.success(`${name} is unblocked`)
    else toast.error('That did not save. Check your connection and try again.')
  }
  return (
    <Card data-blocked-people>
      <CardHeader><CardTitle className="text-base">Blocked people</CardTitle></CardHeader>
      <CardContent>
        {blocks.mine.length === 0
          ? <p className="text-sm text-muted-foreground">You have not blocked anyone. To block someone, open the three-dot menu next to their name.</p>
          : (
            <ul className="divide-y divide-border">
              {blocks.mine.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-4 py-3">
                  <span className="min-w-0 truncate text-sm">{p.name}</span>
                  <Button variant="secondary" size="sm" disabled={!!busy} onClick={() => unblock(p.id, p.name)}>{busy === p.id ? 'Saving…' : 'Unblock'}</Button>
                </li>
              ))}
            </ul>
          )}
      </CardContent>
    </Card>
  )
}
