import { supabase } from '@/lib/supabase'

// Version of the consent text the person agreed to (design: consents.text_version)
export const CONSENT_VERSION = 'v1'

// Choices on the profile form. The values are what is stored; the labels live in the locale files.
export const GENDERS = ['male', 'female'] as const
export const AGE_GROUPS = ['18-24', '25-34', '35-44', '45+'] as const
export const CITIES = [
  'Benghazi',
  'Tripoli',
  'Misrata',
  'Tobruk',
  'Derna',
  'Al Bayda',
  'Ajdabiya',
  'Sirte',
  'Sabha',
  'Zawiya',
] as const

export type MyProfile = {
  id: string
  full_name: string
  phone: string | null
  email: string | null
  gender: 'male' | 'female' | null
  age_group: string | null
  city: string | null
  created_at: string
  consents: { id: string }[]
}

export type SaveProfileError = 'duplicate' | 'invalid' | 'error'

// A person is set up once their profile exists and they gave consent
export function isProfileComplete(profile: MyProfile | null | undefined): profile is MyProfile {
  return !!profile && profile.consents.length > 0
}

// The profile of the signed-in person. Null until they finish the setup step.
export async function loadMyProfile(authUserId: string): Promise<MyProfile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone, email, gender, age_group, city, created_at, consents(id)')
    .eq('auth_user_id', authUserId)
    .maybeSingle()
  if (error) throw error
  return data as MyProfile | null
}

type SaveInput = {
  authUserId: string
  email: string | null
  fullName: string
  phone: string // already normalized to +2189XXXXXXXX
  gender: string | null
  ageGroup: string | null
  city: string | null
  existing: MyProfile | null
  // Add the consent record when it is missing (setup). Editing later does not ask again.
  needsConsent: boolean
}

// Creates or updates the profile, and adds the consent record when it is missing. If an earlier try saved
// the profile but not the consent, only what is missing is added, so nobody ends up set up without consent.
export async function saveMyProfile(input: SaveInput): Promise<SaveProfileError | null> {
  let profileId = input.existing?.id
  const details = {
    full_name: input.fullName,
    phone: input.phone,
    gender: input.gender,
    age_group: input.ageGroup,
    city: input.city,
  }

  if (profileId) {
    const { error } = await supabase.from('profiles').update(details).eq('id', profileId)
    if (error) return mapError(error.code)
  } else {
    const { data, error } = await supabase
      .from('profiles')
      .insert({ ...details, auth_user_id: input.authUserId, email: input.email, is_team_member: false })
      .select('id')
      .single()
    if (error || !data) return mapError(error?.code)
    profileId = data.id
  }

  if (input.needsConsent) {
    const { error } = await supabase
      .from('consents')
      .insert({ profile_id: profileId, text_version: CONSENT_VERSION, channel: 'web' })
    if (error) return 'error'
  }
  return null
}

function mapError(code: string | undefined): SaveProfileError {
  if (code === '23505') return 'duplicate' // same phone and name already registered
  if (code === '23514') return 'invalid' // phone or email format rejected by the database
  return 'error'
}
