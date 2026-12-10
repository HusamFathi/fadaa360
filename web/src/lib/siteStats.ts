import { supabase } from '@/lib/supabase'

// The impact figures on the landing page. Five fixed rows: an admin changes the value, never the list.
export const STAT_KEYS = [
  'training_hours',
  'projects',
  'registered',
  'direct_beneficiaries',
  'indirect_beneficiaries',
] as const
export type StatKey = (typeof STAT_KEYS)[number]

// Where the label of each figure lives in the translation files (landing.impact.<name>)
export const STAT_LABEL: Record<StatKey, string> = {
  training_hours: 'trainingHours',
  projects: 'projects',
  registered: 'registered',
  direct_beneficiaries: 'direct',
  indirect_beneficiaries: 'indirect',
}

export type SiteStat = { key: StatKey; value: number }

// In display order. Visitors can read these, so the landing page uses the same call.
export async function listSiteStats(): Promise<SiteStat[]> {
  const { data, error } = await supabase.from('site_stats').select('key, value').order('sort_order')
  if (error) throw error
  return data as SiteStat[]
}

export async function updateSiteStat(key: StatKey, value: number) {
  const { error } = await supabase.from('site_stats').update({ value }).eq('key', key)
  if (error) throw error
}
