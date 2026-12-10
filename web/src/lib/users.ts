import { normalizePhone } from '@/lib/phone'
import { supabase } from '@/lib/supabase'

export const PAGE_SIZE = 20

export type UserTab = 'all' | 'account' | 'noAccount' | 'suspended'

export type UserOrg = {
  role: 'owner' | 'member'
  status: 'invited' | 'active'
  organizations: { id: string; name: string; status: 'pending' | 'verified' | 'rejected' } | null
}

export type UserRow = {
  id: string
  full_name: string
  phone: string | null
  email: string | null
  gender: 'male' | 'female' | null
  age_group: string | null
  city: string | null
  auth_user_id: string | null
  is_active: boolean
  anonymized_at: string | null
  created_at: string
  org_members: UserOrg[]
  registrations: { count: number }[]
  bookings: { count: number }[]
}

export type UserFilters = { tab: UserTab; search: string; gender: string; city: string }

const LIST_COLUMNS =
  'id, full_name, phone, email, gender, age_group, city, auth_user_id, is_active, anonymized_at, created_at, ' +
  'org_members(role, status, organizations(id, name, status)), registrations(count), bookings(count)'

// Ordinary users are every profile that is not a team member. Staff have their own page.
function applyFilters<T extends { eq: Function; is: Function; not: Function; or: Function }>(q: T, f: UserFilters): T {
  let query = q.eq('is_team_member', false)
  if (f.tab === 'account') query = query.not('auth_user_id', 'is', null)
  if (f.tab === 'noAccount') query = query.is('auth_user_id', null).is('anonymized_at', null)
  if (f.tab === 'suspended') query = query.eq('is_active', false)
  if (f.gender) query = query.eq('gender', f.gender)
  if (f.city) query = query.eq('city', f.city)

  // Characters that would break the filter string are dropped
  const term = f.search.replace(/[,()%*\\"]/g, ' ').trim()
  if (term) {
    const phone = normalizePhone(term)
    const parts = [`full_name.ilike.%${term}%`, `email.ilike.%${term}%`, `phone.ilike.%${phone ?? term}%`]
    query = query.or(parts.join(','))
  }
  return query
}

export async function listUsers(f: UserFilters, page: number): Promise<{ rows: UserRow[]; total: number }> {
  const from = page * PAGE_SIZE
  const base = supabase.from('profiles').select(LIST_COLUMNS, { count: 'exact' })
  const { data, count, error } = await applyFilters(base, f)
    .order('created_at', { ascending: false })
    .range(from, from + PAGE_SIZE - 1)
  if (error) throw error
  return { rows: data as unknown as UserRow[], total: count ?? 0 }
}

// The cities people entered, for the city filter
export async function listUserCities(): Promise<string[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('city')
    .eq('is_team_member', false)
    .not('city', 'is', null)
  if (error) throw error
  return [...new Set((data ?? []).map((r) => r.city as string))].sort((a, b) => a.localeCompare(b))
}

export type UserEdit = {
  full_name: string
  phone: string | null
  email: string | null
  gender: 'male' | 'female' | null
  age_group: string | null
  city: string | null
}

// Returns 'duplicate' when the (phone, name) pair or the email already belongs to someone else
export async function updateUser(id: string, edit: UserEdit): Promise<'ok' | 'duplicate' | 'error'> {
  const { error } = await supabase.from('profiles').update(edit).eq('id', id)
  if (!error) return 'ok'
  return error.code === '23505' ? 'duplicate' : 'error'
}

// Turn an ordinary user into a team member. The person keeps their login and needs an email.
export async function makeStaff(id: string, role: 'admin' | 'receptionist' | 'me'): Promise<boolean> {
  const { error } = await supabase.from('profiles').update({ is_team_member: true, team_role: role }).eq('id', id)
  return !error
}

// ---- CSV export of the current filter (admins see full phone numbers) ----

const csvCell = (v: string | number | null) => `"${String(v ?? '').replace(/"/g, '""')}"`

export async function exportUsersCsv(f: UserFilters): Promise<Blob> {
  const header = ['name', 'phone', 'email', 'gender', 'age_group', 'city', 'has_account', 'active', 'joined']
  const lines = [header.join(',')]
  for (let from = 0; ; from += 1000) {
    const base = supabase
      .from('profiles')
      .select('full_name, phone, email, gender, age_group, city, auth_user_id, is_active, created_at')
    const { data, error } = await applyFilters(base, f)
      .order('created_at', { ascending: false })
      .range(from, from + 999)
    if (error) throw error
    for (const r of data ?? []) {
      lines.push(
        [
          r.full_name,
          r.phone,
          r.email,
          r.gender,
          r.age_group,
          r.city,
          r.auth_user_id ? 'yes' : 'no',
          r.is_active ? 'yes' : 'no',
          r.created_at,
        ]
          .map(csvCell)
          .join(','),
      )
    }
    if (!data || data.length < 1000) break
  }
  // The BOM makes Excel read the Arabic names correctly
  return new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
}

// ---- Detail panel ----

export type UserDetail = {
  registrations: {
    id: string
    status: string
    source: string
    created_at: string
    sessions: { title: string | null; starts_at: string; programs: { name: string } | null } | null
    check_ins: { checked_in_at: string } | { checked_in_at: string }[] | null
  }[]
  bookings: {
    id: string
    status: string
    starts_at: string
    ends_at: string
    total_amount: number
    payment_method: string
    spaces: { name: string } | null
  }[]
  consents: { id: string; text_version: string; channel: string; given_at: string }[]
  history: { id: number; at: string; action: string; actor: string | null }[]
}

export async function loadUserDetail(id: string): Promise<UserDetail> {
  const [regs, books, consents, audit] = await Promise.all([
    supabase
      .from('registrations')
      .select('id, status, source, created_at, sessions(title, starts_at, programs(name)), check_ins(checked_in_at)')
      .eq('profile_id', id)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('bookings')
      .select('id, status, starts_at, ends_at, total_amount, payment_method, spaces(name)')
      .eq('booked_by', id)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('consents')
      .select('id, text_version, channel, given_at')
      .eq('profile_id', id)
      .order('given_at', { ascending: false }),
    supabase
      .from('audit_log')
      .select('id, at, action, actor_id')
      .eq('entity', 'profiles')
      .eq('entity_id', id)
      .order('id', { ascending: false })
      .limit(15),
  ])
  for (const r of [regs, books, consents, audit]) if (r.error) throw r.error

  // audit_log has no declared link to profiles, so the actors' names are fetched separately
  const actorIds = [...new Set((audit.data ?? []).map((a) => a.actor_id).filter((x): x is string => !!x))]
  const names = new Map<string, string>()
  if (actorIds.length > 0) {
    const { data } = await supabase.from('profiles').select('id, full_name').in('id', actorIds)
    for (const p of data ?? []) names.set(p.id, p.full_name)
  }

  return {
    registrations: regs.data as unknown as UserDetail['registrations'],
    bookings: books.data as unknown as UserDetail['bookings'],
    consents: consents.data ?? [],
    history: (audit.data ?? []).map((a) => ({
      id: a.id,
      at: a.at,
      action: a.action,
      actor: a.actor_id ? (names.get(a.actor_id) ?? null) : null,
    })),
  }
}

// ---- Admin actions on one person ----

export type UserAction = 'edit' | 'reset' | 'suspend' | 'reactivate' | 'staff' | 'anonymize'

// Which actions make sense for this person
export function availableActions(user: UserRow): UserAction[] {
  if (user.anonymized_at) return []
  const actions: UserAction[] = ['edit']
  if (user.auth_user_id) actions.push('reset')
  actions.push(user.is_active ? 'suspend' : 'reactivate')
  if (user.auth_user_id && user.email && user.is_active) actions.push('staff')
  actions.push('anonymize')
  return actions
}
