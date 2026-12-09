import { supabase } from '@/lib/supabase'

export type DoorSession = {
  id: string
  title: string | null
  starts_at: string
  ends_at: string
  check_in_mode: 'desk_scan' | 'self_scan'
  identity_level: 'basic' | 'photo' | 'id'
  space_id: string | null
  programs: { name: string } | null
}

export type DoorRoom = {
  id: string
  name: string
  floor: number | null
  sessions: DoorSession[]
}

const SESSION_COLUMNS = 'id, title, starts_at, ends_at, check_in_mode, identity_level, space_id, programs(name)'

// Every active room with its sessions that have not ended, plus the sessions that are in no room yet.
// A room has its own door and its own QR; a session without a room has no door to scan at.
export async function listDoorRooms(): Promise<{ rooms: DoorRoom[]; unassigned: DoorSession[] }> {
  const [spaces, sessions] = await Promise.all([
    supabase.from('spaces').select('id, name, floor').eq('active', true).order('floor').order('name'),
    supabase
      .from('sessions')
      .select(SESSION_COLUMNS)
      .gte('ends_at', new Date().toISOString())
      .order('starts_at')
      .limit(100),
  ])
  if (spaces.error) throw spaces.error
  if (sessions.error) throw sessions.error
  const all = sessions.data as unknown as DoorSession[]
  const rooms = (spaces.data as { id: string; name: string; floor: number | null }[]).map((s) => ({
    ...s,
    sessions: all.filter((x) => x.space_id === s.id),
  }))
  return { rooms, unassigned: all.filter((x) => !x.space_id || !rooms.some((r) => r.id === x.space_id)) }
}

// Admin only (the database refuses anyone else). Photo and ID sessions cannot use self check-in.
export async function setSelfCheckIn(id: string, on: boolean) {
  const { error } = await supabase
    .from('sessions')
    .update({ check_in_mode: on ? 'self_scan' : 'desk_scan' })
    .eq('id', id)
  if (error) throw error
}

// Admin only: put a session in a room (null takes it out)
export async function setSessionRoom(id: string, spaceId: string | null) {
  const { error } = await supabase.from('sessions').update({ space_id: spaceId }).eq('id', id)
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
