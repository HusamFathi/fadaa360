// E3 door-code: called by the door screen (/door/:session) to get the code behind the QR.
// The screen asks again when `expires_in_ms` has passed (every 30 seconds).
import { createClient } from 'npm:@supabase/supabase-js@2'
import { claims, cors, json, makeDoorCode } from '../_shared/doorCode.ts'

// Who may open a door screen: admins (after the 2-step login) and receptionists
const DOOR_ROLES = ['admin', 'receptionist']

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

  let sessionId = ''
  try {
    sessionId = String((await req.json()).session_id ?? '')
  } catch {
    return json({ error: 'bad_request' }, 400)
  }
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return json({ error: 'bad_request' }, 400)

  const { data: session } = await admin
    .from('sessions')
    .select('id, check_in_mode, ends_at')
    .eq('id', sessionId)
    .maybeSingle()
  if (!session) return json({ error: 'not_found' }, 404)
  // Only sessions set to self check-in have a door QR
  if (session.check_in_mode !== 'self_scan') return json({ error: 'not_self_scan' }, 409)
  if (new Date(session.ends_at).getTime() <= Date.now()) return json({ error: 'session_ended' }, 409)

  return json(await makeDoorCode(session.id))
})
