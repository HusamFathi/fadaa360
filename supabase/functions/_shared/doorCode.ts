// Shared by `door-code` (makes the code) and `door-check-in` (checks it).
//
// The door code is stateless: nothing is stored. It is the current 30-second slot plus an HMAC of
// (room id, slot), signed with a secret only the server knows. Every room has its own QR.
//   - a new code every 30 seconds (SLOT_MS)
//   - a code is accepted while its slot is the current one or the one before, so 60 seconds at most
//   - a photo of the QR is useless a minute later, and a code for one room never works for another
//   - on top of that the phone must be at the venue (see isAtVenue)
//
// The secret is the Edge Function secret DOOR_CODE_SECRET. If it is not set, the service role key is
// used instead, so the feature works without any setup (set the secret to rotate it independently).

export const SLOT_MS = 30_000
// The current slot and the one before it are accepted: a code lives 30 to 60 seconds
const ACCEPTED_SLOTS_BACK = 1
// A session opens for check-in this long before it starts, and closes when it ends
export const OPEN_BEFORE_MS = 30 * 60_000
export const isOpenNow = (s: { starts_at: string; ends_at: string }, now: number) =>
  now >= new Date(s.starts_at).getTime() - OPEN_BEFORE_MS && now <= new Date(s.ends_at).getTime()

// ---- Where the venue is ----
// Tanmia 360, Al-Rahba, Benghazi: the pin of the Google Maps place (place id /g/11_1scsj66).
// Override with the Edge Function secrets DOOR_LAT, DOOR_LNG and DOOR_RADIUS_M if the pin needs moving.
export const VENUE = {
  lat: Number(Deno.env.get('DOOR_LAT') ?? 32.0715527),
  lng: Number(Deno.env.get('DOOR_LNG') ?? 20.0733522),
  radiusM: Number(Deno.env.get('DOOR_RADIUS_M') ?? 50),
}
// A position less precise than this says nothing useful about being within the radius
export const MAX_ACCURACY_M = 100

// Distance in meters between two points on Earth (haversine)
export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h))
}

export type Position = { lat: number; lng: number; accuracy: number }
export type VenueCheck = { ok: true; distance_m: number } | { ok: false; reason: 'location_unavailable' | 'too_far'; distance_m?: number }

// Reads the position the phone sent and decides whether it is at the venue
export function isAtVenue(raw: unknown): VenueCheck {
  const p = (raw ?? {}) as Record<string, unknown>
  const lat = Number(p.lat)
  const lng = Number(p.lng)
  const accuracy = Number(p.accuracy)
  const valid =
    p.lat != null && p.lng != null && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
  if (!valid || !Number.isFinite(accuracy) || accuracy > MAX_ACCURACY_M) return { ok: false, reason: 'location_unavailable' }
  const distance_m = Math.round(distanceMeters({ lat, lng }, VENUE))
  return distance_m <= VENUE.radiusM ? { ok: true, distance_m } : { ok: false, reason: 'too_far', distance_m }
}

const encoder = new TextEncoder()

function secret(): string {
  return Deno.env.get('DOOR_CODE_SECRET') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
}

async function sign(roomId: string, slot: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret()), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ])
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(`${roomId}.${slot}`)))
  // 12 bytes = 96 bits, base64url
  let bin = ''
  for (const b of mac.slice(0, 12)) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export const slotOf = (now: number) => Math.floor(now / SLOT_MS)

// The code to show right now, and how long until it must be replaced
export async function makeDoorCode(roomId: string, now = Date.now()) {
  const slot = slotOf(now)
  const code = `${slot.toString(36)}.${await sign(roomId, slot)}`
  return { code, expires_in_ms: (slot + 1) * SLOT_MS - now }
}

export type DoorCodeCheck = 'ok' | 'expired' | 'invalid'

export async function checkDoorCode(roomId: string, code: string, now = Date.now()): Promise<DoorCodeCheck> {
  const [slotPart, sig] = code.split('.')
  if (!slotPart || !sig || code.length > 64) return 'invalid'
  const slot = parseInt(slotPart, 36)
  if (!Number.isFinite(slot)) return 'invalid'
  const expected = await sign(roomId, slot)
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
