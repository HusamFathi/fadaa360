import { supabase } from '@/lib/supabase'

export type DoorSession = {
  id: string
  title: string | null
  starts_at: string
  ends_at: string
  check_in_mode: 'desk_scan' | 'self_scan'
  identity_level: 'basic' | 'photo' | 'id'
  programs: { name: string } | null
}

const COLUMNS = 'id, title, starts_at, ends_at, check_in_mode, identity_level, programs(name)'

// Sessions that have not ended yet, soonest first
export async function listDoorSessions(): Promise<DoorSession[]> {
  const { data, error } = await supabase
    .from('sessions')
    .select(COLUMNS)
    .gte('ends_at', new Date().toISOString())
    .order('starts_at')
    .limit(50)
  if (error) throw error
  return data as unknown as DoorSession[]
}

export async function getDoorSession(id: string): Promise<DoorSession | null> {
  const { data, error } = await supabase.from('sessions').select(COLUMNS).eq('id', id).maybeSingle()
  if (error) throw error
  return data as unknown as DoorSession | null
}

// Admin only (the database refuses anyone else). Photo and ID sessions cannot use self check-in.
export async function setSelfCheckIn(id: string, on: boolean) {
  const { error } = await supabase
    .from('sessions')
    .update({ check_in_mode: on ? 'self_scan' : 'desk_scan' })
    .eq('id', id)
  if (error) throw error
}

// How many people are checked in to a session
export async function countCheckIns(sessionId: string): Promise<number> {
  const { count, error } = await supabase
    .from('check_ins')
    .select('id, registrations!inner(session_id)', { count: 'exact', head: true })
    .eq('registrations.session_id', sessionId)
  if (error) throw error
  return count ?? 0
}
