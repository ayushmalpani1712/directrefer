import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { DataTable, EmptyState, ErrorState, FilterBar, SkeletonRows, StatusBadge } from '@/components/ds'
import { REFERRAL_STEPS } from '@/lib/referralFlow'
import { filterAdminReferrals, toAdminReferral, type AdminReferral, type RawReferral } from '@/lib/adminReferrals'
import { isRealUser } from '@/lib/admin/realData'
import { Send } from 'lucide-react'

const STATUS_CHIPS = [
  ...REFERRAL_STEPS,
  { status: 'declined', label: 'Declined' },
  { status: 'withdrawn', label: 'Withdrawn' },
  { status: 'expired', label: 'Expired' },
] as const

export default function AdminReferrals() {
  const [referrals, setReferrals] = useState<AdminReferral[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      setFailed(false)
      const { data, error } = await supabase
        .from('referrals')
        .select('id, job_title, status, pipeline_stage, created_at, requester_id, professional_id, deleted_at')
        .order('created_at', { ascending: false })
        .limit(1000)
      if (cancelled) return
      if (error) { setFailed(true); setLoading(false); return }
      const rows = (data ?? []) as RawReferral[]
      const ids = [...new Set(rows.flatMap((r) => [r.requester_id, r.professional_id]).filter((x): x is string => !!x))]
      const names = new Map<string, string>()
      if (ids.length) {
        const { data: users } = await supabase.from('admin_users').select('id, full_name, role, email, is_demo, deleted_at').in('id', ids)
        for (const u of users ?? []) if (isRealUser(u)) names.set(u.id, u.full_name ?? 'Unknown')
      }
      if (cancelled) return
      const real = rows.filter((r) => !r.deleted_at && !!r.requester_id && !!r.professional_id && names.has(r.requester_id) && names.has(r.professional_id))
      setReferrals(real.map((r) => toAdminReferral(r, names)))
      setLoading(false)
    }
    void load()
    return () => { cancelled = true }
  }, [reload])

  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of referrals) m.set(r.status, (m.get(r.status) ?? 0) + 1)
    return m
  }, [referrals])
  const filtered = useMemo(() => filterAdminReferrals(referrals, statusFilter, search), [referrals, statusFilter, search])

  const chips = STATUS_CHIPS.map((c) => ({
    key: c.status,
    label: c.label,
    count: counts.get(c.status) ?? 0,
    active: statusFilter === c.status,
    onToggle: () => setStatusFilter(statusFilter === c.status ? 'all' : c.status),
  }))

  return (
    <div className="space-y-4">
      <FilterBar
        sticky={false}
        search={search}
        onSearch={setSearch}
        placeholder="Search by name or role"
        chips={chips}
        count={loading ? undefined : filtered.length}
        noun={['referral', 'referrals']}
        onClear={search || statusFilter !== 'all' ? () => { setSearch(''); setStatusFilter('all') } : undefined}
      />
      {loading ? (
        <SkeletonRows rows={6} />
      ) : failed ? (
        <ErrorState title="Couldn’t load referrals" onRetry={() => setReload((n) => n + 1)} />
      ) : (
        <DataTable
          rows={filtered}
          rowKey={(r) => r.id}
          caption="All referrals"
          empty={<EmptyState icon={Send} title={referrals.length ? 'No referrals match these filters' : 'No referrals yet'} compact />}
          columns={[
            { key: 'from', header: 'From', primary: true, cell: (r) => <span className="font-medium">{r.requester_name}</span> },
            { key: 'to', header: 'To', cell: (r) => r.professional_name },
            { key: 'role', header: 'Role', cell: (r) => <span className="text-muted-foreground">{r.job_title || '—'}</span> },
            { key: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.status} size="sm" /> },
            { key: 'date', header: 'Date', className: 'text-right tabular whitespace-nowrap', cell: (r) => new Date(r.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) },
          ]}
        />
      )}
    </div>
  )
}
