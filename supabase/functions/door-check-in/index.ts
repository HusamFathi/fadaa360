// E4 door-check-in: the attendee scanned a room's door QR; decide whether they may enter.
//
// Accepts only when ALL of these hold (PRD F14):
//   1. the door code is fresh (current 30 s slot or the one before) and belongs to this room
//   2. the phone is at the venue: within 50 m of it, with a position precise enough to trust
//   3. a session set to self check-in is open in this room now
//   4. the signed-in person has an approved registration for it
//   5. they are not checked in already
// Every try is saved in check_in_attempts, accepted or rejected, with the reason (when a session is known).
// Runs with the service key: attendees cannot write check_ins or check_in_attempts themselves.
// A business answer (accepted or rejected) is always HTTP 200 with { result, reason? }.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { checkDoorCode, claims, cors, isAtVenue, isOpenNow, json } from '../_shared/doorCode.ts'

type Reason =
  | 'not_registered'
  | 'not_approved'
  | 'wrong_session'
  | 'already_checked_in'
  | 'code_expired'
  | 'session_not_open'
  | 'too_far'
  | 'location_unavailable'

type SessionRow = {
  id: string
  title: string | null
  starts_at: string
  ends_at: string
  check_in_mode: string
  programs: { name: string } | { name: string }[] | null
  spaces?: { name: string; floor: number | null } | { name: string; floor: number | null }[] | null
}

const one = <T>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null))
const programName = (s: SessionRow) => one(s.programs)?.name ?? null
const brief = (s: SessionRow) => ({ id: s.id, title: s.title ?? programName(s), starts_at: s.starts_at, ends_at: s.ends_at })
const SESSION_COLUMNS = 'id, title, starts_at, ends_at, check_in_mode, programs(name)'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

  const { sub } = claims(req)
  if (!sub) return json({ error: 'unauthorized' }, 401)

  let spaceId = ''
  let code = ''
  let position: unknown = null
  try {
    const body = await req.json()
    spaceId = String(body.space_id ?? '')
    code = String(body.code ?? '')
    position = body.position ?? null
  } catch {
    return json({ error: 'bad_request' }, 400)
  }
  if (!/^[0-9a-f-]{36}$/i.test(spaceId) || !code) return json({ error: 'bad_request' }, 400)

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // Who is asking: a normal, active, non-deleted profile
  const { data: me } = await db
    .from('profiles')
    .select('id, full_name, is_active, anonymized_at')
    .eq('auth_user_id', sub)
    .maybeSingle()
  if (!me || me.is_active === false || me.anonymized_at) return json({ error: 'forbidden' }, 403)

  const { data: space } = await db.from('spaces').select('id, name, floor, active').eq('id', spaceId).maybeSingle()
  if (!space || !space.active) return json({ error: 'not_found' }, 404)
  const spaceBrief = { id: space.id, name: space.name, floor: space.floor }

  const now = Date.now()

  // Sessions in this room that are open for check-in right now (their rooms never overlap in time,
  // only the 30 minutes before a start can touch the end of the one before)
  const { data: roomSessions } = await db
    .from('sessions')
    .select(SESSION_COLUMNS)
    .eq('space_id', space.id)
    .gte('ends_at', new Date(now).toISOString())
    .order('starts_at')
    .limit(10)
  const upcoming = (roomSessions ?? []) as SessionRow[]
  const open = upcoming.filter((s) => isOpenNow(s, now))
  const next = upcoming.find((s) => !open.includes(s) && new Date(s.starts_at).getTime() > now) ?? null

  // Registrations of this person for the sessions that are open here
  const { data: regs } = open.length
    ? await db.from('registrations').select('id, status, session_id').eq('profile_id', me.id).in('session_id', open.map((s) => s.id))
    : { data: [] as { id: string; status: string; session_id: string }[] }
  const mine = open
    .map((s) => ({ session: s, reg: (regs ?? []).find((r: { session_id: string }) => r.session_id === s.id) }))
    .filter((m) => m.reg)
  // The one to judge: an approved, self check-in registration first, then any registration, then just the open session
  const chosen =
    mine.find((m) => m.reg!.status === 'approved' && m.session.check_in_mode === 'self_scan') ?? mine[0] ?? null
  const subject = chosen?.session ?? open[0] ?? null

  // Save the try (never blocks the answer), then reply. Without a session there is nothing to attach it to.
  const reject = async (reason: Reason, extra: Record<string, unknown> = {}) => {
    if (subject) {
      await db.from('check_in_attempts').insert({ profile_id: me.id, session_id: subject.id, result: 'rejected', reason })
    }
    return json({
      result: 'rejected',
      reason,
      name: me.full_name,
      space: spaceBrief,
      session: subject ? brief(subject) : null,
      ...extra,
    })
  }

  // 1. the code
  if ((await checkDoorCode(space.id, code, now)) !== 'ok') return reject('code_expired')

  // 2. the location
  const here = isAtVenue(position)
  if (!here.ok) return reject(here.reason, here.distance_m !== undefined ? { distance_m: here.distance_m } : {})

  // 3. a session is open in this room
  if (open.length === 0) return reject('session_not_open', { next_session: next ? brief(next) : null })

  // 4. the registration
  if (!chosen) {
    // Registered for a session that is open in another room right now: tell them which one
    const { data: others } = await db
      .from('registrations')
      .select(`sessions!inner(${SESSION_COLUMNS}, spaces(name, floor))`)
      .eq('profile_id', me.id)
      .eq('status', 'approved')
    const elsewhere = (others ?? [])
      .map((r: { sessions: unknown }) => one(r.sessions as SessionRow | SessionRow[]))
      .find((s: SessionRow | null) => s && !open.some((o) => o.id === s.id) && isOpenNow(s, now))
    return elsewhere
      ? reject('wrong_session', { correct_session: { ...brief(elsewhere), space: one(elsewhere.spaces) } })
      : reject('not_registered')
  }
  const { session, reg } = chosen
  if (session.check_in_mode !== 'self_scan') return reject('session_not_open')
  if (reg!.status !== 'approved') return reject('not_approved')

  // 5. not checked in already
  const { data: done } = await db.from('check_ins').select('checked_in_at').eq('registration_id', reg!.id).maybeSingle()
  if (done) return reject('already_checked_in', { at: done.checked_in_at })

  const { data: created, error } = await db
    .from('check_ins')
    .insert({ registration_id: reg!.id, method: 'self_scan', identity_check: 'basic' })
    .select('checked_in_at')
    .single()

  if (error) {
    // Two scans at the same moment: the unique key on registration_id lets only one win
    if (error.code === '23505') {
      const { data: first } = await db.from('check_ins').select('checked_in_at').eq('registration_id', reg!.id).maybeSingle()
      return reject('already_checked_in', { at: first?.checked_in_at ?? new Date(now).toISOString() })
    }
    // The database refused (for example the pass was revoked)
    return reject('not_approved')
  }

  await db.from('check_in_attempts').insert({ profile_id: me.id, session_id: session.id, result: 'accepted' })
  return json({ result: 'accepted', name: me.full_name, at: created.checked_in_at, space: spaceBrief, session: brief(session) })
})
