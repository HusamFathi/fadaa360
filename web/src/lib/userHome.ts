import { supabase } from '@/lib/supabase'

export type UpcomingSession = {
  id: string
  title: string | null
  starts_at: string
  ends_at: string
  capacity: number
  approval_required: boolean
  programs: { name: string } | null
}

export type MyRegistration = {
  id: string
  status: 'invited' | 'pending' | 'approved' | 'rejected' | 'cancelled'
  created_at: string
  sessions: { title: string | null; starts_at: string; programs: { name: string } | null } | null
}

// Sessions that have not ended yet, soonest first. Anyone signed in can read these.
export async function listUpcomingSessions(): Promise<UpcomingSession[]> {
  const { data, error } = await supabase
    .from('sessions')
    .select('id, title, starts_at, ends_at, capacity, approval_required, programs(name)')
    .gte('ends_at', new Date().toISOString())
    .order('starts_at')
    .limit(20)
  if (error) throw error
  return data as unknown as UpcomingSession[]
}

// The signed-in person's own registrations (the database only returns their own)
export async function listMyRegistrations(profileId: string): Promise<MyRegistration[]> {
  const { data, error } = await supabase
    .from('registrations')
    .select('id, status, created_at, sessions(title, starts_at, programs(name))')
    .eq('profile_id', profileId)
    .order('created_at', { ascending: false })
    .limit(20)
  if (error) throw error
  return data as unknown as MyRegistration[]
}
