import { beforeEach, describe, expect, it, vi } from 'vitest'

const rpc = vi.fn()
vi.mock('@/lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a) } }))

import { fetchContactDetails, fetchMyPrivateProfile, findCompanyUserByEmail } from './privateFields'

beforeEach(() => rpc.mockReset())

describe('fetchContactDetails', () => {
  it('asks once for each person and maps the rows the server allows', async () => {
    rpc.mockResolvedValue({ data: [{ id: 'a', email: 'a@x.dev', mobile: null, work_email: null }], error: null })
    const out = await fetchContactDetails(['a', 'a', 'b', ''])
    expect(rpc).toHaveBeenCalledWith('get_contact_details', { p_ids: ['a', 'b'] })
    expect(out.get('a')).toEqual({ email: 'a@x.dev', mobile: null, work_email: null })
    expect(out.has('b')).toBe(false)
  })

  it('makes no call for an empty list and returns nothing on an error', async () => {
    expect((await fetchContactDetails([])).size).toBe(0)
    expect(rpc).not.toHaveBeenCalled()
    rpc.mockResolvedValue({ data: null, error: { code: '42501' } })
    expect((await fetchContactDetails(['a'])).size).toBe(0)
  })
})

describe('fetchMyPrivateProfile', () => {
  it('returns the caller rows, or null when signed out', async () => {
    rpc.mockResolvedValue({ data: { account: { id: 'me' }, job_seeker_profile: null }, error: null })
    expect(await fetchMyPrivateProfile()).toEqual({ account: { id: 'me' }, job_seeker_profile: null })
    rpc.mockResolvedValue({ data: null, error: null })
    expect(await fetchMyPrivateProfile()).toBeNull()
  })
})

describe('findCompanyUserByEmail', () => {
  it('returns the id, null when nobody matches, and throws when not allowed', async () => {
    rpc.mockResolvedValue({ data: 'u9', error: null })
    expect(await findCompanyUserByEmail('c1', 'x@y.dev')).toBe('u9')
    expect(rpc).toHaveBeenCalledWith('company_find_user_by_email', { p_company: 'c1', p_email: 'x@y.dev' })
    rpc.mockResolvedValue({ data: null, error: null })
    expect(await findCompanyUserByEmail('c1', 'x@y.dev')).toBeNull()
    rpc.mockResolvedValue({ data: null, error: { code: '42501' } })
    await expect(findCompanyUserByEmail('c1', 'x@y.dev')).rejects.toBeTruthy()
  })
})
