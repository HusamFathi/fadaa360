import { supabase } from '@/lib/supabase'

type KeyCount = { key: string; n: number }

// What the database function admin_overview() returns: every number on the Overview page
export type Overview = {
  users: { total: number; new_7d: number; with_account: number; suspended: number }
  users_by_gender: Record<string, number>
  users_by_age: KeyCount[]
  users_by_city: KeyCount[]
  signups_weekly: { week: string; n: number }[]
  staff: { total: number; admin: number; receptionist: number; me: number; coordinator: number }
  orgs: { total: number; pending: number; verified: number; rejected: number }
  spaces: {
    rooms: number
    rooms_active: number
    room_seats: number
    shared: number
    shared_active: number
    shared_seats: number
  }
  bookings: {
    total: number
    pending_payment: number
    pending_approval: number
    approved: number
    rejected: number
    cancelled: number
  }
  revenue: { month: number; total: number }
  programs: { upcoming_sessions: number; pending_registrations: number; check_ins_today: number }
  attention: { spaces_off_with_bookings: number }
  recent: { id: number; at: string; action: string; entity: string; actor: string | null }[]
}

export async function loadOverview(): Promise<Overview> {
  const { data, error } = await supabase.rpc('admin_overview')
  if (error) throw error
  return data as unknown as Overview
}
