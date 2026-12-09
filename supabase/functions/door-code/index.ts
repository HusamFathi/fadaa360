// E3 door-code: called by the door screen (/door/:room) to get the code behind the room's QR.
// Every room has its own QR. The screen asks again when `expires_in_ms` has passed (every 30 seconds)
// and also learns which session is running in the room right now.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { claims, cors, isOpenNow, json, makeDoorCode } from '../_shared/doorCode.ts'

// Who may open a door screen: admins (after the 2-step login) and receptionists
const DOOR_ROLES = ['admin', 'receptionist']

type SessionRow = {
  id: string
  title: string | null
  starts_at: string
  ends_at: string
  check_in_mode: string
  programs: { name: string } | { name: string }[] | null
}
const programName = (s: SessionRow) => (Array.isArray(s.programs) ? s.programs[0]?.name : s.programs?.name) ?? null
const brief = (s: SessionRow) => ({
  id: s.id,
  title: s.title ?? programName(s),
  starts_at: s.starts_at,
  ends_at: s.ends_at,
  self_check_in: s.check_in_mode === 'self_scan',
})

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

  const { sub, aal } = claims(req)
  if (!sub) return json({ error: 'unauthorized' }, 401)

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data: caller } = await admin
    .from('profiles')
    .select('id, team_role, is_team_member, is_active')
    .eq('auth_user_id', sub)
    .maybeSingle()
  if (!caller || !caller.is_team_member || caller.is_active === false || !DOOR_ROLES.includes(caller.team_role)) {
    return json({ error: 'forbidden' }, 403)
  }
  if (caller.team_role === 'admin' && aal !== 'aal2') return json({ error: 'mfa_required' }, 403)

  let spaceId = ''
  try {
    spaceId = String((await req.json()).space_id ?? '')
  } catch {
    return json({ error: 'bad_request' }, 400)
  }
  if (!/^[0-9a-f-]{36}$/i.test(spaceId)) return json({ error: 'bad_request' }, 400)

  const { data: space } = await admin.from('spaces').select('id, name, floor, active').eq('id', spaceId).maybeSingle()
  if (!space) return json({ error: 'not_found' }, 404)
  if (!space.active) return json({ error: 'space_inactive' }, 409)

  // The session running in this room now (or about to), and the next one
  const now = Date.now()
  const { data: sessions } = await admin
    .from('sessions')
    .select('id, title, starts_at, ends_at, check_in_mode, programs(name)')
    .eq('space_id', space.id)
    .gte('ends_at', new Date(now).toISOString())
    .order('starts_at')
    .limit(10)
  const rows = (sessions ?? []) as SessionRow[]
  const current = rows.find((s) => isOpenNow(s, now)) ?? null
  const next = rows.find((s) => s !== current && new Date(s.starts_at).getTime() > now) ?? null

  return json({
    ...(await makeDoorCode(space.id, now)),
    space: { id: space.id, name: space.name, floor: space.floor },
    session: current ? brief(current) : null,
    next: next ? brief(next) : null,
  })
})
