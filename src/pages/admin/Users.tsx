import { useBusy } from '@/hooks/useBusy'
import { useState, useEffect, useCallback, useMemo } from 'react'
import { Button, FilterBar, SegmentedTabs, IconButton } from '@/components/ds'
import { Link, useSearchParams } from 'react-router'
import {
  Ban, CheckCircle2, Trash2, Download, RefreshCw, Pencil, LogOut,
  Users, Eye, Loader2, BadgeCheck, UserSquare,
} from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { GAvatar } from '@/components/ui-kit'
import { RECRUITER_VISIBLE } from '@/data/constants'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import {
  fetchAllUsersFull, banUser, unbanUser, deleteUser, updateUserRole, adminUpdateUser, type AdminUserChanges,
  fetchUserDetail, logAdminAction, toggleShowOnFind, adminToggleProfessionalField, adminToggleJobSeekerField,
  type AdminUserFull, type AdminUserDetail,
} from '@/lib/db'
import { exportUsersCSV } from '@/lib/export'
import { invalidateUserSession } from '@/lib/sessionInvalidation'

const ROLE_NAME: Record<string, string> = { student: 'Job seeker', professional: 'Professional', recruiter: 'Recruiter', admin: 'Admin' }

type RoleTab = 'all' | 'job-seekers' | 'professionals' | 'recruiters'

const ROLE_TABS: { key: RoleTab; label: string; icon: typeof Users; role: string | null }[] = [
  { key: 'all', label: 'All users', icon: Users, role: null },
  { key: 'job-seekers', label: 'Job seekers', icon: Users, role: 'student' },
  { key: 'professionals', label: 'Professionals', icon: Eye, role: 'professional' },
  ...(RECRUITER_VISIBLE ? [{ key: 'recruiters' as RoleTab, label: 'Recruiters', icon: UserSquare, role: 'recruiter' }] : []),
]

