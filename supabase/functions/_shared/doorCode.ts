// Shared by `door-code` (makes the code) and `door-check-in` (checks it).
//
// The door code is stateless: nothing is stored. It is the current 30-second slot plus an HMAC of
// (session id, slot), signed with a secret only the server knows.
//   - a new code every 30 seconds (SLOT_MS)
//   - a code is accepted while its slot is the current one or the one before, so 60 seconds at most
//   - a photo of the QR is useless a minute later, and a code for one session never works for another
//
// The secret is the Edge Function secret DOOR_CODE_SECRET. If it is not set, the service role key is
// used instead, so the feature works without any setup (set the secret to rotate it independently).

export const SLOT_MS = 30_000
// The current slot and the one before it are accepted: a code lives 30 to 60 seconds
const ACCEPTED_SLOTS_BACK = 1
// A session opens for check-in this long before it starts, and closes when it ends
export const OPEN_BEFORE_MS = 30 * 60_000

const encoder = new TextEncoder()

function secret(): string {
  return Deno.env.get('DOOR_CODE_SECRET') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
}

async function sign(sessionId: string, slot: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret()), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ])
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(`${sessionId}.${slot}`)))
  // 12 bytes = 96 bits, base64url
  let bin = ''
  for (const b of mac.slice(0, 12)) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export const slotOf = (now: number) => Math.floor(now / SLOT_MS)

// The code to show right now, and how long until it must be replaced
export async function makeDoorCode(sessionId: string, now = Date.now()) {
  const slot = slotOf(now)
  const code = `${slot.toString(36)}.${await sign(sessionId, slot)}`
  return { code, expires_in_ms: (slot + 1) * SLOT_MS - now }
}

export type DoorCodeCheck = 'ok' | 'expired' | 'invalid'

export async function checkDoorCode(sessionId: string, code: string, now = Date.now()): Promise<DoorCodeCheck> {
  const [slotPart, sig] = code.split('.')
  if (!slotPart || !sig || code.length > 64) return 'invalid'
  const slot = parseInt(slotPart, 36)
  if (!Number.isFinite(slot)) return 'invalid'
  const expected = await sign(sessionId, slot)
  // Compare in constant time
  if (expected.length !== sig.length) return 'invalid'
  let diff = 0
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i)
  if (diff !== 0) return 'invalid'
  const current = slotOf(now)
  return slot <= current && slot >= current - ACCEPTED_SLOTS_BACK ? 'ok' : 'expired'
}

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
}

// The platform has already verified the JWT signature (verify_jwt = true); read its claims
export function claims(req: Request): { sub?: string; aal?: string } {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(payload))
  } catch {
    return {}
  }
}
