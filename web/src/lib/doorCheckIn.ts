import type { Position } from '@/lib/geo'
import { supabase } from '@/lib/supabase'

// The two Edge Functions behind self check-in (design.md E3 and E4)

export type Reason =
  | 'not_registered'
  | 'not_approved'
  | 'wrong_session'
  | 'already_checked_in'
  | 'code_expired'
  | 'session_not_open'
  | 'too_far'
  | 'location_unavailable'

export type SpaceBrief = { id: string; name: string; floor: number | null }
export type SessionBrief = { id: string; title: string | null; starts_at: string; ends_at?: string }

export type CheckInAnswer =
  | { result: 'accepted'; name: string; at: string; space: SpaceBrief; session: SessionBrief }
  | {
      result: 'rejected'
      reason: Reason
      name: string
      at?: string
      space: SpaceBrief
      session: SessionBrief | null
      correct_session?: SessionBrief & { space?: { name: string; floor: number | null } | null }
      next_session?: SessionBrief | null
      distance_m?: number
    }

// What the door screen needs: the code, and which session is in the room
export type DoorCodeInfo = {
  code: string
  expires_in_ms: number
  space: SpaceBrief
  session: (SessionBrief & { self_check_in: boolean }) | null
  next: (SessionBrief & { self_check_in: boolean }) | null
}

type Result<T> = { data: T; error?: undefined } | { data?: undefined; error: string }

// The functions answer { error: "code" } with an HTTP error status
async function call<T>(fn: string, body: Record<string, unknown>): Promise<Result<T>> {
  const { data, error } = await supabase.functions.invoke(fn, { body })
  if (error) {
    let code = 'unknown'
    try {
      const ctx = (error as { context?: Response }).context
      if (ctx) code = (await ctx.json()).error ?? code
      else code = 'network'
    } catch {
      /* keep "unknown" */
    }
    return { error: code }
  }
  return { data: data as T }
}

// Door screen: the code behind the room's QR, how long until it must be replaced, and the session in the room
export const getDoorCode = (spaceId: string) => call<DoorCodeInfo>('door-code', { space_id: spaceId })

// Attendee: ask whether they may enter. The position is where the phone is now (null: it could not tell).
export const doorCheckIn = (spaceId: string, code: string, position: Position | null) =>
  call<CheckInAnswer>('door-check-in', { space_id: spaceId, code, position })

// ---- The link inside the QR ----

export const CHECK_IN_PATH = '/app/check-in'

// The public addresses of this app. The QR always points to the main one, so it works on a phone even when
// the door screen was opened on a laptop address (localhost, a LAN IP) or the other Firebase address.
const PUBLIC_ORIGIN = (import.meta.env.VITE_PUBLIC_URL as string | undefined) ?? 'https://space360-8d911.web.app'
const KNOWN_ORIGINS = [PUBLIC_ORIGIN, 'https://space360-8d911.web.app', 'https://space360-8d911.firebaseapp.com']

const isLocalHost = (host: string) =>
  host === 'localhost' || host.endsWith('.local') || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)

export function checkInUrl(spaceId: string, code: string) {
  const params = new URLSearchParams({ sp: spaceId, c: code })
  const origin = isLocalHost(window.location.hostname) ? PUBLIC_ORIGIN : window.location.origin
  return `${origin}${CHECK_IN_PATH}?${params}`
}

// A signed-out person opened a check-in link: remember it through the sign-in, then pick it up again
const PENDING_KEY = 'pending-check-in'
const PENDING_MAX_AGE_MS = 10 * 60_000

export function rememberPendingCheckIn(pathAndQuery: string) {
  if (!pathAndQuery.startsWith(CHECK_IN_PATH)) return
  sessionStorage.setItem(PENDING_KEY, JSON.stringify({ to: pathAndQuery, at: Date.now() }))
}

export function takePendingCheckIn(): string | null {
  const raw = sessionStorage.getItem(PENDING_KEY)
  if (!raw) return null
  sessionStorage.removeItem(PENDING_KEY)
  try {
    const { to, at } = JSON.parse(raw) as { to: string; at: number }
    return Date.now() - at < PENDING_MAX_AGE_MS && to.startsWith(CHECK_IN_PATH) ? to : null
  } catch {
    return null
  }
}

export type ScannedLink =
  | { ok: true; spaceId: string; code: string }
  // not_a_link: some other QR · other_site: a link to another website · old: an out-of-date door screen
  | { ok: false; why: 'not_a_link' | 'other_site' | 'old' }

// Reads what the scanner saw. Only links to this app's check-in page count (the page the phone is on, or
// one of the app's own public addresses). The server checks the code itself.
export function parseCheckInLink(text: string): ScannedLink {
  let url: URL
  try {
    url = new URL(text.trim())
  } catch {
    return { ok: false, why: 'not_a_link' }
  }
  if (url.origin !== window.location.origin && !KNOWN_ORIGINS.includes(url.origin))
    return { ok: false, why: 'other_site' }
  if (url.pathname !== CHECK_IN_PATH) return { ok: false, why: 'other_site' }
  const spaceId = url.searchParams.get('sp') ?? ''
  const code = url.searchParams.get('c') ?? ''
  if (spaceId && code) return { ok: true, spaceId, code }
  // The first version of the door screen put a session in the link (s=); that screen must be reloaded
  return { ok: false, why: url.searchParams.has('s') ? 'old' : 'not_a_link' }
}
