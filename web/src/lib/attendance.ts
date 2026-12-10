import { supabase } from '@/lib/supabase'

export const ATTENDANCE_PAGE_SIZE = 20

export const PERIODS = ['all', 'today', '7d', '30d'] as const
export type AttendancePeriod = (typeof PERIODS)[number]

export type AttendanceFilters = {
  search: string
  // '' means every space / every session
  spaceId: string
  sessionId: string
  period: AttendancePeriod
}

// One check-in with the person, the session and the room it happened in
export type AttendanceRow = {
  id: string
  checked_in_at: string
  method: 'scan' | 'manual' | 'self_scan'
  identity_check: 'basic' | 'photo' | 'id'
  registrations: {
    id: string
    profiles: { id: string; full_name: string; phone: string | null; email: string | null }
    sessions: {
      id: string
      title: string | null
      starts_at: string
      ends_at: string
      space_id: string | null
      programs: { name: string } | null
      spaces: { id: string; name: string; floor: number | null } | null
    }
  }
}

const COLUMNS = `id, checked_in_at, method, identity_check,
  registrations!inner(id,
    profiles!inner(id, full_name, phone, email),
    sessions!inner(id, title, starts_at, ends_at, space_id, programs(name), spaces(id, name, floor)))`

// The start of the chosen period, or null for "all"
function periodStart(period: AttendancePeriod): string | null {
  if (period === 'all') return null
  if (period === 'today') {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d.toISOString()
  }
  const days = period === '7d' ? 7 : 30
  return new Date(Date.now() - days * 86_400_000).toISOString()
}

// All the filters of the page, applied to a check_ins query
function checkIns(select: string, f: AttendanceFilters, options?: { count: 'exact' }) {
  let q = supabase.from('check_ins').select(select, options)
  const since = periodStart(f.period)
  if (since) q = q.gte('checked_in_at', since)
  if (f.spaceId) q = q.eq('registrations.sessions.space_id', f.spaceId)
  if (f.sessionId) q = q.eq('registrations.session_id', f.sessionId)
  const term = f.search.trim()
  if (term) {
    // Mostly digits: a phone number. Anything else: a name.
    const digits = term.replace(/\D/g, '')
    q =
      /^[+\d\s-]+$/.test(term) && digits.length >= 3
        ? q.ilike('registrations.profiles.phone', `%${digits}%`)
        : q.ilike('registrations.profiles.full_name', `%${term}%`)
  }
  return q
}

export async function listAttendance(
  f: AttendanceFilters,
  page: number,
): Promise<{ rows: AttendanceRow[]; total: number }> {
  const from = page * ATTENDANCE_PAGE_SIZE
  const { data, count, error } = await checkIns(COLUMNS, f, { count: 'exact' })
    .order('checked_in_at', { ascending: false })
    .range(from, from + ATTENDANCE_PAGE_SIZE - 1)
  if (error) throw error
  return { rows: data as unknown as AttendanceRow[], total: count ?? 0 }
}

// How many people came to each space in the chosen period (the strip above the table)
export type SpaceCount = { spaceId: string | null; name: string | null; count: number }

export async function countBySpace(period: AttendancePeriod): Promise<SpaceCount[]> {
  const { data, error } = await checkIns('id, registrations!inner(sessions!inner(space_id, spaces(name)))', {
    search: '',
    spaceId: '',
    sessionId: '',
    period,
  }).limit(5000)
  if (error) throw error
  type Item = { registrations: { sessions: { space_id: string | null; spaces: { name: string } | null } } }
  const counts = new Map<string | null, SpaceCount>()
  for (const item of data as unknown as Item[]) {
    const { space_id, spaces } = item.registrations.sessions
    const entry = counts.get(space_id) ?? { spaceId: space_id, name: spaces?.name ?? null, count: 0 }
    entry.count += 1
    counts.set(space_id, entry)
  }
  return [...counts.values()].sort((a, b) => b.count - a.count)
}

export type SessionOption = { id: string; title: string | null; starts_at: string; programs: { name: string } | null }

// Sessions for the session filter, newest first (limited to the chosen space)
export async function listSessionOptions(spaceId: string): Promise<SessionOption[]> {
  let q = supabase
    .from('sessions')
    .select('id, title, starts_at, programs(name)')
    .order('starts_at', { ascending: false })
    .limit(100)
  if (spaceId) q = q.eq('space_id', spaceId)
  const { data, error } = await q
  if (error) throw error
  return data as unknown as SessionOption[]
}

// ---- CSV export of the current filter ----

const csvCell = (v: string | number | null) => `"${String(v ?? '').replace(/"/g, '""')}"`

export async function exportAttendanceCsv(f: AttendanceFilters): Promise<Blob> {
  const header = [
    'name',
    'phone',
    'email',
    'space',
    'floor',
    'session',
    'program',
    'session_start',
    'session_end',
    'checked_in_at',
    'method',
  ]
  const lines = [header.join(',')]
  for (let from = 0; ; from += 1000) {
    const { data, error } = await checkIns(COLUMNS, f)
      .order('checked_in_at', { ascending: false })
      .range(from, from + 999)
    if (error) throw error
    for (const r of data as unknown as AttendanceRow[]) {
      const { profiles: p, sessions: s } = r.registrations
      lines.push(
        [
          p.full_name,
          p.phone,
          p.email,
          s.spaces?.name ?? '',
          s.spaces?.floor ?? '',
          s.title ?? '',
          s.programs?.name ?? '',
          s.starts_at,
          s.ends_at,
          r.checked_in_at,
          r.method,
        ]
          .map(csvCell)
          .join(','),
      )
    }
    if (!data || data.length < 1000) break
  }
  // The BOM makes Excel read the Arabic names correctly
  return new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
}

export type SpaceOption = { id: string; name: string }

// Every space, for the space filter (also the ones nobody has come to yet)
export async function listSpaceOptions(): Promise<SpaceOption[]> {
  const { data, error } = await supabase.from('spaces').select('id, name').order('name')
  if (error) throw error
  return data as SpaceOption[]
}
