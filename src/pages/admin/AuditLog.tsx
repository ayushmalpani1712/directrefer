import { useCallback, useEffect, useMemo, useState } from 'react'
import { History, RefreshCw } from 'lucide-react'
import { Button, DataTable, EmptyState, ErrorState, FilterBar, SkeletonRows } from '@/components/ds'
import { fetchAuditLogs, type AuditLogEntry } from '@/lib/db'
import { cn } from '@/lib/utils'

type Kind = 'removal' | 'change' | 'review' | 'other'

function actionKind(action: string): Kind {
  if (/deleted|suspended|banned|rejected/.test(action)) return 'removal'
  if (/updated|created|reactivated|approved|toggled|setting/.test(action)) return 'change'
  if (/dismissed|reviewed|viewed/.test(action)) return 'review'
  return 'other'
}

const KIND_TONE: Record<Kind, string> = {
  removal: 'bg-error/10 text-error ring-error/25',
  change: 'bg-success/10 text-success ring-success/25',
  review: 'bg-warning/10 text-warning ring-warning/25',
  other: 'bg-primary/10 text-primary ring-primary/25',
}
const KIND_LABEL: Record<Kind, string> = { removal: 'Removals', change: 'Changes', review: 'Reviews', other: 'Other' }

function details(log: AuditLogEntry): string {
  if (!log.details) return '—'
  return Object.entries(log.details).map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`).join(' · ')
}

export default function AdminAuditLog() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState<Kind | 'all'>('all')

  const load = useCallback(async () => {
    setLoading(true)
    setFailed(false)
    try {
      setLogs(await fetchAuditLogs(200))
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return logs.filter((l) => {
      if (kind !== 'all' && actionKind(l.action) !== kind) return false
      if (!term) return true
      return [l.admin_name, l.action, l.target_name ?? '', details(l)].join(' ').toLowerCase().includes(term)
    })
  }, [logs, search, kind])

  const chips = (Object.keys(KIND_LABEL) as Kind[]).map((k) => ({
    key: k,
    label: KIND_LABEL[k],
    count: logs.filter((l) => actionKind(l.action) === k).length,
    active: kind === k,
    onToggle: () => setKind(kind === k ? 'all' : k),
  }))

  return (
    <div className="space-y-4">
      <FilterBar
        sticky={false}
        search={search}
        onSearch={setSearch}
        placeholder="Search admin, action or target"
        chips={chips}
        count={loading ? undefined : filtered.length}
        noun={['entry', 'entries']}
        onClear={search || kind !== 'all' ? () => { setSearch(''); setKind('all') } : undefined}
        trailing={
          <Button variant="ghost" size="sm" onClick={() => void load()} loading={loading}>
            <RefreshCw className="mr-1 h-3.5 w-3.5" aria-hidden /> Refresh
          </Button>
        }
      />
      {loading && logs.length === 0 ? (
        <SkeletonRows rows={6} />
      ) : failed ? (
        <ErrorState title="Couldn’t load the audit log" onRetry={() => void load()} />
      ) : (
        <DataTable
          rows={filtered}
          rowKey={(l) => l.id}
          caption="Admin actions, newest first"
          empty={<EmptyState icon={History} title={logs.length ? 'No entries match these filters' : 'No admin actions yet'} compact />}
          columns={[
            { key: 'admin', header: 'Admin', primary: true, cell: (l) => <span className="font-medium">{l.admin_name}</span> },
            { key: 'action', header: 'Action', cell: (l) => <span className={cn('inline-flex rounded-full px-2 py-0.5 text-2xs font-medium ring-1 ring-inset', KIND_TONE[actionKind(l.action)])}>{l.action.replace(/_/g, ' ')}</span> },
            { key: 'target', header: 'Target', cell: (l) => <span className="text-muted-foreground">{l.target_name || '—'}</span> },
            { key: 'details', header: 'Details', hideOnMobile: true, className: 'max-w-xs', cell: (l) => <span className="line-clamp-2 text-xs text-muted-foreground">{details(l)}</span> },
            { key: 'time', header: 'Time', className: 'whitespace-nowrap tabular text-xs text-muted-foreground', cell: (l) => new Date(l.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) },
          ]}
        />
      )}
    </div>
  )
}