export default function AdminUsers() {
  const working = useBusy()
  const [allUsers, setAllUsers] = useState<AdminUserFull[]>([])
  const [usersLoading, setUsersLoading] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [params] = useSearchParams()
  const [userSearch, setUserSearch] = useState(() => params.get('q') ?? '')
  const [userRoleFilter, setUserRoleFilter] = useState<RoleTab>('all')
  const [userStatusFilter, setUserStatusFilter] = useState('all')
  const [editingUserId, setEditingUserId] = useState<string | null>(null)
  const [editUserRole, setEditUserRole] = useState('')
  const [deleteUserId, setDeleteUserId] = useState<string | null>(null)
  const [suspendUserId, setSuspendUserId] = useState<string | null>(null)
  const [masterEditorUser, setMasterEditorUser] = useState<AdminUserDetail | null>(null)
  const [masterEditorLoading, setMasterEditorLoading] = useState(false)
  const [masterEditName, setMasterEditName] = useState('')
  const [masterEditRole, setMasterEditRole] = useState('')
  const [masterEditBio, setMasterEditBio] = useState('')
  const [masterEditCity, setMasterEditCity] = useState('')
  const [masterEditLinkedin, setMasterEditLinkedin] = useState('')
  const [masterEditVerified, setMasterEditVerified] = useState(false)
  const [masterEditStatus, setMasterEditStatus] = useState('active')
  const [masterSaving, setMasterSaving] = useState(false)
  const [suspendedIds, setSuspendedIds] = useState<Set<string>>(new Set())
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)
  const [bulkSuspendOpen, setBulkSuspendOpen] = useState(false)

  const loadUsers = useCallback(async () => {
    setUsersLoading(true)
    try {
      const users = await fetchAllUsersFull()
      setAllUsers(users)
      setSuspendedIds(new Set(users.filter((u) => u.status === 'suspended').map((u) => u.id)))
    } catch {
      toast.error('Failed to load users')
    } finally {
      setUsersLoading(false)
    }
  }, [])

  useEffect(() => { loadUsers() }, [loadUsers])

  const filteredUsers = useMemo(() => {
    const activeTab = ROLE_TABS.find((t) => t.key === userRoleFilter)
    let result = activeTab?.role ? allUsers.filter((u) => u.role === activeTab.role) : allUsers
    if (userSearch) {
      const q = userSearch.toLowerCase()
      result = result.filter((u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
    }
    if (userStatusFilter !== 'all') {
      result = result.filter((u) => u.status === userStatusFilter)
    }
    return result
  }, [allUsers, userSearch, userRoleFilter, userStatusFilter])

  const handleSuspendAccount = async (id: string) => {
    try {
      if (suspendedIds.has(id)) {
        const ok = await unbanUser(id)
        if (!ok) { toast.error('Failed to reactivate account'); return }
        setSuspendedIds((prev) => { const n = new Set(prev); n.delete(id); return n })
        setAllUsers((prev) => prev.map((u) => u.id === id ? { ...u, status: 'active', banned: false } : u))
        toast.success('Account reactivated')
        logAdminAction('reactivated_user', id)
      } else {
        const ok = await banUser(id)
        if (!ok) { toast.error('Failed to suspend account'); return }
        setSuspendedIds((prev) => new Set(prev).add(id))
        setAllUsers((prev) => prev.map((u) => u.id === id ? { ...u, status: 'suspended', banned: true } : u))
        toast.success('Account suspended')
        logAdminAction('suspended_user', id)
      }
    } catch {
      toast.error('Operation failed')
    }
  }

  const handleDeleteUser = async () => {
    if (!deleteUserId) return
    try {
      const ok = await deleteUser(deleteUserId)
      if (ok) {
        setAllUsers((prev) => prev.filter((u) => u.id !== deleteUserId))
        setSelectedIds((prev) => { const n = new Set(prev); n.delete(deleteUserId); return n })
        toast.success('User deleted')
        logAdminAction('deleted_user', deleteUserId)
      } else {
        toast.error('Failed to delete user')
      }
    } catch {
      toast.error('Failed to delete user')
    }
    setDeleteUserId(null)
  }

  const saveEditUser = async () => {
    if (!editingUserId) return
    try {
      const ok = await updateUserRole(editingUserId, editUserRole)
      if (!ok) { toast.error('Failed to update role'); setEditingUserId(null); return }
      setAllUsers((prev) => prev.map((u) => u.id === editingUserId ? { ...u, role: editUserRole } : u))
      toast.success('User role updated')
      logAdminAction('updated_user_role', editingUserId, { role: editUserRole })
    } catch {
      toast.error('Failed to update role')
    }
    setEditingUserId(null)
  }

  const handleSignOutSessions = async (userId: string) => {
    try {
      const res = await invalidateUserSession(userId, 'admin sign-out')
      if (res.success) {
        toast.success('User will be signed out on their next app load')
        void logAdminAction('invalidated_user_session', userId, {})
      } else {
        toast.error(res.error ?? 'Failed to sign out user')
      }
    } catch {
      toast.error('Failed to sign out user')
    }
  }

  const openMasterEditor = async (userId: string) => {
    setMasterEditorLoading(true)
    setMasterEditorUser(null)
    try {
      const detail = await fetchUserDetail(userId)
      if (detail) {
        setMasterEditorUser(detail)
        setMasterEditName(detail.full_name)
        setMasterEditRole(detail.role)
        setMasterEditBio(detail.bio || '')
        setMasterEditCity(detail.city || '')
        setMasterEditLinkedin(detail.linkedin || '')
        setMasterEditVerified(detail.verified)
        setMasterEditStatus(detail.status)
      }
    } catch {
      toast.error('Failed to load user details')
    }
    setMasterEditorLoading(false)
  }

  const saveMasterEditor = async () => {
    if (!masterEditorUser) return
    setMasterSaving(true)
    try {
      const before = masterEditorUser
      const changes: AdminUserChanges = {}
      if (masterEditName.trim() && masterEditName.trim() !== before.full_name) changes.full_name = masterEditName.trim()
      if (masterEditCity.trim() !== (before.city || '')) changes.city = masterEditCity.trim() || null
      if (masterEditLinkedin.trim() !== (before.linkedin || '')) changes.linkedin = masterEditLinkedin.trim() || null
      if (masterEditVerified !== before.verified) changes.verified = masterEditVerified
      if (masterEditStatus !== before.status) changes.status = masterEditStatus
      const roleChanged = masterEditRole !== before.role
      const fieldsOk = Object.keys(changes).length === 0 || await adminUpdateUser(before.id, changes)
      const roleOk = !roleChanged || await updateUserRole(before.id, masterEditRole as 'student' | 'professional' | 'recruiter' | 'admin')
      const ok = fieldsOk && roleOk
      if (ok) {
        toast.success('User profile updated')
        logAdminAction('updated_user_profile', before.id, { fields: [...Object.keys(changes), ...(roleChanged ? ['role'] : [])].join(',') || 'none' })
        const users = await fetchAllUsersFull()
        setAllUsers(users)
        setSuspendedIds(new Set(users.filter((u) => u.status === 'suspended').map((u) => u.id)))
      } else {
        toast.error('Failed to update user')
      }
    } catch {
      toast.error('Failed to update user')
    }
    setMasterSaving(false)
    setMasterEditorUser(null)
  }

  const handleToggleShowOnFind = async (userId: string, currentValue: boolean) => {
    const ok = await toggleShowOnFind(userId, !currentValue)
    if (ok) {
      setAllUsers((prev) => prev.map((u) => u.id === userId ? { ...u, show_on_find: !currentValue } : u))
      toast.success(currentValue ? 'Hidden from Find Professionals' : 'Shown on Find Professionals')
      logAdminAction('toggled_show_on_find', userId, { show_on_find: !currentValue })
    } else {
      toast.error('Failed to update visibility')
    }
  }

  const handleToggleOpenForReferrals = async (userId: string, currentValue: boolean) => {
    const ok = await adminToggleProfessionalField(userId, 'open_for_referrals', !currentValue)
    if (ok) {
      setAllUsers((prev) => prev.map((u) => u.id === userId ? { ...u, open_for_referrals: !currentValue } : u))
      toast.success(currentValue ? 'Closed for referrals' : 'Opened for referrals')
      logAdminAction('toggled_open_for_referrals', userId, { open_for_referrals: !currentValue })
    } else {
      toast.error('Failed to update referral toggle')
    }
  }

  const handleToggleJobSeekerOpenToWork = async (userId: string, currentValue: boolean) => {
    const ok = await adminToggleJobSeekerField(userId, 'is_open_to_work', !currentValue)
    if (ok) {
      setAllUsers((prev) => prev.map((u) => u.id === userId ? { ...u, job_seeker_open_to_work: !currentValue } : u))
      toast.success(currentValue ? 'Hidden from recruiters' : 'Visible to recruiters')
      logAdminAction('toggled_job_seeker_open_to_work', userId, { is_open_to_work: !currentValue })
    } else {
      toast.error('Failed to update open-to-work toggle')
    }
  }

  const handleBatchSuspend = async () => {
    const ids = Array.from(selectedIds)
    let count = 0
    for (const id of ids) {
      if (suspendedIds.has(id)) continue
      const ok = await banUser(id)
      if (ok) {
        count++
        setSuspendedIds((prev) => new Set(prev).add(id))
        setAllUsers((prev) => prev.map((u) => u.id === id ? { ...u, status: 'suspended', banned: true } : u))
      }
    }
    if (count > 0) {
      toast.success(`${count} account${count > 1 ? 's' : ''} suspended`)
      logAdminAction('batch_suspended_users', undefined, { count })
    }
    setSelectedIds(new Set())
    setBulkSuspendOpen(false)
  }

  const handleBatchDelete = async () => {
    const ids = Array.from(selectedIds)
    let count = 0
    for (const id of ids) {
      const ok = await deleteUser(id)
      if (ok) count++
    }
    if (count > 0) {
      setAllUsers((prev) => prev.filter((u) => !selectedIds.has(u.id)))
      toast.success(`${count} user${count > 1 ? 's' : ''} deleted`)
      logAdminAction('batch_deleted_users', undefined, { count })
    }
    setSelectedIds(new Set())
    setBulkDeleteOpen(false)
  }

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredUsers.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(filteredUsers.map((u) => u.id)))
    }
  }

  const toggleSelectUser = (id: string) => {
    setSelectedIds((prev) => {
      const n = new Set(prev)
      if (n.has(id)) n.delete(id); else n.add(id)
      return n
    })
  }

  const roleLabel = userRoleFilter === 'all' ? 'users' : ROLE_TABS.find((t) => t.key === userRoleFilter)?.label.toLowerCase() ?? 'users'

  return (
    <div className="space-y-6">
      <SegmentedTabs
        label="Filter users by role"
        stretch
        tabs={ROLE_TABS.map(({ key, label, icon, role }) => ({ key, label, icon, count: allUsers.filter((u) => !role || u.role === role).length }))}
        value={userRoleFilter}
        onChange={(key) => { setUserRoleFilter(key); setSelectedIds(new Set()) }}
      />

      <FilterBar
        sticky={false}
        search={userSearch}
        onSearch={setUserSearch}
        placeholder="Search by name or email"
        count={filteredUsers.length}
        noun={['user', 'users']}
        chips={(['active', 'suspended'] as const).map((st) => ({
          key: st,
          label: st === 'active' ? 'Active' : 'Suspended',
          active: userStatusFilter === st,
          onToggle: () => setUserStatusFilter(userStatusFilter === st ? 'all' : st),
        }))}
        onClear={userSearch || userStatusFilter !== 'all' ? () => { setUserSearch(''); setUserStatusFilter('all') } : undefined}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="sm" loading={working.busyKey === 'refresh'} onClick={() => working.run(loadUsers, 'refresh')}>
          <RefreshCw className="mr-1 h-3.5 w-3.5" />Refresh
        </Button>
        {allUsers.length > 0 && (
          <Button variant="secondary" size="sm" onClick={() => {
            exportUsersCSV(allUsers.map((u) => ({ name: u.name, email: u.email, role: u.role, lastActive: u.lastActive || 'Never', daysInactive: u.daysInactive })))
            toast.success('Users exported')
          }}>
            <Download className="mr-1 h-3.5 w-3.5" />Export
          </Button>
        )}
        {selectedIds.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <span className="text-sm text-muted-foreground">{selectedIds.size} selected</span>
            <Button variant="danger" size="sm" onClick={() => setBulkSuspendOpen(true)}>
              <Ban className="mr-1 h-3.5 w-3.5" />Suspend {selectedIds.size}
            </Button>
            <Button variant="danger" size="sm" onClick={() => setBulkDeleteOpen(true)}>
              <Trash2 className="mr-1 h-3.5 w-3.5" />Delete {selectedIds.size}
            </Button>
          </div>
        )}
      </div>

      {filteredUsers.length === 0 ? (
        <div className="rounded-[24px] border border-[hsl(var(--surface-border))] bg-card p-8 text-center text-sm text-muted-foreground" role="status">
          {usersLoading ? 'Loading users' : 'No users match these filters.'}
        </div>
      ) : (
        <div className="overflow-hidden rounded-[24px] border border-[hsl(var(--surface-border))] bg-card">
          <label className="flex items-center gap-3 border-b border-[hsl(var(--surface-border))] px-4 py-3 text-xs font-medium text-muted-foreground sm:px-5">
            <input
              type="checkbox"
              checked={selectedIds.size === filteredUsers.length && filteredUsers.length > 0}
              onChange={toggleSelectAll}
              className="h-4 w-4 rounded border-border accent-[hsl(var(--primary))]"
            />
            Select all {filteredUsers.length} {roleLabel}
          </label>
          <ul className="divide-y divide-[hsl(var(--surface-border))]">
            {filteredUsers.map((u) => {
              const profileHref = u.role === 'professional' ? `/professionals/${u.id}` : u.role === 'student' ? `/job-seekers/${u.id}` : u.role === 'recruiter' ? `/company/${u.id}` : null
              return (
                <li key={u.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5 sm:px-5">
                  <div className="flex min-w-0 flex-1 basis-64 items-center gap-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(u.id)}
                      onChange={() => toggleSelectUser(u.id)}
                      aria-label={`Select ${u.name}`}
                      className="h-4 w-4 shrink-0 rounded border-border accent-[hsl(var(--primary))]"
                    />
                    <GAvatar name={u.name} userId={u.id} className="h-10 w-10 shrink-0 text-xs" />
                    <div className="min-w-0">
                      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="truncate text-sm font-semibold">{u.name}</span>
                        <span className="rounded-full border border-[hsl(var(--surface-border))] px-2 py-px text-[11px] font-medium text-muted-foreground">{ROLE_NAME[u.role] ?? u.role}</span>
                        {u.status === 'suspended' && <span className="rounded-full border border-destructive/30 px-2 py-px text-[11px] font-medium text-destructive">Suspended</span>}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {u.email}
                        {u.company_name && <> · {u.company_name}</>}
                        {u.job_title && <> · {u.job_title}</>}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
                    {u.role === 'professional' && (
                      <>
                        <label className="inline-flex items-center gap-2">
                          <Switch checked={u.open_for_referrals ?? true} onCheckedChange={() => handleToggleOpenForReferrals(u.id, u.open_for_referrals ?? true)} aria-label="Open to referrals" />
                          Takes referrals
                        </label>
                        <label className="inline-flex items-center gap-2">
                          <Switch checked={u.show_on_find ?? true} onCheckedChange={() => handleToggleShowOnFind(u.id, u.show_on_find ?? true)} aria-label="Show on Find Professionals" />
                          Listed in search
                        </label>
                      </>
                    )}
                    {u.role === 'student' && (
                      <label className="inline-flex items-center gap-2">
                        <Switch checked={u.job_seeker_open_to_work ?? false} onCheckedChange={() => handleToggleJobSeekerOpenToWork(u.id, u.job_seeker_open_to_work ?? false)} aria-label="Open to work" />
                        Open to work
                      </label>
                    )}
                    <span className="tabular-nums">Joined {u.created_at ? new Date(u.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'unknown'}</span>
                  </div>

                  <div className="ml-auto flex shrink-0 items-center gap-0.5">
                    {editingUserId === u.id ? (
                      <>
                        <select value={editUserRole} onChange={(e) => setEditUserRole(e.target.value)} aria-label="Role" className="h-8 rounded-full border border-border bg-background px-2 text-xs">
                          <option value="student">Job seeker</option>
                          <option value="professional">Professional</option>
                          {RECRUITER_VISIBLE && <option value="recruiter">Recruiter</option>}
                          <option value="admin">Admin</option>
                        </select>
                        <Button variant="ghost" size="sm" loading={working.busyKey === 'inline'} onClick={() => working.run(saveEditUser, 'inline')}>Save</Button>
                        <Button variant="ghost" size="sm" onClick={() => setEditingUserId(null)}>Cancel</Button>
                      </>
                    ) : (
                      <>
                        {profileHref && (
                          <Link to={profileHref} aria-label={`Open ${u.name}'s profile`} title="Open profile" className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
                            <Eye className="h-3.5 w-3.5" />
                          </Link>
                        )}
                        <IconButton label={`Edit ${u.name}`} variant="ghost" size="icon" onClick={() => openMasterEditor(u.id)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </IconButton>
                        <IconButton label={u.status === 'suspended' ? `Reactivate ${u.name}` : `Suspend ${u.name}`} variant="ghost" size="icon" className={u.status === 'suspended' ? 'text-success' : 'text-destructive'} disabled={working.busy} onClick={() => (u.status === 'suspended' ? working.run(() => handleSuspendAccount(u.id), u.id) : setSuspendUserId(u.id))}>
                          {u.status === 'suspended' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
                        </IconButton>
                        <IconButton label={`Sign out ${u.name} everywhere`} variant="ghost" size="icon" disabled={working.busy} onClick={() => working.run(() => handleSignOutSessions(u.id), u.id)}>
                          <LogOut className="h-3.5 w-3.5" />
                        </IconButton>
                        <IconButton label={`Delete ${u.name}`} variant="ghost" size="icon" className="text-destructive" onClick={() => setDeleteUserId(u.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </IconButton>
                      </>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      <ConfirmDialog
        open={suspendUserId !== null}
        onOpenChange={(o) => { if (!o) setSuspendUserId(null) }}
        title="Suspend this account?"
        description="The account will be marked as suspended until you reactivate it."
        confirmLabel="Suspend"
        onConfirm={() => { const id = suspendUserId; setSuspendUserId(null); if (id) void working.run(() => handleSuspendAccount(id), id) }}
      />

      <ConfirmDialog
        open={deleteUserId !== null}
        onOpenChange={(o) => { if (!o) setDeleteUserId(null) }}
        title="Delete user account"
        description="This will permanently remove this user account. This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={handleDeleteUser}
      />

      <ConfirmDialog
        open={bulkDeleteOpen}
        onOpenChange={setBulkDeleteOpen}
        title="Delete selected users"
        description={`This will permanently delete ${selectedIds.size} selected user(s). This action cannot be undone.`}
        confirmLabel={`Delete ${selectedIds.size} user(s)`}
        onConfirm={handleBatchDelete}
      />

      <ConfirmDialog
        open={bulkSuspendOpen}
        onOpenChange={setBulkSuspendOpen}
        title="Suspend selected users"
        description={`This will suspend ${selectedIds.size} selected user(s). They will be locked out of the platform.`}
        confirmLabel={`Suspend ${selectedIds.size} user(s)`}
        onConfirm={handleBatchSuspend}
      />

      <ConfirmDialog
        open={masterEditorUser !== null}
        onOpenChange={(o) => { if (!o) setMasterEditorUser(null) }}
        title="Edit user"
        description={masterEditorLoading ? 'Loading user data...' : `Editing ${masterEditorUser?.full_name}`}
        confirmLabel={masterSaving ? 'Saving…' : 'Save changes'}
        pending={masterSaving}
        variant="default"
        onConfirm={saveMasterEditor}
      >
        {masterEditorLoading ? (
          <div className="flex items-center justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : masterEditorUser ? (
          <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
            <div className="flex items-center gap-4">
              <GAvatar name={masterEditName} userId={masterEditorUser.id} className="h-14 w-14 text-lg" />
              <div>
                <div className="text-sm font-semibold">{masterEditorUser.email}</div>
                <div className="text-xs text-muted-foreground">ID: {masterEditorUser.id.slice(0, 8)}...</div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Full name</label>
                <input value={masterEditName} onChange={(e) => setMasterEditName(e.target.value)} className="mt-1 w-full rounded-full border border-border bg-background px-4 py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Role</label>
                <select value={masterEditRole} onChange={(e) => setMasterEditRole(e.target.value)} className="mt-1 w-full rounded-full border border-border bg-background px-4 py-2 text-sm">
                  <option value="student">Job seeker</option>
                  <option value="professional">Professional</option>
                  {RECRUITER_VISIBLE && <option value="recruiter">Recruiter</option>}
                  <option value="admin">Admin</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground">Bio or headline</label>
              <textarea value={masterEditBio} readOnly rows={3} className="mt-1 w-full rounded-2xl border border-border bg-muted/40 px-4 py-2 text-sm resize-none text-muted-foreground" />
              <p className="mt-1 text-xs text-muted-foreground">Only the user can change their bio.</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">City</label>
                <input value={masterEditCity} onChange={(e) => setMasterEditCity(e.target.value)} className="mt-1 w-full rounded-full border border-border bg-background px-4 py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">LinkedIn</label>
                <input value={masterEditLinkedin} onChange={(e) => setMasterEditLinkedin(e.target.value)} className="mt-1 w-full rounded-full border border-border bg-background px-4 py-2 text-sm" />
              </div>
            </div>

            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2">
                <Switch checked={masterEditVerified} onCheckedChange={setMasterEditVerified} />
                <span className="text-sm font-medium"><BadgeCheck className="mr-1 inline h-3.5 w-3.5 text-primary" />Verified</span>
              </label>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Status</label>
                <select value={masterEditStatus} onChange={(e) => setMasterEditStatus(e.target.value)} className="mt-1 rounded-full border border-border bg-background px-4 py-2 text-sm">
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                  <option value="deactivated">Deactivated</option>
                </select>
              </div>
            </div>

            <div className="rounded-2xl border border-[hsl(var(--surface-border))] p-3 text-xs text-muted-foreground">
              <div className="grid grid-cols-2 gap-2">
                <div>Created: {new Date(masterEditorUser.created_at).toLocaleDateString()}</div>
                <div>Last login: {masterEditorUser.last_login_at ? new Date(masterEditorUser.last_login_at).toLocaleDateString() : 'Never'}</div>
                {masterEditorUser.company_name && <div>Company: {masterEditorUser.company_name}</div>}
                {masterEditorUser.designation && <div>Title: {masterEditorUser.designation}</div>}
              </div>
            </div>
          </div>
        ) : null}
      </ConfirmDialog>
    </div>
  )
}
