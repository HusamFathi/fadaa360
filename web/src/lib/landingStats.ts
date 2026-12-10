import { supabase } from '@/lib/supabase'

// The numbers on the landing page, counted by the database function landing_stats()
// from the real tables (totals only), in the order they are shown.
export const LANDING_STATS = ['members', 'organizations', 'sessions', 'check_ins', 'bookings'] as const
export type LandingStatKey = (typeof LANDING_STATS)[number]

// Where the label of each number lives in the translation files (landing.impact.<name>)
export const LANDING_STAT_LABEL: Record<LandingStatKey, string> = {
  members: 'members',
  organizations: 'organizations',
  sessions: 'sessions',
  check_ins: 'checkIns',
  bookings: 'bookings',
}

export type LandingStats = Record<LandingStatKey, number>

// Visitors who are not signed in can call this: it returns counts only
export async function getLandingStats(): Promise<LandingStats> {
  const { data, error } = await supabase.rpc('landing_stats')
  if (error) throw error
  const row = (data ?? {}) as Partial<Record<LandingStatKey, number>>
  return Object.fromEntries(LANDING_STATS.map((k) => [k, Number(row[k] ?? 0)])) as LandingStats
}
