// E4 door-check-in: the attendee scanned the door QR; decide whether they may enter.
//
// Accepts only when ALL of these hold (PRD F14):
//   1. the door code is fresh (current 30 s slot or the one before) and belongs to this session
//   2. the session is set to self check-in and is open now
//   3. the signed-in person has a registration for this session
//   4. that registration is approved
//   5. they are not checked in already
// Every try is saved in check_in_attempts, accepted or rejected, with the reason.
// Runs with the service key: attendees cannot write check_ins or check_in_attempts themselves.
// A business answer (accepted or rejected) is always HTTP 200 with { result, reason? }.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { checkDoorCode, claims, cors, json, OPEN_BEFORE_MS } from '../_shared/doorCode.ts'

type Reason =
  | 'not_registered'
  | 'not_approved'
  | 'wrong_session'
  | 'already_checked_in'
  | 'code_expired'
  | 'session_not_open'

type SessionRow = {
  id: string
  title: string | null
  starts_at: string
  ends_at: string
  check_in_mode: string
  programs: { name: string } | { name: string }[] | null
}

const programName = (s: SessionRow) => (Array.isArray(s.programs) ? s.programs[0]?.name : s.programs?.name) ?? null
const brief = (s: SessionRow) => ({ id: s.id, title: s.title ?? programName(s), starts_at: s.starts_at })
const isOpen = (s: Pick<SessionRow, 'starts_at' | 'ends_at'>, now: number) =>
  now >= new Date(s.starts_at).getTime() - OPEN_BEFORE_MS && now <= new Date(s.ends_at).getTime()

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

  const { sub } = claims(req)
  if (!sub) return json({ error: 'unauthorized' }, 401)

  let sessionId = ''
  let code = ''
  try {
    const body = await req.json()
    sessionId = String(body.session_id ?? '')
    code = String(body.code ?? '')
  } catch {
    return json({ error: 'bad_request' }, 400)
  }
  if (!/^[0-9a-f-]{36}$/i.test(sessionId) || !code) return json({ error: 'bad_request' }, 400)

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

  const { data: session } = await db
    .from('sessions')
    .select('id, title, starts_at, ends_at, check_in_mode, programs(name)')
    .eq('id', sessionId)
    .maybeSingle<SessionRow>()
  if (!session) return json({ error: 'not_found' }, 404)

  const now = Date.now()

  // Save the try (never blocks the answer), then reply
  const reject = async (reason: Reason, extra: Record<string, unknown> = {}) => {
    await db.from('check_in_attempts').insert({ profile_id: me.id, session_id: session.id, result: 'rejected', reason })
    return json({ result: 'rejected', reason, name: me.full_name, session: brief(session), ...extra })
  }

  // 1. the code
  if ((await checkDoorCode(session.id, code, now)) !== 'ok') return reject('code_expired')

  // 2. the session
  if (session.check_in_mode !== 'self_scan' || !isOpen(session, now)) return reject('session_not_open')

  // 3 and 4. the registration
  const { data: reg } = await db
    .from('registrations')
    .select('id, status')
    .eq('profile_id', me.id)
    .eq('session_id', session.id)
    .maybeSingle()

  if (!reg) {
    // Registered for another session that is open right now: tell them which one
    const { data: others } = await db
      .from('registrations')
      .select('sessions!inner(id, title, starts_at, ends_at, check_in_mode, programs(name))')
      .eq('profile_id', me.id)
      .eq('status', 'approved')
    const elsewhere = (others ?? [])
      .map((r: { sessions: unknown }) => (Array.isArray(r.sessions) ? r.sessions[0] : r.sessions) as SessionRow)
      .find((s: SessionRow) => s && s.id !== session.id && isOpen(s, now))
    return elsewhere ? reject('wrong_session', { correct_session: brief(elsewhere) }) : reject('not_registered')
  }
  if (reg.status !== 'approved') return reject('not_approved')

  // 5. not checked in already
  const { data: done } = await db
    .from('check_ins')
    .select('checked_in_at')
    .eq('registration_id', reg.id)
    .maybeSingle()
  if (done) return reject('already_checked_in', { at: done.checked_in_at })

  const { data: created, error } = await db
    .from('check_ins')
    .insert({ registration_id: reg.id, method: 'self_scan', identity_check: 'basic' })
    .select('checked_in_at')
    .single()

  if (error) {
    // Two scans at the same moment: the unique key on registration_id lets only one win
    if (error.code === '23505') {
      const { data: first } = await db
        .from('check_ins')
        .select('checked_in_at')
        .eq('registration_id', reg.id)
        .maybeSingle()
      return reject('already_checked_in', { at: first?.checked_in_at ?? new Date(now).toISOString() })
    }
    // The database refused (for example the pass was revoked)
    return reject('not_approved')
  }

  await db.from('check_in_attempts').insert({ profile_id: me.id, session_id: session.id, result: 'accepted' })
  return json({ result: 'accepted', name: me.full_name, at: created.checked_in_at, session: brief(session) })
})
