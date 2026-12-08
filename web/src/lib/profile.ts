import { supabase } from '@/lib/supabase'

// Version of the consent text the person agreed to (design: consents.text_version)
export const CONSENT_VERSION = 'v1'

export type MyProfile = {
  id: string
  full_name: string
  phone: string | null
  email: string | null
  consents: { id: string }[]
}

export type SaveProfileError = 'duplicate' | 'invalid' | 'error'

// The profile of the signed-in person. Null until they finish the sign-up step.
export async function loadMyProfile(authUserId: string): Promise<MyProfile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone, email, consents(id)')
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
  existing: MyProfile | null
}

// Creates the profile and the consent record. If an earlier try saved the profile but not the consent,
// it only adds what is missing, so nobody ends up registered without a consent on file.
export async function saveMyProfile(input: SaveInput): Promise<SaveProfileError | null> {
  let profileId = input.existing?.id

  if (profileId) {
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: input.fullName, phone: input.phone })
      .eq('id', profileId)
    if (error) return mapError(error.code)
  } else {
    const { data, error } = await supabase
      .from('profiles')
      .insert({
        auth_user_id: input.authUserId,
        full_name: input.fullName,
        phone: input.phone,
        email: input.email,
        is_team_member: false,
      })
      .select('id')
      .single()
    if (error || !data) return mapError(error?.code)
    profileId = data.id
  }

  if (!input.existing || input.existing.consents.length === 0) {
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
