import { supabase } from '@/lib/supabase'
import { fetchContactDetails, findCompanyUserByEmail } from '@/lib/privateFields'

export type TeamRole = 'owner' | 'admin' | 'recruiter' | 'viewer'

export interface CompanyMember {
  id: string
  company_id: string
  user_id: string
  role: TeamRole
  status: 'active' | 'invited' | 'removed'
  invited_by: string | null
  invited_at: string | null
  joined_at: string | null
  created_at: string
  user?: {
    id: string
    full_name: string
    email: string
    avatar_url?: string | null
  }
}

// ── Queries ────────────────────────────────────────────────────────────────

async function withMemberEmails(members: CompanyMember[]): Promise<CompanyMember[]> {
  const contacts = await fetchContactDetails(members.map((m) => m.user_id))
  return members.map((m) => (m.user ? { ...m, user: { ...m.user, email: contacts.get(m.user_id)?.email ?? '' } } : m))
}

export async function getCompanyMembers(companyId: string): Promise<CompanyMember[]> {
  const { data, error } = await supabase
    .from('company_members')
    .select(`
      *,
      user:users!company_members_user_id_fkey(id, full_name, avatar_url)
    `)
    .eq('company_id', companyId)
    .order('invited_at', { ascending: true })

  if (error) throw error
  return withMemberEmails((data ?? []) as CompanyMember[])
}

export async function inviteMember(
  companyId: string,
  email: string,
  role: TeamRole,
  invitedBy: string,
): Promise<CompanyMember | null> {
  const foundId = await findCompanyUserByEmail(companyId, email)
  const user = foundId ? { id: foundId } : null

  if (!user) {
    throw new Error('No user found with that email address')
  }

  const { data: existing } = await supabase
    .from('company_members')
    .select('id')
    .eq('company_id', companyId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (existing) {
    throw new Error('User is already a member of this company')
  }

  const { data, error } = await supabase
    .from('company_members')
    .insert({
      company_id: companyId,
      user_id: user.id,
      role,
      status: 'invited',
      invited_by: invitedBy,
      invited_at: new Date().toISOString(),
    })
    .select(`
      *,
      user:users!company_members_user_id_fkey(id, full_name, avatar_url)
    `)
    .single()

  if (error) throw error
  return (await withMemberEmails([data as CompanyMember]))[0]
}

export async function removeMember(memberId: string): Promise<void> {
  const { error } = await supabase
    .from('company_members')
    .update({ status: 'removed' })
    .eq('id', memberId)

  if (error) throw error
}

export async function updateMemberRole(memberId: string, role: TeamRole): Promise<void> {
  const { error } = await supabase
    .from('company_members')
    .update({ role })
    .eq('id', memberId)

  if (error) throw error
}
