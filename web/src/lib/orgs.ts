import { supabase } from '@/lib/supabase'

// Design D10: an organization starts pending, a team member verifies it, and only a verified one can book rooms
export type OrgStatus = 'pending' | 'verified' | 'rejected'
export type OrgRole = 'owner' | 'member'

export const ORG_TYPES = ['non_profit', 'for_profit'] as const
export type OrgType = (typeof ORG_TYPES)[number]

// Labels live in the locale files under user.org.industries.*
export const INDUSTRIES = [
  'education',
  'technology',
  'health',
  'arts_culture',
  'media',
  'business',
  'community',
  'environment',
  'humanitarian',
  'youth',
  'other',
] as const
export type Industry = (typeof INDUSTRIES)[number]

// Organizations are in Benghazi only. The address is one of its areas (labels: user.org.areas.*).
export const ORG_CITY = 'Benghazi'
export const BENGHAZI_AREAS = [
  'downtown',
  'al_salmani',
  'al_fuwayhat',
  'al_sabri',
  'al_berka',
  'al_hawari',
  'al_laithi',
  'al_kish',
  'bu_atni',
  'al_majouri',
  'al_sawani',
  'ras_obeida',
  'benina',
  'qaryounis',
] as const
export type BenghaziArea = (typeof BENGHAZI_AREAS)[number]

// The three papers: الترخيص, رخصة تجارية, قيد غرفة. The value is the column that holds the file path.
export const DOC_SLOTS = ['license', 'commercial_license', 'chamber_registration'] as const
export type DocSlot = (typeof DOC_SLOTS)[number]
const DOC_COLUMN: Record<DocSlot, string> = {
  license: 'license_path',
  commercial_license: 'commercial_license_path',
  chamber_registration: 'chamber_registration_path',
}

// A non-profit shows its license. A business shows its commercial license and chamber registration.
export const REQUIRED_DOCS: Record<OrgType, DocSlot[]> = {
  non_profit: ['license'],
  for_profit: ['commercial_license', 'chamber_registration'],
}

export const DOCS_BUCKET = 'org-documents'
export const MAX_DOC_BYTES = 5 * 1024 * 1024
const DOC_EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}
export const DOC_TYPES = Object.keys(DOC_EXT)

export type MyOrg = {
  id: string
  name: string
  status: OrgStatus
  created_at: string
  role: OrgRole
  org_type: OrgType | null
  industry: string | null
  city: string | null
  // Why the 360 team did not approve it (only when rejected)
  rejection_reason: string | null
  // Which of the three papers are attached
  docs: Record<DocSlot, boolean>
}

type OrgRow = {
  id: string
  name: string
  status: OrgStatus
  created_by: string
  created_at: string
  org_type: OrgType | null
  industry: string | null
  city: string | null
  rejection_reason: string | null
  license_path: string | null
  commercial_license_path: string | null
  chamber_registration_path: string | null
  org_members: { profile_id: string; role: OrgRole; status: 'invited' | 'active' }[]
}

// The organizations the person created or belongs to (the database only returns those)
export async function listMyOrgs(profileId: string): Promise<MyOrg[]> {
  const { data, error } = await supabase
    .from('organizations')
    .select(
      'id, name, status, created_by, created_at, org_type, industry, city, rejection_reason, license_path, commercial_license_path, chamber_registration_path, org_members(profile_id, role, status)',
    )
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data as unknown as OrgRow[]).map((o) => {
    const membership = o.org_members.find((m) => m.profile_id === profileId)
    return {
      id: o.id,
      name: o.name,
      status: o.status,
      created_at: o.created_at,
      // A creator whose membership row is missing is still the owner
      role: membership?.role ?? (o.created_by === profileId ? 'owner' : 'member'),
      org_type: o.org_type,
      industry: o.industry,
      city: o.city,
      rejection_reason: o.rejection_reason,
      docs: {
        license: !!o.license_path,
        commercial_license: !!o.commercial_license_path,
        chamber_registration: !!o.chamber_registration_path,
      },
    }
  })
}

export type NewOrgInput = {
  name: string
  orgType: OrgType
  industry: string
  city: string
  address: string | null
  contactPhone: string // already normalized to +2189XXXXXXXX
  contactEmail: string | null
  website: string | null
  files: Partial<Record<DocSlot, File>>
}

// What is already done, so a second try (after a failed upload) carries on instead of starting over
export type OrgProgress = { orgId?: string; paths: Partial<Record<DocSlot, string>> }

export type CreateOrgError = 'create' | 'upload'

// Adds the organization as pending and makes the creator its owner, then uploads the papers and
// stores their paths. On a failed upload the organization still exists; calling again with the same
// progress object only does what is left.
export async function createOrg(
  profileId: string,
  input: NewOrgInput,
  progress: OrgProgress,
): Promise<CreateOrgError | null> {
  if (!progress.orgId) {
    const { data, error } = await supabase
      .from('organizations')
      .insert({
        name: input.name.trim(),
        created_by: profileId,
        status: 'pending',
        org_type: input.orgType,
        industry: input.industry,
        city: input.city,
        address: input.address,
        contact_phone: input.contactPhone,
        contact_email: input.contactEmail,
        website: input.website,
      })
      .select('id')
      .single()
    if (error || !data) return 'create'
    progress.orgId = data.id
    const { error: memberError } = await supabase
      .from('org_members')
      .insert({ org_id: data.id, profile_id: profileId, role: 'owner', status: 'active' })
    // The organization lists as theirs through created_by even if this fails
    if (memberError) console.warn('Could not add the owner row', memberError.message)
  }

  const orgId = progress.orgId
  for (const slot of DOC_SLOTS) {
    const file = input.files[slot]
    if (!file || progress.paths[slot]) continue
    const path = `${orgId}/${slot}-${crypto.randomUUID()}.${DOC_EXT[file.type] ?? 'bin'}`
    const { error } = await supabase.storage.from(DOCS_BUCKET).upload(path, file, { contentType: file.type })
    if (error) return 'upload'
    progress.paths[slot] = path
  }

  const columns = Object.fromEntries(
    Object.entries(progress.paths).map(([slot, path]) => [DOC_COLUMN[slot as DocSlot], path]),
  )
  if (Object.keys(columns).length > 0) {
    const { error } = await supabase.from('organizations').update(columns).eq('id', orgId)
    if (error) return 'upload'
  }
  return null
}
