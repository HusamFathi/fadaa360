import { DOC_SLOTS, DOCS_BUCKET, type DocSlot, type OrgRole, type OrgStatus, type OrgType } from '@/lib/orgs'
import { supabase } from '@/lib/supabase'

export const PAGE_SIZE = 20

export const ORG_TABS = ['pending', 'verified', 'rejected'] as const satisfies readonly OrgStatus[]

type Person = { full_name: string; phone: string | null; email: string | null } | null

export type AdminOrg = {
  id: string
  name: string
  status: OrgStatus
  org_type: OrgType | null
  industry: string | null
  city: string | null
  address: string | null
  contact_phone: string | null
  contact_email: string | null
  website: string | null
  created_at: string
  reviewed_at: string | null
  rejection_reason: string | null
  license_path: string | null
  commercial_license_path: string | null
  chamber_registration_path: string | null
  creator: Person
  reviewer: { full_name: string } | null
  org_members: {
    role: OrgRole
    status: 'invited' | 'active'
    profile_id: string
    profiles: Person
  }[]
}

const COLUMNS =
  'id, name, status, org_type, industry, city, address, contact_phone, contact_email, website, created_at, reviewed_at, ' +
  'rejection_reason, license_path, commercial_license_path, chamber_registration_path, ' +
  'creator:profiles!organizations_created_by_fkey(full_name, phone, email), ' +
  'reviewer:profiles!organizations_verified_by_fkey(full_name), ' +
  'org_members(role, status, profile_id, profiles(full_name, phone, email))'

// Characters that would break the filter string are dropped
const cleanTerm = (s: string) => s.replace(/[,()%*\\"]/g, ' ').trim()

export async function listAdminOrgs(
  status: OrgStatus,
  search: string,
  page: number,
): Promise<{ rows: AdminOrg[]; total: number }> {
  const from = page * PAGE_SIZE
  let query = supabase.from('organizations').select(COLUMNS, { count: 'exact' }).eq('status', status)
  const term = cleanTerm(search)
  if (term) query = query.ilike('name', `%${term}%`)
  // Waiting ones: oldest first, so nobody waits for ever. Decided ones: latest first.
  const { data, count, error } = await query
    .order('created_at', { ascending: status === 'pending' })
    .range(from, from + PAGE_SIZE - 1)
  if (error) throw error
  return { rows: data as unknown as AdminOrg[], total: count ?? 0 }
}

export type OrgCounts = Record<OrgStatus, number>

export async function countAdminOrgs(): Promise<OrgCounts> {
  const results = await Promise.all(
    ORG_TABS.map((status) =>
      supabase.from('organizations').select('id', { count: 'exact', head: true }).eq('status', status),
    ),
  )
  const counts = { pending: 0, verified: 0, rejected: 0 } as OrgCounts
  ORG_TABS.forEach((status, i) => {
    if (results[i].error) throw results[i].error
    counts[status] = results[i].count ?? 0
  })
  return counts
}

export type ReviewError = 'forbidden' | 'not_found' | 'not_pending' | 'reason_required' | 'unknown'

// Accept or reject. A rejection needs a reason, which the organization's owner will see.
export async function reviewOrg(
  orgId: string,
  approve: boolean,
  reason?: string,
): Promise<{ error?: ReviewError }> {
  const { error } = await supabase.rpc('review_organization', {
    p_org: orgId,
    p_approve: approve,
    p_reason: reason?.trim() || null,
  })
  if (!error) return {}
  if (error.code === '42501') return { error: 'forbidden' }
  if (error.code === 'P0002') return { error: 'not_found' }
  if (error.code === '23514') {
    return { error: error.message.includes('reason') ? 'reason_required' : 'not_pending' }
  }
  return { error: 'unknown' }
}

export const docPath = (o: AdminOrg, slot: DocSlot) =>
  ({
    license: o.license_path,
    commercial_license: o.commercial_license_path,
    chamber_registration: o.chamber_registration_path,
  })[slot]

export const attachedDocs = (o: AdminOrg) => DOC_SLOTS.filter((slot) => !!docPath(o, slot))

// The papers are private. An admin gets a link that works for a few minutes.
export async function openDocument(path: string): Promise<boolean> {
  // The tab is opened first, inside the click, so the browser does not block it as a popup
  const tab = window.open('', '_blank')
  const { data, error } = await supabase.storage.from(DOCS_BUCKET).createSignedUrl(path, 300)
  if (error || !data) {
    tab?.close()
    return false
  }
  if (tab) tab.location.href = data.signedUrl
  else window.location.href = data.signedUrl
  return true
}
