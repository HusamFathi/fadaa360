import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const ROLES = ['admin', 'coordinator', 'receptionist', 'me']
// No 0/O/1/I/l so a temporary password can be read out loud or typed from a screen
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  })
}

function tempPassword(length = 14) {
  const bytes = crypto.getRandomValues(new Uint8Array(length))
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('')
}

// The platform has already verified the JWT signature (verify_jwt = true); read its claims
function claims(req: Request): { sub?: string; aal?: string } {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(payload))
  } catch {
    return {}
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

  const { sub, aal } = claims(req)
  if (!sub) return json({ error: 'unauthorized' }, 401)

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // Only admins who finished the 2-step login may use this
  const { data: caller } = await admin
    .from('profiles')
    .select('id, team_role, is_team_member')
    .eq('auth_user_id', sub)
    .maybeSingle()
  if (!caller || !caller.is_team_member || caller.team_role !== 'admin') return json({ error: 'forbidden' }, 403)
  if (aal !== 'aal2') return json({ error: 'mfa_required' }, 403)

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return json({ error: 'bad_request' }, 400)
  }

  if (body.action === 'create') {
    const email = String(body.email ?? '').trim().toLowerCase()
    const fullName = String(body.full_name ?? '').trim()
    const role = String(body.team_role ?? '')
    if (!/^[^@\s]+@[^@\s]+$/.test(email) || !fullName || !ROLES.includes(role)) {
      return json({ error: 'invalid_input' }, 400)
    }
    const password = tempPassword()
    const created = await admin.auth.admin.createUser({ email, password, email_confirm: true })
    if (created.error || !created.data.user) {
      const exists = created.error?.code === 'email_exists'
      return json({ error: exists ? 'email_exists' : 'create_failed' }, exists ? 409 : 400)
    }
    const { data: profile, error: profileError } = await admin
      .from('profiles')
      .insert({
        auth_user_id: created.data.user.id,
        full_name: fullName,
        email,
        is_team_member: true,
        team_role: role,
        must_change_password: true,
      })
      .select('id')
      .single()
    if (profileError) {
      // Don't leave a login without a staff profile
      await admin.auth.admin.deleteUser(created.data.user.id)
      return json({ error: 'create_failed' }, 400)
    }
    return json({ id: profile.id, email, temp_password: password })
  }

  if (body.action === 'reset_password') {
    const { data: target } = await admin
      .from('profiles')
      .select('id, auth_user_id, is_team_member')
      .eq('id', String(body.profile_id ?? ''))
      .maybeSingle()
    if (!target || !target.is_team_member || !target.auth_user_id) return json({ error: 'not_found' }, 404)
    if (target.id === caller.id) return json({ error: 'cannot_reset_self' }, 400)
    const password = tempPassword()
    const updated = await admin.auth.admin.updateUserById(target.auth_user_id, { password })
    if (updated.error) return json({ error: 'reset_failed' }, 400)
    await admin.from('profiles').update({ must_change_password: true }).eq('id', target.id)
    return json({ id: target.id, temp_password: password })
  }

  return json({ error: 'unknown_action' }, 400)
})
